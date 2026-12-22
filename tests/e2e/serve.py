# The e2e test web server: `python3 -m http.server`, but with a listen queue that holds a WebKit page load.
#
# Why (WKF, 2026-12-22, docs/qa/webkit-pageload-flake-2026-12-22.md): http.server listens with a queue of 5
# (socketserver's request_queue_size). WebKit opens a connection per script at once, about 35 per Commons page,
# and two workers can load pages at the same moment. Connections past the queue are dropped by the kernel and
# retried by TCP 1, 3, 7 s later, so a page's last scripts arrive after the test's 5 s wait: no h1, no form.
# Chromium opens at most 6 connections per host, which is why only WebKit failed.
#
# Usage: python3 serve.py <port> <directory>   (binds 127.0.0.1, serves <directory> as-is, logs each request)
import functools
import http.server
import sys


class Server(http.server.ThreadingHTTPServer):
    # The kernel caps this at its own limit (Linux somaxconn 4096, macOS 128); both are far above a page load.
    request_queue_size = 1024


def main():
    port, directory = int(sys.argv[1]), sys.argv[2]
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=directory)
    with Server(("127.0.0.1", port), handler) as httpd:
        print("test server: serving " + directory + " on http://127.0.0.1:" + str(port) + "/", flush=True)
        httpd.serve_forever()


if __name__ == "__main__":
    main()
