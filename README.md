# Spielrunde
Schach und Vier gewinnt online gegen Freunde, Beitritt per 6-stelligem Code. Reine Web-App ohne Build.

- Testen: `node scripts/serve.mjs` → http://localhost:5186. Zweiter Spieler: http://127.0.0.1:5186 (eigener Speicher).
- Automatische Tests: `node --test test/*.test.mjs`
- Neues Spiel: Regeln + Zeichnung in `js/games/`, in `js/games/index.js` eintragen, Dateien in `sw.js` (SHELL) aufnehmen.
- Update: VERSION in `sw.js` UND `js/app.js` erhöhen, pushen. Handys aktualisieren nur über Einstellungen → Nach Updates suchen.
- Online: öffentliche MQTT-Vermittler (EMQX und HiveMQ, parallel), AES-GCM mit Schlüssel aus dem Code. Keine Verfügbarkeitsgarantie; Tausch nur in `js/net.js` und der CSP in `index.html`.
