Filament Manager - versie 11.1.8
================================

Status
------
Stabiele Firebase-versie, gebaseerd op versie 9.0.1.

Nieuw in 10.1
-------------
- Firebase Authentication met e-mail/wachtwoord.
- Firebase Realtime Database als gedeelde gegevensbron.
- Automatisch laden van gegevens bij openen.
- Automatische realtime synchronisatie tussen Mac en iPhone.
- Aanmeldsessie wordt op het apparaat onthouden.
- Lokale opslag blijft beschikbaar als cache en noodkopie.
- JSON back-up en herstel blijven beschikbaar.
- Bestaande 9.0.1-gegevens kunnen bij de eerste ingebruikname worden overgenomen.

Ongewijzigd uit 9.0.1
----------------------
- Verbruiksregistratie.
- Statistieken per maand, kwartaal, jaar en totaal.
- QR-scanner en camera.
- Voorraad-, bestel-, catalogus- en bibliotheekfuncties.
- Stickerafmetingen 50 x 70 mm.

Normale werking
---------------
Na aanmelden worden gegevens automatisch uit Firebase geladen.
Wijzigingen op Mac of iPhone worden automatisch naar Firebase geschreven en op het andere apparaat bijgewerkt.
Handmatig importeren of exporteren is niet nodig voor de dagelijkse synchronisatie.

Back-up
-------
De bestaande JSON back-upfunctie blijft behouden en wordt aanbevolen als extra onafhankelijke back-up.

Hersteloptie
------------
Onder Meer -> Firebase synchronisatie staat:
"Cloud herstellen vanaf lokale kopie".

Gebruik deze knop alleen als herstelactie. De lokale gegevens van het huidige apparaat overschrijven dan de gegevens in Firebase.

Firebase
--------
Toegestane UID:
EOsNru7BilUx9GguaBk0QxxY9oo1

Databasepad:
users/EOsNru7BilUx9GguaBk0QxxY9oo1/filamentManager/state

Versie 10.9.2 gebruikt voor compatibiliteit dezelfde lokale opslagsleutel als de werkende 10.0-build:
filament_manager_v10_0

Wijziging in 10.9.2
-----------------
- Dashboardweergave op iPhone compacter gemaakt.
- Hoeveelheid op de spoel gebruikt een smallere keuzeknop.
- Aantal beschikbare refills staat duidelijk in een compacte badge.
- Firebase-synchronisatie en opslaglogica zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- Tekst in de hoeveelheidknop op het dashboard kleiner gemaakt.
- De compacte breedte van de knop blijft behouden.
- Refill-badge, Firebase en synchronisatielogica zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- Hoeveelheidselector compacter gemaakt op Mac én iPhone.
- Lettergrootte verlaagd naar 12 px op desktop en 11 px op mobiel.
- Native browseropmaak van de selector uitgeschakeld zodat de ingestelde lettergrootte effectief wordt toegepast.
- Eigen compacte pijltjes toegevoegd.
- Firebase, gegevens en synchronisatie zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- Op spoel-etiketten worden categorie en type afgedrukt in de categoriekleur.
- Dezelfde kleuren als op het dashboard worden gebruikt:
  PLA blauw, PETG groen, TPU paars, ASA oranje, ABS rood, PA/Nylon petrol en PC paars.
- Kleur, leverancier, referentie, spoelnummer en QR-code blijven zwart.
- Refill-etiketten blijven ongewijzigd.
- Firebase en synchronisatie zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- Op spoel-etiketten worden nu categorie + type, kleur, leverancier, referentie en het woord "spoel" in de categoriekleur afgedrukt.
- QR-code en groot spoelnummer blijven zwart voor maximale leesbaarheid en scanbaarheid.
- Refill-etiketten blijven ongewijzigd.
- Firebase en synchronisatie zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- De categoriekleur op etiketten wordt nu ook toegepast op refill-etiketten.
- Op zowel spoel- als refill-etiketten staan categorie + type, kleur, leverancier, referentie en het woord "spoel"/"refill" in de categoriekleur.
- QR-code en groot nummer blijven zwart voor leesbaarheid en scanbaarheid.
- Firebase en synchronisatie zijn niet gewijzigd.

