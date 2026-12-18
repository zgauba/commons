#!/bin/bash
# BKP-b proof run on the Mac mini (docs/plans/BKP-b-contract.md rows 1, 3, 6, 7, 9 and the copy for row 4).
# Run by the operator, on the mini:   sudo bash test-mini.sh
# Prints file modes, counts and status lines only: never data, never a password or key.
#
#   1. reinstalls commons-backup.sh from this folder
#   2. row 1: account and file permissions
#   3. row 6: a forced failure (empty password file -> real sign-in failure) -> alert email + healthchecks.io /fail
#   4. rows 3, 7: adds 16 old dummy backup folders, starts two runs at once (one must skip), checks 14 are kept
#   5. rows 3, 9: what the newest backup holds
#   6. row 4: copies the newest backup to ~zee/bkp-restore-test (700) for the restore rehearsal; deleted after it
set -uo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo: sudo bash $0"; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)
U=commonsbackup; H=/Users/$U; B=$H/backups
SCRIPT=/usr/local/libexec/commons-backup.sh
PGBIN=/opt/homebrew/opt/libpq/bin
STATUS=/Users/Shared/commons-backup/status.log
cd /
run() { sudo -u "$U" env "$@" /bin/bash "$SCRIPT"; }

echo "== 1. reinstall the backup script"
install -m 755 -o root -g wheel "$HERE/commons-backup.sh" "$SCRIPT" && shasum -a 256 "$SCRIPT" | cut -c1-16

echo "== 2. row 1: account and permissions"
dscl . -read /Groups/admin GroupMembership | tr ' ' '\n' | grep -qx "$U" && echo "   ADMIN (wrong)" || echo "   $U is not an admin"
stat -f '   %Sp %Su %N' "$H" "$B" "$H/.pgpass" "$H/.commons-backup.env"

echo "== 3. row 6: forced failure (expect FAIL accounts export + alert sent + email to you)"
run COMMONS_BACKUP_PGPASSFILE=/dev/null; echo "   exit code $?"
tail -n 4 "$STATUS" | sed 's/^/   /'

echo "== 4. rows 3, 7: rotation + two runs at once"
for i in $(seq -w 1 16); do mkdir -p "$B/202001${i}T000000Z"; chown "$U":staff "$B/202001${i}T000000Z"; done
echo "   before: $(ls -1d "$B"/20*Z | wc -l | tr -d ' ') backup folders (16 dummies + real)"
run & run & wait
tail -n 6 "$STATUS" | sed 's/^/   /'
echo "   after: $(ls -1d "$B"/20*Z | wc -l | tr -d ' ') kept; real: $(ls -1d "$B"/2026*Z | wc -l | tr -d ' '); dummies left: $(ls -1d "$B"/2020*Z 2>/dev/null | wc -l | tr -d ' ')"
rm -rf "$B"/2020*Z && echo "   dummies removed: $(ls -1d "$B"/20*Z | wc -l | tr -d ' ') left"

N=$(ls -1d "$B"/2026*Z | sort | tail -n 1)
echo "== 5. rows 3, 9: newest backup $(basename "$N")"
ls -l "$N" | sed 's/^/   /'
echo "   public.dump TABLE DATA public: $("$PGBIN/pg_restore" --list "$N/public.dump" | grep -c ' TABLE DATA public ')"
echo "   extra.dump TABLE DATA:"; "$PGBIN/pg_restore" --list "$N/extra.dump" | grep ' TABLE DATA ' | awk '{print "     " $(NF-2), $(NF-1)}'
echo "   large objects / file contents in either dump: $(cat <("$PGBIN/pg_restore" --list "$N/public.dump") <("$PGBIN/pg_restore" --list "$N/extra.dump") | grep -c -E 'BLOB|LARGE OBJECT')"
echo "   accounts.csv: users=$(grep -c '^users,' "$N/accounts.csv") identities=$(grep -c '^identities,' "$N/accounts.csv")"

echo "== 6. row 4: copy for the restore rehearsal"
D=/Users/zee/bkp-restore-test
rm -rf "$D"; mkdir -p "$D"; cp "$N"/* "$D"/; chown -R zee:staff "$D"; chmod 700 "$D"; chmod 600 "$D"/*
echo "   copied to $D (700, deleted after the rehearsal)"
echo
echo "Done. Tell Claude 'tested'."
