#!/bin/sh
# Alle Tests parallel; die langsamen Bot-Partien laufen je in einem eigenen Prozess.
cd "$(dirname "$0")/.." || exit 1
d=$(mktemp -d)
node --test --test-force-exit test/rules.test.mjs test/qr.test.mjs > "$d/regeln" 2>&1 & p=$!
for t in chess carrom four pool checkers animals soccer rest; do TEIL=$t node --test test/bots.test.mjs > "$d/$t" 2>&1 & p="$p $!"; done
f=0; for x in $p; do wait "$x" || f=1; done
# Der Raum-Test misst kurze Zeiten und braucht einen freien Rechner, darum zuletzt und allein.
node --test --test-force-exit test/room.test.mjs > "$d/raum" 2>&1 || f=1
cat "$d"/* | grep -vE "^ℹ (suites|cancelled|skipped|todo|duration)"; rm -r "$d"; exit $f