Wijziging in 10.9.2
-----------------
- Nieuwe gevulde spoelen worden geblokkeerd wanneer hetzelfde filament al op een andere actieve, niet-lege spoel aanwezig is.
- Een lege bestaande spoel kan niet opnieuw gevuld worden wanneer hetzelfde filament nog op een andere actieve, niet-lege spoel zit.
- Deze controle geldt voor handmatig niveau wijzigen, detailweergave, QR-niveauaanpassing en het koppelen van een refill.
- Bij blokkering toont de app op welk spoelnummer het filament al aanwezig is.
- Bestaande dubbele situaties worden niet automatisch gewijzigd en kunnen worden opgebruikt.
- Bestaande dubbele spoelen blijven normaal bewerkbaar zolang ze niet van leeg naar gevuld gaan of van filament veranderen.
- Refillvoorraad mag nog steeds meerdere refills van hetzelfde filament bevatten.
- Firebase en synchronisatie zijn niet gewijzigd.

Correctie 10.9.2
----------------
- De duplicatencontrole werkt nu volledig lokaal.
- Bij een nieuwe spoel of bij het wijzigen van het filament van een bestaande spoel wordt gecontroleerd of hetzelfde filament nog op een andere niet-lege actieve spoel staat.
- Dit geldt ook als de doelspoel zelf leeg is en op 0% staat.
- Refill koppelen en een lege spoel opnieuw vullen worden eveneens geblokkeerd wanneer hetzelfde filament al op een andere niet-lege actieve spoel aanwezig is.
- Firebase is hiervoor niet nodig en is niet aangepast.

Correctie 10.9.2
----------------
- De controle vergelijkt nu de echte filamentidentiteit in plaats van alleen het interne filament-ID.
- Identiteit = categorie + type + kleur + merk + leverancier + leveranciersreferentie.
- Daardoor wordt hetzelfde filament ook herkend wanneer het dubbel in de catalogus voorkomt met verschillende interne IDs.
- In het spoelvenster wordt een verboden filamentkeuze meteen gemeld en teruggedraaid.
- De controle bij Opslaan blijft als tweede beveiliging actief.
- Werkt volledig lokaal; Firebase is hiervoor niet nodig.

Wijziging in 10.9.2
-------------------
- Op het scherm Spoelwissel / refill koppelen wordt onder het spoelnummer nu het gescande filament getoond.
- Onder het refillnummer wordt eveneens het filament getoond.
- De visuele controle toont categorie + type + kleur, inclusief kleurbolletje.
- De info verschijnt zowel bij scannen als bij manueel invullen van een geldig nummer.
- Hierdoor kan vóór 'Scan bevestigen' en 'Koppelen' visueel gecontroleerd worden of spoel en refill bij hetzelfde filament horen.
- Firebase en gegevensstructuur zijn niet gewijzigd.
\nVersie 10.9.2: zoekfunctie groepeert resultaten per filament. Uitklappen toont actieve spoelen met hoeveelheid en niet-klikbare refillnummers. Spoelnummers openen de bestaande bewerking. Firebase en opslagstructuur ongewijzigd.\n
Wijziging in 10.9.2
-------------------
Meerdere actieve spoelen mogen hetzelfde filament bevatten. Bij het aanmaken van een tweede spoel verschijnt een expliciete bevestiging met de nummers en niveaus van reeds aanwezige spoelen. Ook bij het wijzigen van een spoel naar een ander filament, activeren van een lege spoel via het dashboard en koppelen van een refill is de blokkering vervangen door een expliciete bevestiging. Dubbele spoelnummers blijven verboden. De bestaande voorraad-, QR- en Firebase-gegevensstructuur is ongewijzigd.

Wijziging v10.9.2:
Bij het wijzigen van het filament van een bestaande spoel verschijnt eerst een bevestiging met het vorige en het nieuwe filament, de oude en nieuwe hoeveelheid en het bestaande spoelnummer. Bij annuleren wordt de wijziging niet opgeslagen. Is de spoel volgens het systeem nog niet leeg, dan vermeldt de melding dit expliciet. De aparte bevestiging als hetzelfde filament al op andere spoelen staat blijft behouden.


Versie 11.1: grafieken (periode, categorie en type) boven de bijbehorende tabellen. Tabellen van periode en categorie passen zonder horizontaal scrollen op iPhone; detailoverzicht en logboek tonen daar compacte kaarten. Desktop-tabellen blijven behouden. Zelfde Firebase-account, datamodel en localStorage-sleutel.


