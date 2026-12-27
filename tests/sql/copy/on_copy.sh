# RHC: sourced by rehearse.sh and compare_live.sh. Puts the files a run needs in a temp folder on the machine with
# Postgres 17 and starts copy/run.sh there. Needs $repo (this checkout) and $HOST (an ssh name, or empty for this Mac).
STAGE=$(mktemp -d "/tmp/rhc-send.$$.XXXXXX") || exit 1
RUN_PID=""
finish() {
  trap '' HUP INT TERM PIPE
  exec 8>&-                                   # the run on the other side sees its input end, stops and cleans up
  if [ -n "$RUN_PID" ]; then wait "$RUN_PID" 2>/dev/null; fi
  rm -rf "$STAGE"
}
trap finish EXIT
trap 'exit 130' HUP INT TERM PIPE

# stage <pending|before|after|around> <file>...: numbered folders keep the order and the file's own name
stage() {
  local kind=$1 i=100 f; shift
  for f in "$@"; do
    [ -r "$f" ] || { echo "can't read $f" >&2; exit 2; }
    case "$(basename "$f")" in *[!A-Za-z0-9._-]*) echo "use only letters, digits, . _ - in the file name: $f" >&2; exit 2 ;;
      *.sql) ;; *) echo "not a .sql file: $f" >&2; exit 2 ;; esac
    i=$((i + 1)); mkdir -p "$STAGE/in/$kind/$i" && cp "$f" "$STAGE/in/$kind/$i/" || exit 2
  done
}

# on_copy <run.sh arguments>: the run's exit code; 255 = the connection failed
on_copy() {
  local size boot
  mkdir -p "$STAGE/in/repo/tests" "$STAGE/in/repo/supabase/commons" || return 1
  cp -R "$repo/tests/sql" "$STAGE/in/repo/tests/sql" && cp -R "$repo/supabase/commons/migrations" "$STAGE/in/repo/supabase/commons/" || return 1
  COPYFILE_DISABLE=1 tar -cf "$STAGE/in.tar" -C "$STAGE/in" . || return 1
  size=$(wc -c <"$STAGE/in.tar" | tr -d ' ')
  # exactly $size bytes are the files; after that the input just stays open, and its end means "stop"
  boot="set -euo pipefail; T=\$(mktemp -d /tmp/rhc.XXXXXX); trap 'rm -rf \"\$T\"' EXIT; trap 'exit 130' HUP INT TERM PIPE
head -c $size >\"\$T/in.tar\"; tar -xf \"\$T/in.tar\" -C \"\$T\"; rm \"\$T/in.tar\"
exec bash \"\$T/repo/tests/sql/copy/run.sh\" \"\$T\" $*"
  mkfifo "$STAGE/hold" || return 1
  if [ -n "$HOST" ]; then ssh -T -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 "$HOST" "bash -c $(printf '%q' "$boot")" <"$STAGE/hold" &
  else bash -c "$boot" <"$STAGE/hold" & fi
  RUN_PID=$!
  exec 8>"$STAGE/hold"
  cat "$STAGE/in.tar" >&8 2>/dev/null
  wait "$RUN_PID"; local code=$?
  RUN_PID=""
  return $code
}
