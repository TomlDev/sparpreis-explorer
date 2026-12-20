<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img alt="Sparpreis-Explorer" src="docs/logo.svg" width="580">
  </picture>
</p>

# Sparpreis-Explorer

Findet billige Sparpreise auf genau den Verbindungen, die **wahrscheinlich nicht klappen**,
und hilft dir, daraus das Beste zu machen.

Ein Sparpreis gilt nur für die gebuchten Züge (Zugbindung). Diese **Zugbindung entfällt aber,
sobald absehbar ist, dass du mindestens 20 Minuten später am Ziel ankommst**, zum Beispiel
weil ein Anschluss platzt. Dann darfst du jeden anderen Zug nehmen, auch einen schnelleren
ICE. Ab 60 Minuten Verspätung gibt es zusätzlich Geld zurück.

Die App schätzt aus echten Ist-Zeiten der letzten Monate für jede Verbindung, **wie oft ihre
Anschlüsse klappen** und **wie wahrscheinlich du ≥ 20 min zu spät ankommst**. So findest du
das billigste Ticket mit der besten Chance auf eine freie Zugwahl. Gesucht werden auch
Verbindungen, die bahn.de so nicht vorschlägt: oft reicht ein kurzes ICE-Stück, der Rest läuft
im Nahverkehr, und alles ist ein durchgehendes Ticket zum Sparpreis.

> **Hinweis:** Privates Hobbyprojekt, nicht mit der Deutschen Bahn verbunden. Preise und
> Wahrscheinlichkeiten ohne Gewähr. Ob die Zugbindung aufgehoben ist, entscheidet die
> tatsächliche Verspätung, nicht die Statistik. Das Logo ist nur an die Farben der DB angelehnt.

## Anschluss-Quote und Flex-Chance

Das Herz der App. Jede Verbindung trägt vorne zwei Werte:

| Wert | Bedeutung | Für die Flex-Suche gut, wenn … |
|---|---|---|
| **Anschluss X %** | Wie oft **alle** Umstiege der Verbindung in den letzten Monaten geklappt hätten | **niedrig** |
| **🎲 Flex Y %** | Geschätzte Chance, **≥ 20 min später** am Ziel zu sein: Zugbindung aufgehoben | **hoch** |

Die Anschluss-Quote ist farbig markiert, je eher etwas platzt, desto auffälliger:

- 🔴 **unter 5 %:** klappt so gut wie nie
- 🟢 **unter 10 %:** kräftiges Grün
- 🟢 **unter 15 %:** mittleres Grün
- 🟢 **unter 25 %:** dunkles Grün
- ⚪ **darüber:** grau

So entstehen die Zahlen:

- **Pro Umstieg** steht im Fahrtverlauf, wie oft er verpasst worden wäre („**N % weg**“).
  Gerechnet wird mit der geplanten Umstiegszeit, der Verspätungsverteilung des ankommenden
  Zugs und damit, wie pünktlich der Anschlusszug selbst abfährt. Auch der Takt zählt: Bei
  einer Linie, die alle 10 min fährt, kostet ein verpasster Anschluss kaum Zeit.
- **Die Flex-Chance** setzt sich aus verpassten Anschlüssen, Zugausfällen und der Verspätung
  des letzten Zugs zusammen. Maßgeblich ist immer die Verspätung am Ziel: Ein verpasster
  Anschluss oder Ausfall zählt nur, wenn ihn kein späterer Umstieg mit genug Puffer wieder
  auffängt (wer 3 h in Mannheim wartet, ist trotz verpasster S-Bahn pünktlich).
- **Bauphasen zählen nicht als Ausfälle:** Fuhren an einem Bahnhof oder auf einer Linie in
  einem Monat massenhaft Züge nicht (mindestens 15 % und mindestens dreimal so viele wie im
  ruhigsten anderen Monat), war das meist eine Baustelle. Die „Ausfälle“ dieses Monats
  werden ignoriert, die Verspätungen der Züge, die fuhren, zählen weiter.
- **Die Datenbasis** ist so genau wie möglich: erst die Zugnummer, sonst die Linie zur selben
  Uhrzeit, dann die Linie, zuletzt der Bahnhof. Ältere Monate zählen weniger, dieselbe
  Jahreszeit und derselbe Wochentag können stärker gewichtet werden.
