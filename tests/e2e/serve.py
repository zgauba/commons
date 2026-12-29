# The e2e test web server: `python3 -m http.server`, but with a listen queue that holds a WebKit page load, and with the
# response headers Cloudflare sends.
#
# Why (WKF, 2026-12-22, docs/qa/webkit-pageload-flake-2026-12-22.md): http.server listens with a queue of 5
# (socketserver's request_queue_size). WebKit opens a connection per script at once, about 35 per Commons page,
# and two workers can load pages at the same moment. Connections past the queue are dropped by the kernel and
# retried by TCP 1, 3, 7 s later, so a page's last scripts arrive after the test's 5 s wait: no h1, no form.
# Chromium opens at most 6 connections per host, which is why only WebKit failed.
#
# Connections stay open (RB3-e, 2026-12-29): http.server speaks HTTP/1.0 and closes after every file. macOS holds a closed
# port for 30 s and has 16,384 of them; a long run loads up to 1,000 files a second, so they ran out, a script could not
# connect, and a page stayed without its header or form. Only on a Mac, and only in a long run (hlf-help, twice).
# With that goes TCP_NODELAY: headers and file are two writes, and on Linux the second can wait 40 ms for the browser's
# acknowledgement of the first (GitHub's shards took up to half as long again).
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
    """The rules, or a stop on any line Cloudflare would skip or read differently: a page could lose its rules live
    while every test here stayed green (security review, 2026-12-29)."""
    rules, seen = [], set()
    with open(path, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            text = line.strip()

            def need(ok, why):
                if not ok:
                    raise SystemExit("test server: " + path + " line " + str(n) + ": " + why + ": " + text[:80])

            if not text or text.startswith("#"):
                continue
            need(len(line) <= 2000, "Cloudflare skips a line over 2,000 characters")
            if not line[0].isspace():
                need(text.startswith("/"), "a path starts with /")
                need(text.count("*") <= 1 and ":" not in text, "only one * and no : in a path here")
                need(text not in seen, "Cloudflare keeps only the last block for a path")
                need(len(rules) < 100, "Cloudflare reads 100 blocks at most")
                seen.add(text)
                pattern = "(.*)".join(re.escape(part) for part in text.split("*"))
                rules.append((re.compile(pattern), []))
                continue
            need(rules, "a header needs a path above it")
            if text.startswith("! "):
                rules[-1][1].append((text[2:].strip().lower(), None))
                continue
            name, _, value = text.partition(":")
            need(re.fullmatch(r"[A-Za-z0-9-]+", name) and value.strip() and not value.startswith("//"), "not a header")
            rules[-1][1].append((name, value.strip()))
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
    protocol_version = "HTTP/1.1"    # keeps the connection open, see above
    disable_nagle_algorithm = True   # TCP_NODELAY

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
