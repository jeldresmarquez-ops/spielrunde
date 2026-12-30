#!/bin/sh
# Alle Tests parallel; die langsamen Bot-Partien laufen je in einem eigenen Prozess.
cd "$(dirname "$0")/.." || exit 1
d=$(mktemp -d)
node --test test/room.test.mjs test/rules.test.mjs test/qr.test.mjs > "$d/regeln" 2>&1 & p=$!
for t in chess carrom four pool checkers rest; do TEIL=$t node --test test/bots.test.mjs > "$d/$t" 2>&1 & p="$p $!"; done
f=0; for x in $p; do wait "$x" || f=1; done
cat "$d"/* | grep -vE "^ℹ (suites|cancelled|skipped|todo|duration)"; rm -r "$d"; exit $f
