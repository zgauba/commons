# The e2e test web server: `python3 -m http.server`, but with a listen queue that holds a WebKit page load, and with the
# response headers Cloudflare sends.
#
# Why (WKF, 2026-12-22, docs/qa/webkit-pageload-flake-2026-12-22.md): http.server listens with a queue of 5
# (socketserver's request_queue_size). WebKit opens a connection per script at once, about 35 per Commons page,
# and two workers can load pages at the same moment. Connections past the queue are dropped by the kernel and
# retried by TCP 1, 3, 7 s later, so a page's last scripts arrive after the test's 5 s wait: no h1, no form.
# Chromium opens at most 6 connections per host, which is why only WebKit failed.
#
# Headers (CSPH, 2026-12-29): the pages' security rules live in commons/_headers, so without this the tests would run with
# none. Same reading as Cloudflare Pages (developers.cloudflare.com/pages/configuration/headers/): every matching rule
# applies, in file order; a repeated header is joined with ", "; "! Name" removes what earlier rules set; one "*" matches
# anything. commons/ is the site's root there, so "/commons/events/" here is "/events/" to the rules.
#
# Usage: python3 serve.py <port> <directory>   (binds 127.0.0.1, serves <directory> as-is, logs each request)
import functools
import http.server
import os
import re
import sys

SITE = "/commons"


def read_rules(path):
    rules = []
    with open(path, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            text = line.strip()
            if not text or text.startswith("#"):
                continue
            if not line[0].isspace():
                pattern = "(.*)".join(re.escape(part) for part in text.split("*"))
                rules.append((re.compile(pattern), []))
            elif text.startswith("! "):
                rules[-1][1].append((text[2:].strip().lower(), None))
            elif ":" in text:
                name, value = text.split(":", 1)
                rules[-1][1].append((name.strip(), value.strip()))
            else:
                raise SystemExit("test server: " + path + " line " + str(n) + " can't be read: " + text)
    return rules


def headers_for(rules, url_path):
    out = {}
    for pattern, lines in rules:
        if not pattern.fullmatch(url_path):
            continue
        for name, value in lines:
            key = name.lower()
            if value is None:
                out.pop(key, None)
            else:
                out[key] = (name, out[key][1] + ", " + value if key in out else value)
    return list(out.values())


class Handler(http.server.SimpleHTTPRequestHandler):
    rules = []

    def end_headers(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path.startswith(SITE + "/"):
            for name, value in headers_for(self.rules, path[len(SITE):]):
                self.send_header(name, value)
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    # The kernel caps this at its own limit (Linux somaxconn 4096, macOS 128); both are far above a page load.
    request_queue_size = 1024


def main():
    port, directory = int(sys.argv[1]), sys.argv[2]
    Handler.rules = read_rules(os.path.join(directory, "commons", "_headers"))
    handler = functools.partial(Handler, directory=directory)
    with Server(("127.0.0.1", port), handler) as httpd:
        print("test server: serving " + directory + " on http://127.0.0.1:" + str(port) + "/", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
