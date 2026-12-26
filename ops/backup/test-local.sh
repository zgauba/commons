#!/bin/bash
# BKP-c checks that run on any Mac/Linux box, no mini, no sudo, no network, nothing live touched:
#     bash ops/backup/test-local.sh [path/to/commons-backup.sh [path/to/setup-mini.sh]]
# Pointing it at the pre-BKP-c scripts shows each check FAIL on the old code. Exit 0 = all pass.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
JOB=${1:-$HERE/commons-backup.sh}
SETUP=${2:-$HERE/setup-mini.sh}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
PASS=0; FAILN=0
check() { if [ "$2" = ok ]; then echo "PASS  $1"; PASS=$((PASS+1)); else echo "FAIL  $1 ($2)"; FAILN=$((FAILN+1)); fi; }

# --- R1: the lock block, run on its own in a temp home -------------------------------------------------------
sed -n '/^# LOCK-BEGIN/,/^# LOCK-END/p' "$JOB" > "$T/lock-block.sh"
[ -s "$T/lock-block.sh" ] || sed -n '/^# One run at a time/,/^echo \$\$ > "\$LOCK\/pid"/p' "$JOB" > "$T/lock-block.sh"   # pre-BKP-c layout
cat > "$T/contender.sh" <<'EOS'
#!/bin/bash
# one starter: try the lock; if it wins, record that and hold it for 2 s (a "run"), then release like the real trap
HOME_DIR=$1; STALE_MIN=120; STATUS=/dev/null
log() { printf '%s %s\n' "$$" "$*" >> "$HOME_DIR/events"; }
. "$2"
echo "$$ WON" >> "$HOME_DIR/events"
sleep 2
[ "$(cat "$LOCK/pid" 2>/dev/null)" = "$$" ] && rm -rf "$LOCK"
EOS
wins() { grep -c ' WON' "$1/events" 2>/dev/null || true; }

# R1a: eight starters at the same instant, all seeing one stale lock (dead pid) -> exactly one wins.
# Five rounds, because the old code only lost this race some of the time.
bad=""
for round in 1 2 3 4 5 6; do
  H1=$T/h1-$round; mkdir -p "$H1/.backup.lock"; echo 99999 > "$H1/.backup.lock/pid"; : > "$H1/events"
  for i in 1 2 3 4 5 6 7 8; do bash "$T/contender.sh" "$H1" "$T/lock-block.sh" & done; wait
  n=$(wins "$H1"); [ "$n" = 1 ] || bad="$bad round$round:$n"
done
[ -z "$bad" ] && r=ok || r="more or fewer than one winner in:$bad"
check "R1a eight starters on one stale lock, 6 rounds: exactly one proceeds each time" "$r"

# R1b: eight starters, no lock at all -> exactly one wins
H2=$T/h2; mkdir -p "$H2"; : > "$H2/events"
for i in 1 2 3 4 5 6 7 8; do bash "$T/contender.sh" "$H2" "$T/lock-block.sh" & done; wait
n=$(wins "$H2"); [ "$n" = 1 ] && r=ok || r="$n starters won"
check "R1b eight starters, no lock: exactly one proceeds" "$r"

# R1c: a lock just made by a starter that has not written its pid yet is not taken over
H3=$T/h3; mkdir -p "$H3/.backup.lock"; : > "$H3/events"
bash "$T/contender.sh" "$H3" "$T/lock-block.sh"
n=$(wins "$H3"); [ "$n" = 0 ] && r=ok || r="took over a lock that was only just created"
check "R1c fresh lock with no pid yet is respected" "$r"

# R1d: a pid-less lock that is old (a starter killed before writing) is still recoverable
H4=$T/h4; mkdir -p "$H4/.backup.lock"; : > "$H4/events"; touch -t 202001010000 "$H4/.backup.lock"
bash "$T/contender.sh" "$H4" "$T/lock-block.sh"
n=$(wins "$H4"); [ "$n" = 1 ] && r=ok || r="old pid-less lock was not recovered"
check "R1d old pid-less lock is taken over" "$r"

# R1e: an abandoned takeover mutex does not block forever
H5=$T/h5; mkdir -p "$H5/.backup.lock" "$H5/.backup.lock.takeover"; echo 99999 > "$H5/.backup.lock/pid"; : > "$H5/events"
touch -t 202001010000 "$H5/.backup.lock.takeover"
bash "$T/contender.sh" "$H5" "$T/lock-block.sh"
n=$(wins "$H5"); [ "$n" = 1 ] && r=ok || r="stuck takeover mutex blocked the run"
check "R1e abandoned takeover mutex is cleared" "$r"

