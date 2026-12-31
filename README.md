# Game Time
29 Spiele, alleine gegen einen Bot (Einfach/Mittel/Schwer) oder online gegen Freunde per 6-stelligem Code. Reine Web-App ohne Build.

- Testen: `node scripts/serve.mjs` → http://localhost:5186. Zweiter Spieler: http://127.0.0.1:5186 (eigener Speicher).
- Automatische Tests: `sh test/alle.sh` (läuft parallel, unter einer Minute). Bedienen im Browser: `await import('/test/hilfe.js')`.
- Aufbau: `js/rules/` reine Regeln + Bot, `js/views/` Anzeige, `js/games.js` Liste der Startseite, `js/room.js` Online- und Bot-Partie. Neues Spiel überall eintragen, Dateien in `sw.js` (SHELL) aufnehmen.
- Physik in `js/rules/` nur mit + - * / und sqrt: Beide Handys rechnen jeden Zug selbst nach und müssen exakt dasselbe erhalten.
- Update: VERSION in `sw.js` UND `js/app.js` erhöhen, pushen. Handys aktualisieren nur über Einstellungen → Nach Updates suchen.
- Online: öffentliche MQTT-Vermittler (EMQX und HiveMQ, parallel), AES-GCM mit Schlüssel aus dem Code. Keine Verfügbarkeitsgarantie; Tausch nur in `js/net.js` und der CSP in `index.html`.
- Profil und Bilanz: `js/profile.js`. Name, Foto (auf max. 192 px verkleinert) und Ergebnisse liegen nur im localStorage. Das Foto geht bei Online-Partien einmal verschlüsselt an den Gegner (Themen `fh`/`fg`).
- Spielbildschirm: `.play` in `css/app.css` füllt den ganzen Bildschirm, im Querformat stehen die Spieler links. Zeichenflächen (`stage()` in `js/views/kit.js`) wachsen mit `tall`/`wide` mit. Prüfen im Browser mit `await T.check()`.
- `sudden` in den Regeln: Wer zuerst scheitert, verliert sofort (Gravity Run).
- Spielablauf wie bei „2 Player Games“: 3-2-1 vor jeder Runde, Halbkreis „Du bist dran“ am Rand, Hintergrund wechselt mit dem Spieler, großes Wort am Ende (`countIn`, `bubble`, `finale` in `js/app.js`).
- Freunde (`js/friends.js`): Nach einem Online-Spiel kennen beide den öffentlichen Schlüssel des anderen. Daraus entsteht ein geheimer Kanal für „online“, „offline“ und Einladungen.
- QR-Codes (`js/qr.js`): eigener Erzeuger und Leser, ohne fremde Bausteine. Im Profil gibt es zwei: „Freund werden“ (öffentlicher Schlüssel, Briefkasten-Geheimwort und Name im `#g=`- oder `#u=`-Teil des Links; mit Punkten und Foto in der Mitte) und „App installieren“. „Freund scannen“ liest den Code mit der Kamera in der App, weil die iPhone-Kamera Links immer im Browser öffnet.
- Aussehen: `css/led.css` liegt über `css/app.css` (dunkel, LEDs, Tasten wie das Steuerkreuz im App-Icon). Hintergrund der Zeichenflächen: `scene()` in `js/views/kit.js`. Icons: `python scripts/make_icons.py`.
- Chat und Turnier: Der Chat steckt im Stand jedes Spielers (`say()` in `js/room.js`). Beim Turnier (`js/cup.js`) wechselt im selben Raum das Spiel von Runde zu Runde; die Reihenfolge ergibt sich auf beiden Handys aus dem Code. Ändern sich Regeln oder kommen Spiele dazu, `PROTO` in `js/room.js` erhöhen: Verschiedene Versionen spielen dann nicht miteinander, sondern bekommen den Hinweis zum Aktualisieren.
- Flacher Stil mit dicken Linien: `js/views/flat.js` (Tischtennis, Tiere, Fußball-Billard, Käsekästchen, Cornhole, Flappy Jump). Billard: `js/views/pool.js`. Die Tiere haben ihren Umriss in `js/rules/animals.js`, Zeichnung und Physik nutzen denselben.
- Gelöschte Freunde stehen in `db.gone` und kommen nur über den persönlichen Code zurück.
- Farben (`js/theme.js`): Hintergrund und Knöpfe lassen sich in den Einstellungen ändern.
- Weiche Online-Bewegungen: `js/peer.js` verbindet zwei Handys direkt (WebRTC, Absprache verschlüsselt über den Raum); klappt das nicht, läuft alles über den Vermittler. Live-Punkte tragen Nummer und Uhr des Senders, `glide()` in `js/views/kit.js` zeigt sie gleichmäßig. `play()` rechnet Zwischenbilder.
- Runde zu dritt oder viert (`js/group.js`, Ludo und Letzte Karte): Der Gastgeber führt den Stand, freie oder verlassene Plätze spielt ein Bot auf seinem Handy. Regeln dafür: `init(seed, spieler)`.
- Vibration: nur über `buzz()` aus `js/haptic.js` (Schalter in den Einstellungen). Anleitung mit Hand: Texte und Punkte in `js/views/teach.js`; neue Spiele dort und bei den Suchwörtern (`ALSO` in `js/app.js`) eintragen.
- Update-Mitteilungen (`js/push.js`, Empfang in `sw.js`): Nach jedem `git push` einer neuen Version `node scripts/melden.mjs` ausführen. Der geheime Schlüssel und die Adressen liegen in `~/.game-time/mitteilungen.json`; ohne diese Datei müssen alle ihre Mitteilungen neu einschalten.
- Startseite: Gruppen in `KINDS` (`js/app.js`), „Weiterspielen“ aus `db.last`. Heller Modus: Klasse `hell` am `<html>`, Farben in `js/theme.js`; Spieltische behalten die dunkle Palette (`--d-…`).
- Zu dritt oder viert (Letzte Karte, Ludo, Memory mit 40 Karten, Kästchen) online: `togetherSheet` (`js/app.js`) lädt mehrere Freunde auf einmal ein; eine Runde für vier kann der Gastgeber mit drei Spielern starten (`shrink` in `js/group.js`, nur wenn alle `flex` melden).
