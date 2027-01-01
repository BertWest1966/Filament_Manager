FILAMENT MANAGER 12.8.1
=======================

Beheer van filamentspoelen en refills, met QR-stickers en synchronisatie
tussen toestellen via Firebase.

INSTALLEREN OP GITHUB
---------------------
0. Maak eerst een back-up in de huidige app (Meer > Back-up maken).
1. Zorg dat al je toestellen online en gesynchroniseerd zijn.
2. Pak dit ZIP-bestand uit.
3. GitHub > Filament_Manager > Add file > Upload files.
   Sleep de INHOUD van de map erin (index.html, assets, js, ...), niet de map zelf.
   Klik op Commit changes. Bestaande bestanden worden vervangen.
4. Wacht een paar minuten en open de app opnieuw, eerst op één toestel.
   Op iPhone: sluit de app volledig af en open ze opnieuw, zo nodig twee keer.
   Onder Meer (Instellingen) staat onderaan "Versie 12.8.1".
5. Open daarna de app op je andere toestel(len).

BELANGRIJK: gebruik niet versie 11 op het ene toestel en versie 12 op het andere.
Versie 11 vervangt bij elke wijziging alle gegevens in de cloud.

Deze bestanden van versie 11 mag je op GitHub verwijderen:
  js/status-badge.js, INSTALL-v11.1.9.txt, README-FIREBASE-11.1.8.txt

TERUG NAAR VERSIE 11
--------------------
GitHub bewaart de vorige versie (Commits). De gegevens blijven leesbaar voor versie 11.
Eigen schermkleuren en besteldatums worden daar niet getoond.

GEGEVENS
--------
Opslag op het toestel: filament_manager_v10_0 (dezelfde plaats als voorheen).
Firebase: users/<uid>/filamentManager/state (ongewijzigd).
De regels in firebase-rules.json zijn ongewijzigd; controleer in de Firebase
Console (Realtime Database > Rules) of ze daar ook actief zijn.

Bij een nieuwe versie: pas het versienummer aan in js/app.js, service-worker.js,
index.html (?v=...) en js/sync.js (import van firebase.js).

MEEGELEVERDE BIBLIOTHEKEN (js/vendor)
-------------------------------------
Firebase JS SDK 12.19.0 (Apache-2.0), html5-qrcode 2.3.9 (Apache-2.0),
qrcode-generator 2.0.4 (MIT).