# --- R2: folders made for root-owned files stay world-readable under umask 077 -----------------------------------
sed -n '/^mkdir_pub()/p' "$SETUP" > "$T/mkdir_pub.sh"
if [ -s "$T/mkdir_pub.sh" ]; then
  r=$( umask 077; . "$T/mkdir_pub.sh"; mkdir_pub "$T/usr/local/libexec" "$T/usr/local/share/x"
       m=$(stat -f '%Lp' "$T/usr/local" 2>/dev/null || stat -c '%a' "$T/usr/local")
       [ "$m" = 755 ] && echo ok || echo "intermediate folder mode $m" )
else r="no mkdir_pub in setup-mini.sh (old mkdir -p -m 755 leaves intermediates at 700 under umask 077)"; fi
check "R2 new intermediate folders are 755 under umask 077" "$r"

# --- R3: setup-mini.sh with the certificate missing says so and exits non-zero, before touching anything ------------
mkdir -p "$T/setup" "$T/bin"; cp "$SETUP" "$T/setup/setup-mini.sh"
cat > "$T/bin/id" <<'EOS'
#!/bin/bash
[ "$1" = "-u" ] && echo 0 || exit 0
EOS
printf '#!/bin/bash\n[ "$1" = "+%%z" ] && echo +0400 || echo GST\n' > "$T/bin/date"
printf '#!/bin/bash\necho "GroupMembership: root"\n' > "$T/bin/dscl"
for c in mkdir chown chmod install launchctl sudo sysadminctl createhomedir touch; do printf '#!/bin/bash\necho "STUB %s $*" >> "%s/stubcalls"\n' "$c" "$T" > "$T/bin/$c"; done
chmod +x "$T/bin/"*
out=$(PATH="$T/bin:$PATH" bash "$T/setup/setup-mini.sh" 2>&1 < /dev/null); rc=$?
if [ "$rc" != 0 ] && echo "$out" | grep -qi 'supabase-prod-ca-2021.crt is missing'; then r=ok; else r="rc=$rc, output: $(echo "$out" | head -3 | tr '\n' '|')"; fi
check "R3 missing certificate: clear error, non-zero exit" "$r"
[ ! -s "$T/stubcalls" ] && r=ok || r="setup ran steps before checking the certificate"
check "R3 and nothing was done before the check" "$r"

# --- R4: a Resend error body (with the address) never reaches the status log -----------------------------------------
{ echo 'LOG=$1; STATUS=$2; STAMP=x; CONF=$3'
  echo 'log() { printf "%s\n" "$*" >> "$LOG"; printf "%s\n" "$*" >> "$STATUS"; }'
  echo 'conf() { sed -n "s/^$1=//p" "$CONF"; }'
  sed -n '/^alert() {/,/^}/p' "$JOB"
  echo 'alert "test step"'; } > "$T/alert-test.sh"
printf 'ALERT_TO=owner@example.com\nRESEND_KEY=re_fake\n' > "$T/conf"
cat > "$T/bin/curl" <<'EOS'
#!/bin/bash
# stub Resend: HTTP 403 with a body that echoes the address
printf '%s\n' "$@" > "${0%/*}/../curl-args"
a="$*"; body='{"statusCode":403,"message":"The owner@example.com address is not verified"}'
case "$a" in *"-o /dev/null"*) ;; *) echo "$body" ;; esac
case "$a" in *"-w"*) printf '403' ;; esac
EOS
chmod +x "$T/bin/curl"; : > "$T/log"; : > "$T/status"
PATH="$T/bin:$PATH" bash "$T/alert-test.sh" "$T/log" "$T/status" "$T/conf" >/dev/null 2>&1
if grep -q 'owner@example.com' "$T/status" "$T/log"; then r="address leaked: $(cat "$T/status")"
elif grep -q 'ALERT FAILED' "$T/status"; then r=ok; else r="no ALERT FAILED line: $(cat "$T/status")"; fi
check "R4 Resend error body is not logged (status only)" "$r"

# --- LGL: the alert is sent from the verified commons.ae domain (the Resend test sender reaches only the account owner) ---
grep -q '"from": "Commons <backup@commons.ae>"' "$T/curl-args" && r=ok || r="sent $(grep -o '"from": "[^"]*"' "$T/curl-args")"
check "LGL alert is sent from Commons <backup@commons.ae>" "$r"

echo; echo "$PASS passed, $FAILN failed"; [ "$FAILN" = 0 ]
