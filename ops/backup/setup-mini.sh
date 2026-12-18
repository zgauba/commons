#!/bin/bash
# One-time setup of the Commons nightly backup on the Mac mini (BKP-b). Run by the operator, on the mini:
#     sudo bash setup-mini.sh
# Safe to run again: it skips what already exists, and only makes a new database password when asked (--new-password).
#
# What it does:
#   1. creates the standard (not admin), hidden account `commonsbackup` (no login shell, random password nobody knows)
#   2. installs commons-backup.sh (root-owned) and the LaunchDaemon ae.commons.backup (08:00 Dubai = 04:00 UTC)
#   3. asks for the alert address and a SEND-ONLY Resend key (the key is not echoed) -> ~/.commons-backup.env (600)
#   4. generates the database password straight into ~/.pgpass (600) and prints ONLY its SCRAM-SHA-256 verifier,
#      which the operator pastes into the Supabase SQL editor. The password itself is never shown anywhere.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)
U=commonsbackup
H=/Users/$U
SCRIPT=/usr/local/libexec/commons-backup.sh
PLIST=/Library/LaunchDaemons/ae.commons.backup.plist
NEWPW=0; [ "${1:-}" = "--new-password" ] && NEWPW=1

echo "== 1. account $U"
if id "$U" >/dev/null 2>&1; then
  echo "   exists"
else
  sysadminctl -addUser "$U" -fullName "Commons Backup" -shell /usr/bin/false -home "$H" \
    -password "$(openssl rand -base64 33)" >/dev/null 2>&1
  dscl . -create "/Users/$U" IsHidden 1
  createhomedir -c -u "$U" >/dev/null
  NEWPW=1
  echo "   created (standard, hidden, no login shell)"
fi
if dscl . -read /Groups/admin GroupMembership | tr ' ' '\n' | grep -qx "$U"; then
  echo "   ERROR: $U is an admin; remove it from admin first"; exit 1
fi
mkdir -p "$H/backups"
chown -R "$U":staff "$H"; chmod 700 "$H" "$H/backups"

echo "== 2. job"
mkdir -p "$(dirname "$SCRIPT")"
install -m 755 -o root -g wheel "$HERE/commons-backup.sh" "$SCRIPT"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>ae.commons.backup</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$SCRIPT</string></array>
  <key>UserName</key><string>$U</string>
  <key>GroupName</key><string>staff</string>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>8</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$H/launchd.log</string>
  <key>StandardErrorPath</key><string>$H/launchd.log</string>
</dict></plist>
EOF
chown root:wheel "$PLIST"; chmod 644 "$PLIST"
launchctl bootout system "$PLIST" 2>/dev/null || true
launchctl bootstrap system "$PLIST"
echo "   loaded: ae.commons.backup, daily 08:00 Dubai"

echo "== 3. failure email"
if [ -s "$H/.commons-backup.env" ]; then
  echo "   already set (delete $H/.commons-backup.env and re-run to change)"
else
  read -r -p "   Email address that receives failure alerts (your Resend account's address): " to
  read -r -s -p "   Send-only Resend API key (not shown as you type): " key; echo
  printf 'ALERT_TO=%s\nRESEND_KEY=%s\n' "$to" "$key" > "$H/.commons-backup.env"
  chown "$U":staff "$H/.commons-backup.env"; chmod 600 "$H/.commons-backup.env"
  echo "   saved (readable by $U only)"
fi

echo "== 3b. healthchecks.io (warns when no backup arrives)"
if grep -q '^HC_URL=' "$H/.commons-backup.env" 2>/dev/null; then
  echo "   already set"
else
  read -r -p "   healthchecks.io ping URL (https://hc-ping.com/...): " hc
  case "$hc" in https://hc-ping.com/*) printf 'HC_URL=%s\n' "$hc" >> "$H/.commons-backup.env"; echo "   saved" ;;
    *) echo "   not a hc-ping.com URL; skipped (re-run to add)";; esac
fi
mkdir -p /Users/Shared/commons-backup
touch /Users/Shared/commons-backup/status.log
chown -R "$U":staff /Users/Shared/commons-backup; chmod 755 /Users/Shared/commons-backup
chmod 644 /Users/Shared/commons-backup/status.log
dscl . -read /Groups/expressvpn >/dev/null 2>&1 && dscl . -delete /Groups/expressvpn && echo "   removed leftover expressvpn group"

echo "== 4. database password"
if [ -s "$H/.pgpass" ] && [ "$NEWPW" = 0 ]; then
  echo "   already set (re-run with --new-password to replace it)"
else
  sudo -u "$U" /usr/bin/python3 - <<'PY'
import base64, hashlib, hmac, os, secrets, string
pw = ''.join(secrets.choice(string.ascii_letters + string.digits) for _ in range(40))
path = '/Users/commonsbackup/.pgpass'
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'w') as f:
    f.write('aws-0-ap-south-1.pooler.supabase.com:5432:postgres:jc_backup_reader.qrpxfssdeeuzmsmlbtbu:%s\n' % pw)
salt, it = os.urandom(16), 4096
salted = hashlib.pbkdf2_hmac('sha256', pw.encode(), salt, it)
client_key = hmac.new(salted, b'Client Key', hashlib.sha256).digest()
stored_key = hashlib.sha256(client_key).digest()
server_key = hmac.new(salted, b'Server Key', hashlib.sha256).digest()
b = lambda x: base64.b64encode(x).decode()
print("\n   Paste this ONE line into the Supabase SQL editor (JubailCommons) and run it:\n")
print("   alter role jc_backup_reader with login password 'SCRAM-SHA-256$%d:%s$%s:%s';\n" % (it, b(salt), b(stored_key), b(server_key)))
print("   (It holds a one-way verifier, not the password. The password is only in ~/.pgpass of commonsbackup.)")
PY
fi

echo
if [ -s "$H/.pgpass" ] && [ "$NEWPW" = 0 ]; then
  echo "== 5. first backup: starting now (takes under a minute)"
  launchctl kickstart system/ae.commons.backup
  sleep 2
  echo "   status: /Users/Shared/commons-backup/status.log"
fi
echo "Done. Tell Claude 'setup done' (after running the SQL line, if one was printed above)."