Versie 11.1: grafisch categorie-overzicht op Dashboard, waarschuwingen voor actieve spoelen op 25% of minder zonder refill, en selecteerbare geschiedenis per spoelnummer. Responsive voor Mac/iPhone. Bestaande gegevensopslag, import/export en Firebase-onboarding ongewijzigd. Oude geschiedenis toont alleen voorheen vastgelegde gebeurtenissen, inclusief verbruiksregistraties.

Versie 11.1: spoelkeuze in historiek toont spoelnummer, categorie, type en kleur; verbeterd contrast van dashboard, waarschuwingen en historiek.


Versie 11.1: scan één spoel; toon alle refills met exact hetzelfde filament-ID, kies er één en bevestig vóór koppelen. Refill scannen blijft als alternatief.

Versie 11.1.1: wis-knop (×) in alle tien zoekvelden: algemeen, Dashboard, catalogus, voorraad, Spoelen, Refills, automatische bestellijst, bestellingen, bibliotheken en logboek. Eén klik/tik wist de zoektekst en herstelt direct de ongefilterde resultaten via dezelfde bestaande zoekfunctie. De onderliggende voorraad-, QR- en Firebase-data blijven ongewijzigd.

Versie 11.1.2: bij Manueel een numeriek gesorteerde keuzelijst van actieve spoelnummers, met filament en resterend niveau. Na selectie verschijnt automatisch dezelfde lijst van exact overeenkomende refills als bij spoelscan. Na refillkeuze blijft de definitieve bevestiging gelden. Scanmodus, Firebase en gegevensopslag blijven behouden.

Versie 11.1.3: bij het aanmaken van een nieuwe spoel is "Na aanmaken automatisch QR-label afdrukken" standaard ingeschakeld. Na succesvol opslaan opent onmiddellijk het bestaande QR-label in de afdrukweergave (één label). Bestaande spoelen wijzigen drukt niet automatisch af. De gebruiker kan het vinkje uitzetten. Voor elke printopdracht geldt maximaal 9 labels (3 x 3 op één A4), ook bij selectie van labels in de voorraad. Bij meer dan 9 geselecteerde labels wordt de volledige opdracht geweigerd met een melding, zodat niets half op een volgende pagina wordt afgedrukt. Data/Firebase ongewijzigd.

Versie 11.1.4: nieuwe refills hebben standaard ook de optie om na aanmaken automatisch hun QR-label in de afdrukweergave te openen. De optie kan voor het opslaan uitgezet worden. Bij bewerken wordt niet automatisch geprint. Ook de refill-labels blijven onder de bestaande grens van maximaal 9 per afdrukopdracht. Dubbele actieve refillnummers worden geblokkeerd.

Versie 11.1.5: labelafmetingen hersteld naar 90 x 55 mm. Op één A4 worden maximaal negen labels geplaatst in een raster van twee kolommen en vijf rijen (de laatste plek blijft leeg bij negen labels). Printermarges 7 mm. QR-code en inhoud horizontaal naast elkaar voor leesbaarheid; refillnummer blijft rood. De bestaande automatische labeloptie bij het aanmaken van nieuwe spoelen en nieuwe refills is behouden, standaard aangevinkt en niet actief bij wijzigen van bestaande voorraad. Controleer bij afdrukken A4, schaal 100%, geen automatische schaalverkleining en geen headers/footers.

Versie 11.1.6: labelafmetingen ingesteld op 70 mm breed x 50 mm hoog voor spoelen en refills. Maximaal 9 labels per printopdracht. Automatische labelafdruk bij nieuwe spoelen/refills behouden. Bij printen A4, schaal 100%, kop-/voetteksten uit; controleer werkelijke maat met een proefafdruk.

Versie 11.1.8: afdruklabels in staande orientatie 50 mm breed en 70 mm hoog (3 kolommen x 3 rijen, max 9 per A4). Vaste pagina- en sheet-hoogtes verwijderd om lege tweede pagina op iPhone/Safari te voorkomen. Automatisch afdrukken voor nieuwe spoelen/refills ongewijzigd.

Versie 11.1.8: zoekvelden ondersteunen meerdere zoekwoorden die overal in categorie, type, kleur en waar van toepassing spoel-/refillnummer mogen staan. Voorbeelden: PLA Grey, Grey PLA, PLA Basic Grey. Ook het tussenwoord en wordt genegeerd. De bestaande gegevens, Firebase en printopmaak blijven gelijk.
