# Spielrunde
19 Spiele, alleine gegen einen Bot (Einfach/Mittel/Schwer) oder online gegen Freunde per 6-stelligem Code. Reine Web-App ohne Build.

- Testen: `node scripts/serve.mjs` → http://localhost:5186. Zweiter Spieler: http://127.0.0.1:5186 (eigener Speicher).
- Automatische Tests: `sh test/alle.sh` (läuft parallel, unter einer Minute). Bedienen im Browser: `await import('/test/hilfe.js')`.
- Aufbau: `js/rules/` reine Regeln + Bot, `js/views/` Anzeige, `js/games.js` Liste der Startseite, `js/room.js` Online- und Bot-Partie. Neues Spiel überall eintragen, Dateien in `sw.js` (SHELL) aufnehmen.
- Physik in `js/rules/` nur mit + - * / und sqrt: Beide Handys rechnen jeden Zug selbst nach und müssen exakt dasselbe erhalten.
- Update: VERSION in `sw.js` UND `js/app.js` erhöhen, pushen. Handys aktualisieren nur über Einstellungen → Nach Updates suchen.
- Online: öffentliche MQTT-Vermittler (EMQX und HiveMQ, parallel), AES-GCM mit Schlüssel aus dem Code. Keine Verfügbarkeitsgarantie; Tausch nur in `js/net.js` und der CSP in `index.html`.