- **Nur Umstiege im Ticket zählen:** Oft gilt der Sparpreis nur für einen Teil der Strecke
  („Gilt nur für …“), etwa ohne die Straßenbahn am Anfang. Ein Umstieg außerhalb des Tickets
  hebt keine Zugbindung auf und ist ungeschützt. Die App liest den echten Geltungsbereich bei
  der DB aus, zeigt ihn an jeder Verbindung („🎫 Gilt nur für Essen-Steele – Freiburg“),
  markiert solche Abschnitte („nicht im Ticket“) und warnt vor knappen
  ungeschützten Umstiegen, je nach Verkehrsmittel: nach Tram und U-Bahn unter 3 min, nach
  Bussen unter 7 min, nach Zügen unter 10 min. Fehlt ein Zug im Ticket, ist die Verbindung rot
  und fliegt aus der Liste (außer das Deutschland-Ticket deckt den Nahverkehr ab). Die Suche
  prüft das für alle angezeigten Preise; ist einer noch nicht geprüft, steht
  „⚠ Geltungsbereich ungeprüft“ daran, und Aufklappen holt die Prüfung sofort nach.

Die Daten stammen aus dem offenen Datensatz
[piebro/deutsche-bahn-data](https://huggingface.co/datasets/piebro/deutsche-bahn-data) und
werden unter **Einstellungen → Pünktlichkeit** einmal geladen und ausgewertet. Die Suche
selbst lädt dafür nichts nach.

## Flex-Tag: der günstigste Flex-Preis eines Tages

Der Modus für die eigentliche Jagd. In der Suche **„Ganzer Tag: günstigste
Flex-Verbindung“** einschalten und ein Datum wählen:

1. Die App sucht den ganzen Tag ab 05 Uhr in **6 Zeitfenstern** nacheinander (schont die
   DB-Schnittstellen, dauert ein paar Minuten).
2. Sie nimmt nur Tickets mit **genau einem Fernverkehrs-Abschnitt**: das kurze ICE-Stück,
   das den Sparpreis möglich macht.
3. Vorab wird ausgesiebt: **Min. Flex** (Standard 65 %), **Max. Anschluss** (30 %) und
   **Max. Preis** (40 €) stehen direkt in der Suche und bestimmen schon, welche Kandidaten
   überhaupt einen Preis abfragen.
4. Das Ergebnis ist **nach Preis gruppiert**: je Preis eine Zeile pro Verbindung mit
   Anschluss- und Flex-Wert ganz vorne. Bei gleichem Preis steht die Verbindung zuerst, die
   eher platzt (niedrigere Anschluss-Quote, dann höhere Flex-Chance).
5. Antippen öffnet die Details, **„Bei DB prüfen“** öffnet genau dieses Ticket auf bahn.de
   (mit Zwischenhalten und BahnCard), dort buchen.

Gezeigt werden nur Züge des gesuchten Tages. Was gerade ausgeblendet ist, steht unter der
Liste („12 ausgeblendet: 7 ohne Preis · 3 Ticket deckt nicht die ganze Strecke …“): Während
der Suche fallen Treffer heraus, sobald sie einen Preis haben (dann die ohne Preis), sich als
Teilticket entpuppen oder über eine Grenze rutschen. Die Sortierung **🎯 Günstig & oft Flex** zeigt
außerdem nur die Verbindungen, die nicht von einer billigeren *und* flexibleren geschlagen
werden; **🎲 Unzuverlässigste** sortiert rein nach Flex-Chance.

**Früher aussteigen:** Suchst du ein Ziel, das unterwegs auf einer schon gesuchten Strecke
liegt, zeigt die App passende Tickets aus diesen Suchen gleich mit, ohne neue Abfragen
(„🚪 Ticket bis X, du steigst in Y aus“). Fahrgastrechte zählen dabei am Ticketziel.

## Am Reisetag: Prognose und Ersatzverbindung

Gebucht ist ein günstiges Ticket mit hoher Flex-Chance, jetzt zählt der Tag selbst:

- **Sparsam hinschauen:** Ab 30 min vor dem ersten Zug fragt die App Zug für Zug: den
  aktuellen bzw. nächsten Zug alle 10 min und genau zu Abfahrt/Ankunft, spätere Züge (nur
  bei Fahrten ohne „Nehme ich“) alle 30 min. Fehlgeschlagene Abfragen warten 10 min, lehnt
  die DB einen Browser-Fingerabdruck ab, wechselt die App automatisch. (Die Abfrage einer
  ganzen gebuchten Verbindung liefert bei der DB nur Planzeiten – deshalb pro Zug.)
- **Prognose:** Verspätung am Ticketziel, platzende Anschlüsse, Ausfälle – oben in der
  Heute-Leiste (beim Scrollen auf eine Zeile verkleinert) und auf der Fahrt-Seite.
- **Das Urteil der DB zählt:** Mit verbundenem DB-Konto liest die App während der Fahrt alle
  10 min die *Reisebegleitung* deiner Buchung – dieselben Angaben wie im DB Navigator:
  Zugbindung **aufgehoben/besteht**, Verbindung **fahrbar/nicht mehr fahrbar**, Alternative
  **möglich/nötig**. Dafür bleibt währenddessen ein bahn.de-Tab auf dem Server offen (kein
  ständiges Neu-Anmelden). Jede Änderung landet mit Uhrzeit als **Beleg** an der Fahrt –
  ein neuer Eintrag nur bei neuen Live-Daten, nicht mehr nach dem Reisetag. Von vielen
  DB-Meldungen an einem Zug bleibt die neueste sichtbar, die früheren sind eingeklappt.
- **Ohne DB-Konto schätzt die App selbst:** Unter 2 min zum Umsteigen gilt ein Anschluss als
  nicht erreichbar, ≥ 20 min am Ziel heben die Zugbindung auf. Zusätzlich sucht sie im
  DB-Live-Fahrplan die schnellste Weiterfahrt ab dem Bruchpunkt – gesucht ab dem Moment, in dem
  du dort wärst (nicht ab jetzt), bis zwei Stunden nach der geplanten Ankunft – und sagt, wie spät
  (oder wie viel früher) du damit ankommst.
- **Ersatzverbindung wählen:** Ist die Zugbindung weg, zeigt die Fahrt-Seite die nächsten
  Verbindungen ab dem Start (unterwegs ab dem Bruchpunkt) mit Echtzeit, Anschluss-Quote und
  Flex-Chance. Ein Tipp auf **„Nehme ich“** trägt sie als verknüpfte Ersatzfahrt ein; die
  Live-Verfolgung läuft dort weiter. Kommt auch die Ersatzfahrt ≥ 60 min zu spät, gibt es
  dafür die Entschädigung.

- **Aus dem Home-Portal angemeldet öffnen:** Die Kachel „Sparpreis-Explorer“ im Home-Portal
  öffnet die App über `/sso` gleich angemeldet (Einmal-Token, 60 s gültig, nur einmal
  verwendbar; gleiches `SSO_SECRET` in beiden `.env`). Ohne `SSO_SECRET` ist `/sso` aus.

## Was die App sonst kann

**Günstige Tickets finden**

- **Günstigere Alternativen zu deiner Wunschverbindung:** Du wählst eine Verbindung als
  Referenz, die App sucht alle billigeren Varianten mit denselben ersten Zügen.
- **Echte Sparpreise:** Jeder Preis kommt direkt von der DB, inklusive BahnCard, Klasse und
  Deutschland-Ticket aus deinen Einstellungen. Auch Pro-Forma-Preise über Zwischenhalte.
- **Nur gültige Tickets:** Ein grüner Haken bedeutet: Das Ticket deckt alle Züge der
  Verbindung ab.
- **Kalender:** zeigt den günstigsten Preis pro Tag.
- **Gutscheine griffbereit:** Oben rechts in der Suche stehen deine offenen DB-Gutscheine;
  ein Tipp zeigt die Nummern mit Kopier-Knopf zum Einlösen auf bahn.de.
- **Welcher Gutschein ist weg?** Die Buchungsmails sagen nur „per Gutschein“. Bleibt ein Rest,
  schickt die DB dafür einen neuen Gutschein mit der Auftragsnummer – die App rechnet
  alter Wert = Preis + Rest, hakt den passenden alten Gutschein ab und fragt nach, wenn
  mehrere gleich hohe in Frage kommen.
- **Gutschein eintragen:** Neue Gutscheine sind vorab ein Jahr gültig (Datum vorausgewählt).
  War er doch nicht eingelöst oder wurde gelöscht, reicht die Nummer – er kommt mit Betrag
  und Gültigkeit wieder als offen zurück.
- **Eingelöst – rückgängig:** Nach dem Abhaken (oder einer Antwort auf „Welcher Gutschein?“)
  erscheint unten ein Hinweis mit „Rückgängig“. Solange er steht, bleibt der abgehakte
  Gutschein an seinem Platz – der nächste rutscht also nicht unter den Finger.
- **Filter und Sortierung:** Preis, Dauer, Umstiege, ICE-Anteil, Fernverkehrs-Abschnitte,
  Flex-Chance, Anschluss-Quote, Ankunfts- statt Abfahrtszeit und mehr.
- **Filter kurz ausschalten:** Jeder Grenzwert hat einen Haken – weg damit, und der Filter
  wirkt nicht mehr, der Wert bleibt aber stehen. „Alle Filter kurz aus“ zeigt alles mit
  durchgehendem Ticket; unter der Liste lässt sich jeder Grund („3 Flex-Chance zu niedrig ✕“)
  direkt antippen, um genau diesen Filter auszuschalten.
- **Ehrlich, wenn Daten fehlen:** Blockt die DB Abfragen (Bot-Schutz) oder hat der offene
  Fahrplan einen Tag noch nicht (nach dem Fahrplanwechsel im Dezember), sagt die Suche das,
  statt einfach wenig zu finden. Kennt die DB einen Start-Halt im neuen Fahrplan noch nicht,
  fragt sie ab dem Ersatz-Start (z. B. dem Hbf).
- **Alles in der URL:** Suche, Filter, Sortierung, Gruppierung und aufgeklappte Verbindungen
  stehen jederzeit in der Adresse – Neuladen oder ein geteilter Link zeigt genau das, was du
  siehst (die Ergebnisse kommen dabei aus dem Cache, ohne neue Abfragen). Wer die Startseite
  ohne Parameter öffnet (Logo, eingetippte Adresse), landet wieder bei seinem letzten Stand.
- **Profil oder einzelner Bahnhof:** Von und Nach sind entweder ein Profil (mehrere Bahnhöfe,
  Haupt- und Ausweichbahnhof) oder per „Bahnhof suchen …“ genau ein Bahnhof. Gesuchte
  Bahnhöfe bleiben in der Auswahl, und ein Link mit einem Bahnhof (`o=st:…`) zeigt seinen Namen.
- **Neue Suche:** Der Knopf unten rechts setzt alles zurück – keine Ergebnisse, heute,
  Standardroute und -einstellungen. Der Cache bleibt; ihn leert „Alles leeren“ in den Einstellungen.
- **Wird mit der Zeit besser:** Die App merkt sich Strecken, Umstiegsbahnhöfe und Preise
  deiner Suchen und findet auf der Stammstrecke schneller Treffer.

**Reisen festhalten und Entschädigung holen**

- **Kalender mit all deinen Fahrten:** aus der Suche per „Gebucht“, von Hand, automatisch aus
  den Buchungsmails (IMAP) oder aus deinem **DB-Kundenkonto** (inklusive Preis je Richtung
  bei Hin- und Rückfahrt).
- **Ticket als Foto:** „Import“ nimmt auch Fotos und Screenshots – auf dem Handy direkt aus der
  Fotomediathek oder mit der Kamera. Ein Screenshot des Tickets in DB Navigator („Reisedetails →
  Ticket“) wird zur Fahrt: Richtung, gebundene Züge, Preis je Richtung, Auftrag, BahnCard und
  „Zugbindung aufgehoben“; mit beiden Richtungen kennt die App den Gesamtpreis. Auch ein Foto
  eines Papiertickets wird gelesen. Die Texterkennung läuft auf deinem Server (tesseract), das
  Foto bleibt an der Fahrt.
- **Mehrere Postfächer:** Die App liest beliebig viele IMAP-Postfächer (je eins mit eigenem
  Ordner und Stand) – z. B. das, an das deine Buchungsmails gehen, und die Adresse, die in
  online eingereichten Fahrgastrechte-Anträgen steht. Wird diese Antwort-Adresse von keinem
  Postfach gelesen, warnen die Einstellungen, damit kein Bescheid verloren geht – ist sie nur ein
  Alias, den du an ein gelesenes Postfach weiterleitest, genügt ein Haken („wird weitergeleitet“).
- **Änderungsmails der DB:** „Fahrplanänderung …“, „Geänderte Fahrtzeiten …“ und „Mehrere
  Änderungen …“ landen an der passenden Fahrt – mit jeder einzelnen Änderung (neue Abfahrt,
  anderer Zug, anderes Gleis) und dem Hinweis, wenn die DB die Zugbindung aufhebt.
- **Echte Zeiten jeder Fahrt:** Die App verfolgt deine Züge am Reisetag live (alle 10 min
  und genau zur Abfahrt und Ankunft) und ergänzt später die offiziellen Ist-Zeiten aus den
  Open Data. Selbst gemessene Werte bleiben immer erhalten, auch wenn die DB ihre Daten
  nachträglich ändert.
- **Doppelt gebucht?** Überschneiden sich zwei Fahrten zeitlich, steht „Doppelt gebucht“
  daran; bis du entscheidest, sind beide normale Fahrten. „✓ Nehme ich“ macht die andere zur
  ausgegrauten Reserve, „✗ Nehme ich nicht“ geht auch für beide. Zwei Buchungen derselben
  Fahrt (gleicher Tag, Start und Ziel) stehen in der Liste als **ein Eintrag** mit beiden
  Aufträgen; ein Tipp öffnet die genommene, oben auf der Fahrt-Seite wechselst du zur anderen.
- **Fahrten als Zeitleiste:** Jede Fahrt in der Liste zeigt ihre Züge als farbigen Balken –
  jeder Abschnitt so lang, wie der Zug fährt (ICE rot, Regio grau, S-Bahn grün, Bus lila),
  die Zugnamen darunter, dazu Status und Umstiege in Worten.
- **Fahrt-Seite aufgeräumt:** Kopf mit kurzem Ortsnamen, Datum und Zeitleiste; die
  Fahrplanänderung als eine Zeile (Details aufklappbar, keine doppelte Notiz mehr). Ein offenes
  Ticket steht als Kasten direkt darunter – „nutzbar bis …“, **Damit gefahren …** und
  **Erstattung**. Jeder Zug der Verbindung in einer Zeile, der Live-Verlauf aller Züge unter
  einem Schalter. „Was ist passiert?“ ist zu, solange nichts zu tun ist; Kontrolle / Beleg /
  Notiz stehen am Reisetag groß oben, sonst klein unter der Verbindung.
- **Alles klappbar:** Jeder Abschnitt unter „Meine Reisen“ (nächste Fahrt, Kalender, Fahrten
  im Monat, Erinnerungen, Fahrgastrechte, BahnCard, offene Tickets, Gutscheine, Aktionen,
  Kalender-Abo) lässt sich einklappen; der Zustand bleibt in diesem Browser gespeichert.
- **Was deckt das Ticket ab?** Aus dem Geltungsbereich der Buchung („Bochum+City →
  Freiburg“) markiert die Fahrt-Seite jeden Abschnitt: im Ticket, per **City-Ticket**
  abgedeckt (z. B. die Straßenbahn zum Bahnhof) oder **nicht im Ticket** – dann braucht es
  einen eigenen Fahrschein.
- **Zugbindung aufgehoben, Ticket offen:** Nicht gefahren, weil ≥ 20 min Verspätung
  angekündigt waren (Screenshot hochladen)? Dann bleibt das Ticket als „offen“ stehen – laut
  DB bis zu ein Jahr nutzbar. Später entscheidest du: damit gefahren (wird als Ersatzfahrt
  verknüpft) oder Erstattung (nur ab 60 min). Einen Monat vor Ablauf erinnert die App daran
  (auch im Kalender-Abo).
- **Offene Tickets auf einen Blick:** Unter „Reisen“ listet eine eigene Karte alle noch nicht
  genutzten Tickets aus allen Monaten – mit Wert, Fahrtdatum und „nutzbar bis“, das zuerst
  ablaufende oben.
- **Reserve-Buchung wird von selbst zum offenen Ticket:** Steht an einer Fahrt „Nehme ich
  nicht“ und hat die DB die Zugbindung aufgehoben (Änderungsmail oder DB-Konto), führt die
  App sie ab der geplanten Abfahrt automatisch als „Ticket offen“ – mit Ablaufdatum und
  Erinnerung. Fährst du doch noch am selben Tag damit: in der Fahrt „Damit gefahren …“.
- **Gefahren oder noch offen?** Ist eine Fahrt vorbei, hatte die DB die Zugbindung aufgehoben
  und steht weder „Nehme ich nicht“ noch ein Ergebnis daran, fragt die Karte „Offene Tickets“
  nach („N zu klären“): „Nicht gefahren“ macht daraus ein offenes Ticket, „Gefahren“ hakt sie ab.
- **Mit dem Ticket später gefahren:** Ab 20 min angekündigter Verspätung darfst du laut DB
  auch an einem anderen Tag fahren (bis zu einem Jahr später). Die gebuchte Fahrt wird dann
  mit der tatsächlich gemachten verknüpft; Entschädigung gibt es pro Ticket nur einmal, für
  die Verspätung der Ersatzfahrt. Nach dem Speichern springt die App direkt in die Ersatzfahrt –
  dort trägst du ein, wie sie gelaufen ist.
- **Heute-Leiste:** Hast du heute eine Fahrt, zeigt jede Seite oben, in welchem Zug du
  gerade sitzt und wie es weitergeht.
- **„Kontrolliert“:** speichert Zeit und Standort einer Fahrkartenkontrolle und hält fest,
  zwischen welchen Halten der Zug gerade war und wie viel Verspätung er hatte.
- **Screenshots und Belege** direkt vom Handy zur Fahrt hochladen.
- **Abgebrochen – wo?** Zur Auswahl stehen alle Halte der gebuchten Züge, auch die
  Zwischenhalte (einmal aus dem Fahrplan nachgeschlagen, ältere Fahrten über denselben Zug
  am gleichen Wochentag). Warst du auf einer anderen Strecke unterwegs (z. B. bei
  aufgehobener Zugbindung), suchst du unter „Anderer Bahnhof …“ jeden Bahnhof.
- **Verbindung einfügen:** Kennt eine Fahrt nur ihr Ticket (z. B. Foto mit aufgehobener
  Zugbindung), fügst du in der Fahrt den Text aus DB Navigator „Verbindung teilen“ ein –
  Züge, Busse, Zeiten und Gleise werden übernommen, Notizen und Kontrollen hängen danach
  am Zug zu ihrer Uhrzeit. Bei einer Fahrt mit Zügen heißt es „Verbindung ersetzen …“.
- **Fahrgastrechte auf Knopfdruck:** Die App rechnet nach den Regeln der DB aus, was dir
  zusteht (25 % ab 60 min, 50 % ab 120 min, Erstattung bei Nichtantritt oder Abbruch). Sie
  erzeugt das **offizielle DB-Formular fertig ausgefüllt und unterschrieben** oder reicht den
  Antrag **direkt online über dein DB-Konto** ein. Name, Adresse, IBAN und Zugangsdaten liegen
  verschlüsselt auf dem Server. Hat jemand anderes gebucht (Buchung nicht in deinem Konto),
  zeigt die App die Wege ohne eigenes Konto: Auftragssuche auf bahn.de mit Auftragsnummer und
  deinem Nachnamen, das Formular per Post oder den Antrag im Konto der buchenden Person.
- **Ticket vorzeigen:** Bei jedem offenen Ticket (Knopf mit QR-Symbol), in der Fahrt und am
  Reisetag in der Heute-Leiste öffnet sich eine Vorzeige-Seite: der Aztec-Code aus dem
  Ticket-PDF groß auf Weiß (auch im Dunkelmodus, Bildschirm bleibt an), Strecke, Tarif,
  Auftrag – und bei einem offenen Ticket der Nachweis, dass die DB die Zugbindung aufgehoben
  hat. Ein Tipp auf **BahnCard** zeigt die BahnCard: einmal unter „BahnCard & BahnBonus“
  einen Screenshot des Codes aus DB Navigator hinterlegen – er wird automatisch auf den Code
  zugeschnitten (Statusleiste, Name und Kartennummer fallen weg).
- **Ticket-PDF aus dem DB-Konto:** Fehlt zu einer Fahrt das Ticket-PDF, holt die App es beim
  täglichen Abgleich selbst aus dem DB-Konto (wie „Ticket herunterladen“ auf bahn.de) – für
  kommende Fahrten und offene Tickets; danach zeigt die Vorzeige-Seite den Aztec-Code, auch
  offline. Auf der Vorzeige-Seite geht es auch sofort („Ticket aus dem DB-Konto holen“), dazu
  ein Link direkt zur Buchung auf bahn.de.
- **Offline auf dem Handy (Home-Bildschirm):** Als Web-App auf dem Home-Bildschirm
  gespeichert, legt die App bei Netz die Fahrten der nächsten zwei Monate und alle offenen
  Tickets auf dem Gerät ab – Fahrtseite mit Verbindung und Gleisen, Vorzeige-Seite mit
  Aztec-Code, Ticket-PDF und BahnCard-Code, dazu die Reisen-Übersicht. Ohne Netz (Funkloch,
  Flugmodus) zeigt sie diesen Stand, unten steht „Offline · Stand 14:05“; antwortet der Server
  nicht binnen ein paar Sekunden, ebenso. Ist das Netz zurück: „Aktualisieren“ – oder oben
  herunterziehen, das lädt die Seite in der Home-Bildschirm-App neu. Suchen, Live-Daten und
  Änderungen brauchen weiter Netz. Beim Abmelden wird alles Gespeicherte gelöscht.
  Nach einem Update lädt sich die App beim Zurückholen in den Vordergrund einmal selbst neu
  (statt mit altem Stand schwarz zu bleiben); stürzt sie doch ab, kommt „Neu laden“.
- **Servicecenter anrufen:** Bei jedem Antrag steht die Nummer des Servicecenters
  Fahrgastrechte (030 586020920, antippen zum Anrufen) samt Fallnummer zum Bereithalten.
- **Formular per E-Mail:** Das ausgefüllte, unterschriebene Formular erscheint nach dem Erstellen
  Seite für Seite in der Fahrt zum Prüfen. Darunter schickt „Per E-Mail an die DB senden“ es an
  die Antrags-Adresse der DB (EUAntragFGR@deutschebahn.com) – über das eingerichtete Postfach
  (SMTP mit denselben Zugangsdaten), Antworten an deine E-Mail, du bekommst eine Kopie; der
  Antrag steht danach auf „eingereicht“.
- **Alles verknüpft:** Auf jeder Fahrt steht oben der Stand des Antrags („Antrag offen ·
  11,20 € · Fall-ID“, „44,24 € erstattet“, „abgelehnt“) – ein Tipp springt direkt zum Antrag;
  dasselbe aus den Erinnerungen und der Fahrgastrechte-Liste. Die Reisen-Liste zeigt den
  Antrag an jeder Fahrt, dazu „Fahrplan geändert“ bei jeder Änderungsmail. Hin- und Rückfahrt
  eines Auftrags verlinken einander, die Fahrt nennt den Gutschein, mit dem sie bezahlt wurde,
  und den Restgutschein daraus; in der Gutschein-Liste führen die Auftragsnummern zur Fahrt.
- **Rückfrage und Klärung:** Fragt die DB per Brief nach Angaben („benötigen wir folgende
  Angaben …“), steht der Antrag auf **„DB fragt nach“** – mit dem, was sie braucht, und einer
  Erinnerung. Hast du angerufen, geschrieben oder Einspruch eingelegt, trägst du das am Antrag
  ein („Kontakt eintragen“: Telefon, E-Mail, Formular, Reisezentrum, Brief, mit Notiz): Er steht
  dann auf **„In Klärung“**, der Kontakt bleibt als Notiz an der Fahrt, und nach vier Wochen ohne
  neuen Bescheid erinnert die App ans Nachhaken. Der nächste Bescheid setzt ihn wieder auf
  ausgezahlt oder abgelehnt.
- **Bescheide per Mail:** Eingangsbestätigung, Auszahlung und Ablehnung landen am Antrag –
  auch ein späterer Korrektur-Bescheid („nach erneuter Prüfung … angewiesen“) macht aus
  „abgelehnt“ wieder „ausgezahlt“.

## So benutzt du sie

1. **Einrichten:** Unter **Einstellungen** BahnCard und Klasse wählen, unter **Start & Ziele**
   deine Orte anlegen (umbenennen und löschen geht auch) und ihre Haltestellen direkt aus der
   Haltestellensuche wählen (pro Ort mehrere, z. B. ein Hauptbahnhof als Ausweich-Start) und
   unter **Pünktlichkeit** die Daten laden. Fertig eingerichtete
   Bereiche klappen sich zu, offene Punkte sind markiert.
2. **Flex-Tag suchen:** „Ganzer Tag“ einschalten, Datum und Grenzen (Min. Flex, Max.
   Anschluss, Max. Preis) wählen, warten, das günstigste Ticket mit niedriger
   Anschluss-Quote nehmen (siehe oben).
3. **Oder normal suchen:** Datum und Zeitfenster wählen.
   - **Schnell:** nutzt vor allem den Cache, sofort Ergebnisse
   - **Gründlich:** Standard, sucht kurze ICE-Stücke und Alternativen
   - **Tiefensuche:** systematisch über mehrere Zeitfenster, dauert länger
4. **Buchen:** Mit **„Bei DB prüfen“** das Ticket auf bahn.de öffnen und dort buchen, danach
   in der App als „Gebucht“ markieren (oder die Buchungsmail kommt von selbst).
5. **Am Reisetag:** Die App beobachtet alle Züge schon vorher. Ist die Zugbindung weg, wählst
   du auf der Fahrt-Seite eine Ersatzverbindung; nach der Reise ist der
   Entschädigungsantrag einen Knopfdruck entfernt.

## Installation

Du brauchst **Node.js 20 oder neuer** (empfohlen 24) und **Python 3**.

```bash
git clone https://github.com/TomlDev/sparpreis-explorer.git
cd sparpreis-explorer
npm install
python3 -m venv .venv && .venv/bin/pip install curl_cffi duckdb
cp .env.example .env
npx playwright install --with-deps chromium   # nur für die Anbindung des DB-Kundenkontos
```

In der `.env` mindestens diese zwei Werte setzen, sonst kann sich niemand einloggen:

```bash
APP_PASSWORD=ein-langes-passwort
AUTH_SECRET=...   # erzeugen mit: openssl rand -hex 32
```

Starten:

```bash
npm run build
npm run start             # http://localhost:3005
```

**Oder mit Docker** (bringt Node und Python schon mit, nur die `.env` wie oben anlegen):

```bash
docker compose up -d --build   # http://localhost:3005, Daten im Volume "bahnfinder-data"
```

(Das Docker-Image enthält keinen Browser; die Anbindung des DB-Kundenkontos geht dort nicht.)

Zum Ausprobieren ganz ohne Netzabfragen gibt es Demodaten:
`ROUTING_PROVIDER=mock` und `DB_VENDO_MODE=mock` in der `.env`.

**Auf einem Server:** Die App sollte nur lokal lauschen (`npm run start -- -H 127.0.0.1`) und
über einen Reverse-Proxy mit HTTPS erreichbar sein (z. B. Apache oder nginx). Das Login-Cookie
funktioniert nur über HTTPS oder auf `localhost`. Für den Dauerbetrieb liegt eine
PM2-Konfiguration bei (`pm2 start ecosystem.config.cjs`).

## Einstellungen in der `.env`

| Variable | Bedeutung |
|---|---|
| `APP_PASSWORD` | Passwort für den Login |
| `AUTH_SECRET` | Geheimer Schlüssel für das Login-Cookie (mind. 32 Zeichen) |
| `DB_VENDO_MODE` | Preisquelle: `direct` (echte DB-Preise, Standard), `mock` (Demo), `off` (nur Fahrplan) |
| `ROUTING_PROVIDER` | Fahrplanquelle: `motis` (Transitous, Standard) oder `mock` |
| `RAIL_USER_AGENT` | Kennung für Anfragen, bitte mit eigener Kontaktadresse |

Die App fragt die DB nur sparsam ab: Ergebnisse werden zwischengespeichert, und es gibt ein
Tageslimit. Wer sie selbst betreibt, ist für die Einhaltung der Nutzungsbedingungen der
genutzten Dienste verantwortlich.

## Für Entwickler

```bash
npm run dev                          # Entwicklungsserver
npm test                             # Tests
npm run view -- '<geteilter Link>'   # zeigt eine geteilte Ansicht im Terminal an
```

## Datenquellen und Lizenz

- Fahrpläne: [Transitous](https://transitous.org) (MOTIS)
- Preise: DB-Schnittstellen über [db-vendo-client](https://github.com/public-transport/db-vendo-client)
- Pünktlichkeit und Ist-Zeiten: [piebro/deutsche-bahn-data](https://huggingface.co/datasets/piebro/deutsche-bahn-data)
  (Deutsche Bahn, CC BY 4.0)

Code unter [MIT-Lizenz](LICENSE) © 2026 TomlDev
