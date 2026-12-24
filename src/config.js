/* TERRA · config.js */

/* ============================================================
   TERRA — Mobiler City-Builder · isometrisches Grundgerüst
   ============================================================ */
// ---- Versionsnummer (bei JEDER Änderung erhöhen) ----
// Schema MAJOR.MINOR.PATCH: neue Features -> MINOR, Fehlerbehebungen/Kleinkram -> PATCH.
// Verlauf:
//  0.50.0 Kartengröße im freien Spiel wählbar: Klein (28), Mittel (42), Groß (56), Riesig (70)
//  0.49.0 Hauptmenü (menu.js) mit Kampagne (6 Kapitel), 4 Einzelmissionen, freiem Spiel und Spielständen; Regionen mit eigenem Klima (regions.js): Mittelmeer, Norden, Binnenland; Sieg und Niederlage (scenarios.js); 6 benannte Speicherplätze, Spielstände viel kleiner
//  0.48.0 Neue Musik: römisches Ensemble mit Kithara, Tibia, Hörnern, Rahmentrommel und Männerchor als Audiodateien (music/); eigene Stücke für Tag, Nacht, Feste/große Städte und Überfälle, Pausen dazwischen
//  0.47.1 Tempo: Boden mit Schmuck und Straßen sowie die Schatten liegen als fertige Ebenen bereit und werden nur verschoben; Wandlicht wird in die Gebäude-Sprites gebacken; Nacht-Lichtkarte jedes vierte Bild; Auflösung passt sich der Bildrate an
//  0.47.0 Lebendiges Licht: Hauswände und Dächer hellen auf und dunkeln ab, wie die Sonne (nachts der Mond) steht; Schatten steigen an Wänden und auf Dächern der Nachbarn hoch; auch Gärten, Soldaten, Barbaren und Schafe werfen Schatten
//  0.46.0 Echte Schlagschatten (shadows.js): jedes Gebäude, jede Säule, jeder Baum und die Berge werfen Schatten in ihrer wirklichen Form, tagsüber mit der Sonne wandernd (Winter länger), nachts mit dem Mond; Blumenkästen folgen der Wandschräge; Ladenbögen gemauert mit einzelnen Keilsteinen, Schlussstein, Kämpfern und sichtbarer Mauertiefe
//  0.45.0 Mondschatten: Gebäude, Bäume und Läufer werfen nachts leichte Schatten, die mit dem Mond wandern (Stärke nach Mondphase); Mond zieht über den Himmel, Mondphase wird gespeichert
//  0.44.1 Wolken fliegen deutlich höher über der Stadt (Schatten bleibt am Boden), Regen und Blitze fallen von dort herab; kein nebliges Halbdurchsichtig mehr beim Heranzoomen
//  0.44.0 Neue Musik im antiken Stil (music.js): Lyra, Flöte, Rahmentrommel; ruhige Lyra bei Nacht, Trommeln bei Überfällen, Pausen dazwischen; Fix: seltenes Einfrieren beim Start
//  0.43.1 Fix Ton & Musik auf dem iPhone: Start beim Loslassen statt beim Berühren, gültige Stille-Datei + Audio-Session gegen den Stummschalter, Neustart nach Unterbrechungen; Musik lauter, Umgebung auch beim Standard-Zoom hörbar, Ton/Musik-Wahl wird gemerkt, Ton-Status unten im Menü
//  0.43.0 Schmalere Straßen (60 % der Feldbreite) mit Bordstein, sandigem Rand und Pfaden zu den Gebäuden; Brücken passend schmaler
//  0.42.0 Bauen mit Vorschau (place.js): Gebäude erscheint halb durchsichtig auf der Karte, ziehen oder Feld antippen, grün/gelb/rot mit Grund, Reichweite und versorgte Häuser, Haken baut und springt zum nächsten freien Platz, Rückgängig mit voller Erstattung
//  0.41.0 Tempo auf allen Zoomstufen: Landschaft auch im mittleren Zoom zwischengespeichert, Grashalme/Blüten erst ab Zoom 1,9 und gebündelt, große Städte auch aus der Nähe mit Gebäude-Sprites
//  0.40.0 Tempo: Landschaftsschmuck, Felsen und Gebäude werden zwischengespeichert, Wasser aus der Ferne gebündelt gezeichnet (layers.js) – deutlich mehr Bilder/s beim Herauszoomen
//  0.39.0 Leistungsanzeige oben links: Bilder pro Sekunde und Rechenzeit je Bild (Tippen auf den Titel blendet sie aus/ein)
//  0.38.0 Theater: heller Travertin statt Gelb, Säulengang über den Rängen und Bühnenhaus mit roten Ziegeldächern
//  0.37.0 Aquädukt neu: schmale zweigeschossige Arkade mit offenen Bögen, Quadern, Keilsteinen und Wasserrinne; quer über Straßen baubar (und Straßen darunter hindurch); Reservoir neu: Klärbecken, rundes Wasserschloss, drehendes Schöpfrad
//  0.36.0 Ziergärten und Skulpturen neu (gardens.js): Buchsbaumhecken, Kieswege, Beete, fünf Gartenarten (Brunnen, Zypressen, Weinlaube, Rosen mit Herme, Ölbaum), Rundtempel; modellierte Marmor- und Bronzefiguren, Marmorplatz, Inschriften; als Sprites zwischengespeichert
//  0.35.0 Befestigung nach römischem Vorbild: schmale Mauern, die sich verbinden; schlanke Türme sitzen in der Mauer und lassen sich darauf setzen; Stadttore mit zwei Flankentürmen und echter Durchfahrt, baubar auf Straßen und Mauern; Träger und Dienstläufer gehen jetzt durch Tore
//  0.34.0 Neue Oberfläche (ui.js): Leiste mit 5 Knöpfen, Baumenü mit echten Gebäudebildern und allen 12 Kategorien auf einen Blick, Streifen für das aktive Werkzeug mit „Fertig“, beschriftetes Menüfenster, kompaktes Info-Fenster mit Noch eins/Abreißen, Ziel- und Warnanzeige auf der Karte; Schriften liegen im Spiel (offline)
//  0.33.0 Tempel drehbar: Eingang nach rechts oder links unten (🔄 im Info-Fenster), neue Tempel richten sich zur Straße aus; eigenes Info-Fenster für Tempel; Festschmuck hängt an der Eingangsseite
//  0.32.1 Tempel: Feuerschalen stehen links und rechts vom Eingang statt an der Längsseite; Bauten davor verdecken sie richtig
//  0.32.0 Triumphbogen neu: 3 Felder breit, Straße führt durch die Mitte (Läufer & Karren fahren hindurch), reich gegliedert mit Säulen, Reliefs, Dakerstatuen, Weiheinschrift und goldener Quadriga (arch.js)
//  0.31.1 Ehrensäule: lateinische Weiheinschriften auf beiden Sockelseiten, Schriftfelder liegen perspektivisch richtig auf der Wand
//  0.31.0 Tempel wieder als klassische Giebeltempel mit gemeinsamer Bauform; Unterschiede nur in Nuancen (dorische/ionische/korinthische Säulen, Anzahl, Größe, Podium oder Stufen, Fries, Giebelschmuck, Statue/Altar/Becken davor)
//  0.30.0 Tempel: jede Gottheit mit eigener Bauform – Jupiter (Kapitol mit Freitreppe & Quadriga), Juno (Gewölbe mit Apsis im Pfauengarten), Minerva (Ringhalle mit Kolossalstatue), Mars (Türme, Zinnen, Feldzeichen), Neptun (offenes Wasserheiligtum)
//  0.29.0 Architektur: jeder Bautyp mit eigener Silhouette (Therme mit Gewölbe+Kuppel, Rotunde, Säulenplatz, Wachturm, Tretradkran, Rundmühle …) statt Pyramidendach; Wohnhäuser mit wechselnden Dachformen (Sattel-, Pult-, Flachdach, Altane, Atrium, Dachgarten), Farben und Höhen, Firste folgen der Häuserzeile; Fix: Kornspeicher zeigt wieder Status-Symbole
//  0.28.0 Geröll (Steinfelder) ist bebaubar: Gebäude, Straßen, Mauern & Aquädukte räumen es weg; Marmor/Eisenerz bleiben Rohstoff-Vorkommen
//  0.27.1 Fix: Olivenhaine, Weinberge, Weiden, Obsthaine, Gemüsegärten und Lehmgruben können nicht mehr brennen oder einstürzen (alte Warnungen werden gelöscht)
//  0.27.0 Wasserleitung: Reservoir (am Wasser), Aquäduktbögen (per Ziehen, mit fließendem Kanal), Brunnenhaus versorgt Häuser in 5 Feldern dauerhaft mit Wasser
//  0.26.0 Atmosphäre: Klangkulisse (Hämmern aus Werkstätten, Marktgewirr, Arena-Jubel, Vogelgezwitscher, Grillen nachts, Knistern bei Bränden – je nach Nähe und Tageszeit), Sternenhimmel und Mond mit Phasen (Vollmond hellt die Nacht auf)
//  0.25.0 Technik: 3 Speicherplätze + Autosave (alle 3 Min.) mit Übersicht (Jahr/Einwohner/Geld/Datum), Leistungsmodus ⚡ Auto / 💎 Hoch / 🔋 Sparsam (30 fps, weniger Effekte; Auto schaltet bei Überlast selbst), Offline-Spiel (alle Dateien vorab gecacht, 3,5 s Netz-Zeitlimit)
//  0.24.0 Berater & Politik: 📜-Fenster mit Lagebericht (Brände, Seuchen, Wasser, Arbeiter, Götter, Barbaren …, „Zeigen“ springt hin), Steuersatz (4 Stufen) und Löhne (3 Stufen) mit Wirkung auf Einnahmen, Kosten und Zuzug; Menü bricht in Spalten um
//  0.23.0 Barbarenüberfälle: ab 600 Einw. alle 2–4 Jahre (Vorwarnung, Kriegshorn), Marsch über freies Land, Belagerung/Durchbruch von Mauern, Plündern + Brandstiftung, Abwehr durch Türme (Pfeile) und Kohorten (rücken selbst aus), Beute bei Sieg; Mars-Segen schützt, Mars-Zorn lockt sie an
//  0.22.0 Handel: Handelskontor (Güter-Menü), ⚖️-Fenster mit Ausfuhr/Einfuhr je Ware (13 Waren), Einfuhr füllt Märkte, Jahresbilanz
//  0.21.0 Götterlaune & Feste: Gunst je Gott (Tempel je 600 Einw.), Segen und Zorn passend zum Gott, Feste in 3 Größen mit Festschmuck und Feiernden, 🙏-Fenster
//  0.20.0 Seuchen & Verfall: Seuchenausbruch statt Einzeltod (Miasma, Warntuch, Kranke), Ausbreitung auf ungeschützte Nachbarhäuser, Arzt heilt schneller; Verfall sichtbar (Risse, bröckelnde Ecke, Staub) vor dem Einsturz zur Ruine
//  0.19.0 Aufgaben & Ränge: 20 Ziele in einer Kette mit Denar-Belohnungen, 7 Ränge (Siedlungsvorsteher … Imperator), 🎯-Fenster, Aufgaben auch im Statistikfenster; alte Spielstände werden still abgeglichen
//  0.18.0 Brände: Feuer brennt sichtbar (Flammen, Ruß, Funken, Rauchsäule, nachts helles Feuerlicht), springt auf Nachbarn über, Feuerwache schickt Löschtrupps, Feuerwehrleute löschen im Vorbeigehen; abgebrannte/eingestürzte Gebäude werden zu Ruinen (schwelen, mindern Attraktivität, abreißbar)
//  0.17.1 Licht: Gebäude und Bäume am Feuer verdecken mit ihrer echten Silhouette (Maske) statt mit Kastenformen; Streiflicht nur innerhalb der Silhouette; Lichtkarte in voller Auflösung
//  0.17.0 Nahzoom bis 3,6×: Bäume/Straßen in scharfer Auflösungsstufe, Bodendetails (Grashalme, Blüten, Kiesel, Herbstlaub, Ähren), Gesichter bei Bewohnern
//  0.16.2 Tempel: Akrotere als Marmorstatuen (Gottheit auf der Giebelspitze, Victorien an den Ecken) statt Kugeln; Marmor-Inschrifttafeln statt farbiger Scheiben auf dem Gebälk
//  0.16.1 Tagesablauf: Arbeiter/Höfe 6–19:30 Uhr, Spiele im Amphitheater/Kolosseum 9:30–17 Uhr (Segel nur dann gespannt), Theater 13–20:30 Uhr, Marktstände nachts abgedeckt, Hühner im Stall
//  0.16.0 Neues Lichtsystem: tiefensortierte Lichtkarte (Gebäude & Bäume verdecken Licht, Licht bringt echte Farben hervor, Streiflicht auf Wänden), Feuerschalen als echte Objekte (tagsüber kalt), Öllampen an den Hausfronten
//  0.15.3 Fix Licht-Verdeckung: passende Umrisse je Bauart (Säule/Statue schlank, Bogen schmal, Gebäude leicht eingerückt) statt voller Feldblöcke
//  0.15.2 Feuerschalen mit Verdeckung: Bauten davor schneiden den Schein ab, zugewandte Wände bekommen Streiflicht
//  0.15.1 Nachtlicht: einheitliche sanfte Öllampen an/in Gebäuden, Tempel mit 2 hellen Feuerschalen, keine Laternen mehr bei Bewohnern
//  0.15.0 Spielinhalt: Spielstand-Export/-Import als Datei (📤/📥), Kornspeicher (halber Nahrungsverbrauch, mildert Dürre), Monumente (Triumphbogen, Ehrensäule), Wetterlagen Dürre/Regenzeit mit Ernte-Folgen, Blitzeinschläge
//  0.14.0 Stadtleben: Vogelschwärme in V-Formation mit Schatten, Möwen am Wasser, Lastkähne mit Segel, Ochsenkarren für schwere Lasten, Wäsche + Herdrauch an Wohnhäusern
//  0.13.0 Wasser: wandernde Wellenkämme (windabhängig), Sonnen-/Mondglitzern, pulsierender Uferschaum
//  0.12.0 Tageszeit (Morgenrot, Abendrot, Nacht mit Fenstern/Fackeln/Laternen, Uhrzeit, 🌗-Schalter), Jahreszeiten-Licht, Morgennebel
//  0.11.0 Wetterpaket: Wind (Bäume/Schilf/Felder/Rauch/Wolken), Schatten dunkeln echt ab, Nässe + Pfützen, Regenspritzer, Gewitter mit Blitz/Donner/Einschlag, Schnee
//  0.10.0 Wolken: Quellwolken aus vielen Ballen mit Licht-/Schattenseite, weichen Rändern, eigener Form; Regenwolken dunkel mit Überblendung; formgleicher Schatten; feinerer Regen
//  0.9.10 Fix Amphitheater: Außenwand reicht links bis unter die Krone (Silhouette über x-Extreme statt Kreis-Annahme)
//  0.9.9  Theater: Zuschauerrund mit Stirnmauern (getreppt, mit Durchgang) geschlossen, Bühnenhaus mit Rundbogentoren & Halbsäulen
//  0.9.8  Sonnensegel nur noch am Kolosseum (Theater/Amphitheater ohne); Theater behält tiefe Bögen
//  0.9.7  Theater: tiefe Bögen + Sonnensegel; Amphitheater: Sonnensegel
//  0.9.6  Fix: Mehrfeld-Bauwerke (Kolosseum & Co.) verdecken keine Bäume/Häuser/Läufer mehr, die davor stehen
//  0.9.5  Kolosseum: Bögen mit Tiefe (Laibung, Umgang, innere Bogenreihe), Halteseile vom Mast zum Seilring
//  0.9.4  Spielstätten: Publikum mit Jubel, Gladiatoren, Löwe, Schauspieler mit Masken, Vorplatz mit Besuchern & Stand
//  0.9.3  Lagerhaus mit Ziegel-Pultdächern & Lagerarbeiter; Kaserne mit Zelten, Übungspfahl, Waffenständer, Exerzieren; Mauer/Turm/Tor mit Quadern, Wachposten, Torflügeln
//  0.9.2  Öffentliche Bauten & Tempel mit Innenbau (Cella) und Leben: Toga-Bürger, Dampf, Kräuter, Kinder, Schriftrollen, Opferaltar
//  0.9.1  Betriebe mit Hof-Leben: Arbeiter, Warenstapel, Rauch, Funken, Stoffleinen, Hühner; Dachkram entfernt
//  0.9.0  Alle Gebäude: Hohlziegel-Dächer, Quadermauerwerk, Traufschatten, Strohstruktur; Tempeldächer; Feuerwache, Gruben (Stein/Marmor/Eisen/Lehm) neu
//  0.8.1  Straßen als Pflaster-Sprites (Bordsteine nur außen, Fahrspuren, Gras in Fugen), detaillierte Bewohner
//  0.8.0  Bäume als detaillierte Sprites (3 Varianten je Art), Häuser mit Ziegel-/Strohdach, Läden, Balkonen, Sonnensegeln
//  0.7.0  Ufer weich (Flachwasser, Schaum, nasser Sand), Hügel als schattierte Kuppen, Berge neu modelliert
//  0.6.0  Boden-Textur: weiche Gelände-Übergänge, Flecken, Korn, kein Raster
//  0.5.4  Icon: Würfel mittig zentriert
//  0.5.3  App-Name TERRANOVA + Würfel-Icon vom alten Prototyp
//  0.5.2  Versionsnummer im Spiel sichtbar
//  0.5.1  Fix: verzerrtes Bild / Antippen traf falsches Feld
//  0.5.0  Vielfalt Stufe 2: Obsthain, Gemüsegarten, Viehhof, Marktstände
//  0.4.1  Fehlerbehebungen (Versorgungspunkte, Stufen-Flackern, Sperre, Siedler, Startgeld …)
//  0.4.0  Vielfalt Stufe 1 (Sorten-Inventare, Round-Robin-Markt)
const GAME_VERSION='0.50.0';
let GRID=42;            // Felder je Kartenseite; im freien Spiel wählbar, Missionen nutzen 42
const MAP_SIZES=[[28,'Klein'],[42,'Mittel'],[56,'Groß'],[70,'Riesig']];   // Vielfache von 7 (Landschaftsblöcke in layers.js)
function setMapSize(n){ n=MAP_SIZES.some(m=>m[0]===n)?n:42; if(n===GRID) return; GRID=n;
  _shT.clear(); _shDirty=true; _tiles.clear(); _chunks.clear(); DecoLayer.sig=0; _lastSig=null; }   // Zwischenspeicher hängen an der Feldnummer
const TW=64, TH=32;       // isometrische Diamant-Maße (Welt-px)
const TICK=420;

const BUILD={
  hand:    {label:'Hand',     glyph:'✥',  cost:0,  util:true},
  road:    {label:'Straße',   glyph:'⌗',  cost:4,  up:0},
  bridge:  {label:'Brücke',   glyph:'🌉', cost:14, up:0},   // Straße auf Wasser — Läufer queren wie auf einer Straße
  house:   {label:'Haus',     glyph:'🛖', cost:12, up:0},
  well:    {label:'Brunnen',  glyph:'💧', cost:30, service:'water', every:13, up:1, jobs:1},
  market:  {label:'Markt',    glyph:'🧺', cost:55, service:'market', every:15, up:2, jobs:2},
  forum:   {label:'Forum',    glyph:'🏛️', cost:80, service:'tax',   every:18, up:3, jobs:2},
  firehouse:{label:'Feuerwache',glyph:'🧯', cost:45, service:'fire', every:16, up:2, jobs:2},
  engineer: {label:'Bauingenieur',glyph:'🛠', cost:50, service:'eng', every:18, up:2, jobs:2},
  claypit: {label:'Lehmgrube',glyph:'🕳️', cost:35, every:14, up:2, jobs:2},
  pottery: {label:'Töpferei', glyph:'🏺', cost:60, every:11, up:2, jobs:2},
  workshop: {label:'Schreinerei', glyph:'🪑', cost:65, every:11, up:2, jobs:2},   // Holz → Möbel (Luxusgut)
  grainfield:{label:'Getreidefeld',glyph:'🌾', cost:30, every:14, up:1, jobs:1},
  farm:    {label:'Bauernhof', glyph:'🐂', cost:45, every:12, up:1, jobs:2},
  mill:    {label:'Mühle',    glyph:'⚙',  cost:55, every:11, up:2, jobs:2},
  bakery:  {label:'Bäckerei', glyph:'🍞', cost:60, every:11, up:2, jobs:2},
  fisher:  {label:'Fischer',  glyph:'🎣', cost:50, every:12, up:2, jobs:2},
  // ---- Vielfalt Stufe 2: weitere Nahrungssorten, liefern direkt zum Markt ----
  orchard:  {label:'Obsthain',     glyph:'🍎', cost:40, every:13, up:1, jobs:1},   // Obst (ruht im Winter)
  vegfarm:  {label:'Gemüsegarten', glyph:'🥬', cost:35, every:13, up:1, jobs:1},   // Gemüse
  livestock:{label:'Viehhof',      glyph:'🐖', cost:55, every:14, up:2, jobs:2},   // Fleisch (ganzjährig)
  // ---- Öl-Kette: Olivenhain -> Ölpresse -> Markt ----
  olivegrove:{label:'Olivenhain', glyph:'🫒', cost:40, every:13, up:1, jobs:1},
  oilpress:  {label:'Ölpresse',   glyph:'🫙', cost:60, every:12, up:2, jobs:2},
  // ---- Wein-Kette: Weinberg -> Kelterei -> Markt ----
  vineyard:  {label:'Weinberg',   glyph:'🍇', cost:45, every:13, up:1, jobs:1},
  winery:    {label:'Kelterei',   glyph:'🍷', cost:65, every:12, up:2, jobs:2},
  // ---- Stoff-Kette: Schafweide -> Weberei -> Markt ----
  pasture:   {label:'Schafweide', glyph:'🐑', cost:40, every:13, up:1, jobs:1},
  weavery:   {label:'Weberei',    glyph:'🧵', cost:60, every:12, up:2, jobs:2},
  // ---- Waffen-Kette: Eisenmine -> Schmiede -> Markt ----
  ironmine:  {label:'Eisenmine',  glyph:'⛏️', cost:55, every:13, up:2, jobs:2},   // bricht Eisenerz am Fels
  smithy:    {label:'Schmiede',   glyph:'⚔️', cost:75, every:12, up:2, jobs:2},
  // ---- Rohstoff-Abbau & Lager ----
  woodcutter:  {label:'Holzfäller',  glyph:'🪓', cost:35, every:12, up:1, jobs:1},   // schlägt Holz am Wald
  quarry:      {label:'Steinbruch',  glyph:'⛏️', cost:50, every:13, up:2, jobs:2},   // bricht Stein am Fels
  marblequarry:{label:'Marmorbruch', glyph:'🪨', cost:70, every:14, up:2, jobs:2},   // bricht Marmor
  warehouse:   {label:'Lagerhaus',   glyph:'📦', cost:90, up:2, size:2},             // 2×2 Lager (Holz/Stein/Marmor)
  ruin:        {label:'Ruine', glyph:'🏚', cost:0, up:0, hidden:true},                // Brand- oder Einsturzruine (abreißen, um neu zu bauen)
  reservoir:   {label:'Reservoir', glyph:'🛢', cost:150, up:2},                       // Wasserspeicher am Fluss/See (Start der Leitung)
  aqueduct:    {label:'Aquädukt', glyph:'🧱', cost:8, up:1},                          // Bogenleitung (wie Straßen ziehen)
  fountain:    {label:'Brunnenhaus', glyph:'⛲', cost:60, up:1},                       // angeschlossen: Wasser für alle Häuser in 5 Feldern
  tradepost:   {label:'Handelskontor', glyph:'⚖️', cost:180, up:2, jobs:2},           // Handel mit dem Reich (Ausfuhr/Einfuhr im ⚖️-Fenster)
  horreum:     {label:'Kornspeicher', glyph:'🛖', cost:140, up:2},                    // Vorrat: Häuser im Umkreis verbrauchen Nahrung halb so schnell, mildert Dürre
  roadblock:{label:'Sperre',  glyph:'🚧', cost:0,  util:true},   // Straßensperre: Läufer meiden diese Kachel (Steuerung)
  raze:    {label:'Abriss',   glyph:'⛏', cost:0,  util:true},
};
const ORDER=['road','bridge','roadblock','house','well','market','forum','firehouse','engineer','claypit','pottery','workshop','grainfield','farm','mill','bakery','fisher','orchard','vegfarm','livestock','olivegrove','oilpress','vineyard','winery','pasture','weavery','ironmine','smithy','woodcutter','quarry','marblequarry','warehouse','horreum','tradepost','reservoir','aqueduct','fountain','raze'];

const HOUSE=[{pop:1,tax:0},{pop:4,tax:2},{pop:9,tax:5},{pop:16,tax:9},{pop:25,tax:14}];  // lvl3 = Villa (verlangt Keramik) · lvl4 = Palast (verlangt zusätzlich hohe Attraktivität)
const SERVICE_LIFE=55;
const GOODS_BONUS=4;        // Extra-Steuer je versorgter Gütersorte (Keramik/Öl/Wein/Stoff/Möbel)
const FURN_BONUS=4;         // (Alt) Möbel zählen jetzt als Gütersorte; Konstante bleibt für Kompatibilität
const FOOD_BONUS=3;         // Extra-Steuer je versorgter Nahrungssorte über die erste hinaus
// ---- Verbrauchs-/Vielfaltsmodell (Emperor-Stil) ----
// Häuser führen getrennte Inventare je Sorte; die ANZAHL versorgter Sorten treibt den Aufstieg.
const FOOD_KINDS =['bread','fish','fruit','veg','meat'];  // Nahrungssorten (Brot, Fisch, Obst, Gemüse, Fleisch)
const GOODS_KINDS=['cer','oil','wine','cloth','furn'];    // Gütersorten (Waffen zählen NICHT — rein militärisch)
// Aufstiegs-Schwellen: [benötigte Nahrungsvielfalt, benötigte Gütervielfalt] je Stufe (0..4)
const TIER_FOOD =[0,0,1,2,2];   // Stufe 2 will 1 Sorte, Stufe 3+4 wollen 2 verschiedene
const TIER_GOODS=[0,0,0,1,2];   // Stufe 3 will 1 Gütersorte, Stufe 4 (Palast) will 2
const HEALTH_BONUS=3;       // Extra-Steuer für gesund versorgte Häuser (Therme + Arzt) — verknüpft Gesundheit mit dem Geldkreislauf
const ENTERTAIN_BONUS=4;    // Extra-Steuer für unterhaltene Häuser (Theater/Arena/Kolosseum) — Kultur zahlt sich aus
const EDU_BONUS=4;          // Extra-Steuer für gebildete Häuser (Schule + Bibliothek); Akademie verdoppelt diesen Bonus
const WAGE=1;               // Lohn je beschäftigtem Arbeiter und Monat (laufender Abfluss neben dem Gebäude-Unterhalt)
// ---- Spiel-Regeln ----
const GOAL_POP=60;          // Ziel: so viele Einwohner
const START_MONEY=3000;     // Startkapital (erster Start UND 'Neue Karte')
const LOSE_MONEY=-60;       // darunter = Bankrott
const MONTH=24;             // Ticks pro Unterhalts-Abrechnung
const IMMIG_EVERY=5;        // Tick-Intervall für Zuwanderer-Schub (kleiner = häufiger)
const IMMIG_BATCH_MAX=6;    // max. Siedler, die pro Schub gleichzeitig anreisen (Wuselfaktor)
const IMMIG_PER_SETTLER=4;  // je so viel freier Wohnraum ein zusätzlicher Siedler im Schub
const SEASON_TICKS=90;      // Ticks pro Jahreszeit (~1 Min bei Tempo 1)
const YEAR_TICKS=SEASON_TICKS*4;   // 360 Ticks = 1 Jahr (Frühling→Sommer→Herbst→Winter)
const SEASON_LEN=SEASON_TICKS;     // Wachstums-/Erntezyklus = Jahreszeit (synchron zum Kalender)
const HARVEST_TICK=70;      // Zeitpunkt im Zyklus, an dem geerntet wird (Speicher füllt sich)
const SEASONS=['Frühling','Sommer','Herbst','Winter'];
const HORREUM_RANGE=6;          // Reichweite des Kornspeichers (Felder)
// Wetterlage einer Jahreszeit: Dürre (kaum Regen, magere Ernte) oder Regenzeit (reiche Ernte)
function weatherHarvest(){ const r=(typeof ENV!=='undefined')?ENV.regime:null; return r==='drought'?((typeof anyHorreum!=='undefined'&&anyHorreum)?0.8:0.6):r==='wet'?1.2:1; }
const SEASON_GLYPH=['🌱','☀️','🍂','❄️'];
// Effekt-Multiplikatoren je Jahreszeit-Index (0=Frühling … 3=Winter)
const SEASON_HARVEST=[1.0, 1.3, 1.0, 0.5];   // Ernte-Ertrag (Winter halbiert, Sommer üppig)
const SEASON_WOOD   =[1.0, 0.7, 0.5, 0.0];   // Chance auf Holz-Nachwuchs (Winter: Ruhe)
// Erzeugung der Stufe-2-Nahrungsbetriebe: Sorte + Ticks je Einheit (vor Jahreszeit-Faktor)
const FOOD_FARM={ orchard:{kind:'fruit',every:11}, vegfarm:{kind:'veg',every:10}, livestock:{kind:'meat',every:12} };
const SEASON_FRUIT  =[0.8, 1.3, 1.4, 0.0];   // Obsthain: Herbst ist Erntezeit, Winter Ruhe
const SEASON_IMMIG  =[1.3, 1.2, 1.0, 0.5];   // Zuwanderungs-Schub (Winter: wenig Zuzug)
// --- reine Kalender-Helfer (self-contained, unabhängig von der Skript-Ladereihenfolge) ---
function seasonIndex(t){ return Math.floor((((t%YEAR_TICKS)+YEAR_TICKS)%YEAR_TICKS)/SEASON_TICKS); }
function seasonName(t){ return SEASONS[seasonIndex(t)]; }
function seasonPhase(t){ return (((t%YEAR_TICKS)+YEAR_TICKS)%YEAR_TICKS)/SEASON_TICKS; }  // 0..4 kontinuierlich
function seasonMix(a,b,t){ t=t<0?0:t>1?1:t;
  const pa=parseInt(a.slice(1),16), pb=parseInt(b.slice(1),16);
  const ar=(pa>>16)&255, ag=(pa>>8)&255, ab=pa&255, br=(pb>>16)&255, bg=(pb>>8)&255, bb=pb&255;
  const r=Math.round(ar+(br-ar)*t), g=Math.round(ag+(bg-ag)*t), c=Math.round(ab+(bb-ab)*t);
  return '#'+((1<<24)|(r<<16)|(g<<8)|c).toString(16).slice(1); }
// Ring-Tabellen-Lookup mit sanftem Überblenden erst in den letzten 30% einer Jahreszeit
function seasonLerpCol(arr,t){ const ph=seasonPhase(t), i=Math.floor(ph)%4, j=(i+1)%4;
  let f=ph-Math.floor(ph); f=f<0.7?0:(f-0.7)/0.3; return seasonMix(arr[i],arr[j],f); }
// ---- Gefahren (Brand / Einsturz) ----
const RISK_GRACE=80;        // Ticks ohne Abdeckung, bis die Warnung erscheint
const RISK_FUSE=120;        // weitere Ticks Schonfrist, bevor wirklich etwas passiert (Zeit für Feuerwache)
const BURN_TICKS=28;        // so lange brennt ein Gebäude, bis es zur Ruine wird
const FIRE_SPREAD=0.07;     // Chance/Tick, dass ein Brand auf ein Nachbargebäude überspringt
const FIREHOUSE_REACH=6;    // Löschtrupps der Feuerwache rücken bis hierhin aus
const FIRE_CHANCE=0.0018;   // Wahrscheinlichkeit/Tick für Brand (nach Warnung + Schonfrist)
const COLLAPSE_CHANCE=0.0012;// Wahrscheinlichkeit/Tick für Einsturz (nach Warnung + Schonfrist)
const PLAGUE_TICKS=70;       // so lange wütet eine Seuche in einem Haus (Arzt verkürzt stark)
const PLAGUE_SPREAD=0.035;   // Chance/Tick, dass sie auf ein ungeschütztes Nachbarhaus (≤2 Felder) übergreift
const PLAGUE_CHANCE=0.0014; // Wahrscheinlichkeit/Tick für einen Seuchen-Toten in einem ungesunden Haus (nach Warnung + Schonfrist)
// ---- Arbeitskräfte (global, ohne Straße): Gebäude -> [benötigte Arbeiter, Priorität (klein=zuerst)] ----
const LABOR={ tradepost:[2,3], well:[1,0], market:[2,1], grainfield:[1,1], farm:[2,1], mill:[2,1], bakery:[2,1], fisher:[2,1], orchard:[1,1], vegfarm:[1,1], livestock:[2,1], forum:[2,2], firehouse:[1,2], engineer:[1,2], pottery:[2,3], claypit:[1,3], woodcutter:[1,3], quarry:[2,3], marblequarry:[2,3], workshop:[2,3],
  olivegrove:[1,4], oilpress:[2,4], vineyard:[1,4], winery:[2,4], pasture:[1,4], weavery:[2,4], ironmine:[2,4], smithy:[2,4] };

// 3D-Farben (Dachfläche / linke / rechte Wand) + Höhe
const H3D=[
  {top:'#b58f5e',left:'#7e5f39',right:'#9a7548',h:13,glyph:'🛖'},
  {top:'#cda46c',left:'#9a7647',right:'#b58d57',h:19,glyph:'🏠'},
  {top:'#e7dcc2',left:'#b7a682',right:'#d3c3a0',h:27,glyph:'🏡'},
  {top:'#f0e8d2',left:'#cab593',right:'#e0d0ac',h:35,glyph:'🏛️'},
  {top:'#f5efe0',left:'#d8c8a4',right:'#ece0c2',h:44,glyph:'🏰'},
];
const B3D={
  well:  {top:'#4f93b0',left:'#2f6580',right:'#3f7c98',h:18,glyph:'💧', wcol:'#3a7d9c'},
  market:{top:'#c46a40',left:'#8f4526',right:'#ad5733',h:20,glyph:'🧺', wcol:'#b1542d'},
  forum: {top:'#d8b84a',left:'#a98a2c',right:'#c2a23b',h:30,glyph:'🏛️', wcol:'#c9a227'},
  firehouse:{wcol:'#c0533a'},   // Feuerwehr-Läufer (rot)
  engineer:{wcol:'#5b7da8'},    // Bauingenieur-Läufer (blau)
  claypit:{wcol:'#a9713f'},   // Lehm-Träger
  pottery:{wcol:'#3f9c8a'},   // Keramik-Träger
  workshop:{wcol:'#a06a3a'},  // Möbel-Träger (Holzbraun)
  grainfield:{wcol:'#d9b44a'},// Getreide-Träger
  farm:{wcol:'#d9b44a'},      // Hof: Getreide-Träger
  mill:{wcol:'#e8dcc0'},      // Mehl-Träger
  bakery:{wcol:'#caa46e'},    // Brot-Träger
  fisher:{wcol:'#9ec6d8'},    // Fisch-Träger (zum Markt)
  orchard:{wcol:'#c85a5a'},   // Obst-Träger
  vegfarm:{wcol:'#5a9a3a'},   // Gemüse-Träger
  livestock:{wcol:'#a23b34'}, // Fleisch-Träger
  olivegrove:{wcol:'#6f8f3f'},// Oliven-Träger
  oilpress:{wcol:'#a8842a'},  // Öl-Träger
  vineyard:{wcol:'#6a3f6f'},  // Trauben-Träger
  winery:{wcol:'#7a2f3a'},    // Wein-Träger
  pasture:{wcol:'#d8d0c0'},   // Woll-Träger
  weavery:{wcol:'#7a5aa0'},   // Stoff-Träger
  ironmine:{wcol:'#8a5a3f'},  // Erz-Träger
  smithy:{wcol:'#6a6a70'},    // Waffen-Träger
};

// ---- Natürliche Ressourcen-Vorkommen (Rohstoffe auf der Karte) ----
const WOOD_MAX    = 120;  // Holz je Waldfeld · NACHWACHSEND → Bauholz (Monumente/Mauern), Möbel, Schiffbau
const STONE_STOCK = 999;  // Stein je Felsfeld · quasi unerschöpflich → Monumente & Stadtmauern
const MARBLE_STOCK= 999;  // Marmor je Marmorfeld → Villen/Paläste-Verzierung, Skulpturen (Parks)
const IRON_STOCK  = 999;  // Eisenerz je Aufschluss · quasi unerschöpflich → Schmiede (Waffen)
// ---- Abbau & Lager ----
const HARVEST_EVERY = 8;  // Ticks je geförderte Einheit (Holzfäller/Steinbruch/Marmorbruch)
const WOOD_REGROW   = 40; // alle N Ticks wächst in jedem Waldfeld 1 Holz nach
const WH_CAP        = 24; // Lagerhaus: Fassungsvermögen je Rohstoff-Bucht

// ---- Terrain ----
const STEP=13;   // Welt-px Höhe pro Geländestufe
// top: zwei Farbtöne (Schachbrett) · side: Felskanten bei Erhebung · elev: Höhenstufe
const TERR={
  grass:   {top:['#8aa653','#82a04a'], elev:0, build:true},
  meadow:  {top:['#a6bf66','#9cb85c'], elev:0, build:true},
  field:   {top:['#cdb85c','#c5b052'], elev:0, build:true, furrow:true},
  forest:  {top:['#6f9047','#688843'], elev:0, build:true, trees:true},
  water:   {top:['#3f7d9c','#3b7796'], elev:0, build:false, water:true},
  hill:    {top:['#94ad58','#8ba751'], side:['#7c5d38','#8c6c43'], elev:0, hill:true, build:true},   // Relief kommt schattiert aus der Boden-Textur
  mountain:{top:['#9b9387','#928a7e'], side:['#5f594f','#6f685c'], elev:2, build:false, peak:true},
  // Felsige Rohstoff-Aufschlüsse: flacher Boden, Brocken kommen tiefensortiert im Objekt-Pass (rocks-Flag)
  rock:    {top:['#9a948a','#918b81'], elev:0, build:true, clear:true, rocks:'stone'},   // Stein/Geröll: bebaubar – beim Bauen wird das Geröll weggeräumt
  marble:  {top:['#d8d3c8','#cfcabf'], elev:0, build:false, rocks:'marble'},  // Marmor
  ironrock:{top:['#8a6a52','#82624b'], elev:0, build:false, rocks:'iron'},    // Eisenerz (rostig-braun)
};
// Bebautes Geröll wird zu Wiese (Brocken weg, Bodentextur passt sich an)
function clearRubble(){ for(const r of grid) for(const t of r) if(t.type!=='empty' && TERR[t.terr] && TERR[t.terr].clear) t.terr='grass'; }
function buildableTerr(t){const d=TERR[t.terr]; return d?d.build:true;}

// ============================================================
//  TEMPEL der römischen Hauptgötter
//  Unterscheiden sich v.a. durch die DACHFARBE (roof) je Gott.
//  accent = Akzent-/Läuferfarbe (Akrotere, Medaillon, Priester).
//  Neue Götter: einfach hier eine Zeile ergänzen — Menü/Sim ziehen
//  sich alles automatisch aus dieser Tabelle.
// ============================================================
const GODS = {
  temple_jupiter: { god:'Jupiter', roof:'#d2a32f', accent:'#f4e6b0', glyph:'⚡'  }, // Gold (König der Götter)
  temple_juno:    { god:'Juno',    roof:'#2f8f86', accent:'#bfe9e0', glyph:'🦚' }, // Pfauen-Türkis
  temple_minerva: { god:'Minerva', roof:'#6f7a43', accent:'#dde0b4', glyph:'🦉' }, // Oliv (Weisheit)
  temple_mars:    { god:'Mars',    roof:'#9c3424', accent:'#e7b3a0', glyph:'⚔️'  }, // Blutrot (Krieg)
  temple_venus:   { god:'Venus',   roof:'#c25f87', accent:'#f4cfdd', glyph:'🌹' }, // Rosé (Liebe)
  temple_neptune: { god:'Neptun', roof:'#2c6b9c', accent:'#bcdcef', glyph:'🔱' }, // Meerblau
};
Object.keys(GODS).forEach(k=>{
  const g=GODS[k];
  BUILD[k] = { label:g.god+'tempel', glyph:g.glyph, cost:120, service:'religion', every:17, up:4, jobs:2 };
  LABOR[k] = [2,2];               // 2 Priester, Priorität wie Forum
  B3D[k]   = { wcol:g.accent };   // Priester-Läuferfarbe (Pflicht: sonst crasht der Spawner)
});
// Tempel im Baumenü vor 'Abriss' einsortieren
ORDER.splice(ORDER.indexOf('raze'), 0, ...Object.keys(GODS));

// ============================================================
//  GESUNDHEIT & HYGIENE
//  Wandernde Dienst-Läufer (wie Brunnen/Priester) versorgen Häuser
//  mit ihrem jeweiligen "need". Ein Haus gilt als gesund, sobald es
//  Therme (Bad) UND Arzt erreicht — das schützt vor Seuchen und gibt
//  einen Steuerbonus. Der Barbier ist ein Zusatz (mindert die Seuchen-
//  gefahr weiter). Neue Einrichtung: einfach eine Zeile ergänzen — Menü,
//  Arbeitskräfte, Läuferfarbe und Baureihenfolge ziehen sich automatisch.
//  roof = Dachfarbe (drawHealth), accent = Akzent-/Läuferfarbe (Pflicht).
// ============================================================
const HEALTH = {
  bathhouse: { label:'Therme',  glyph:'♨️', need:'bath',   roof:'#3f86a8', accent:'#bfe4ef', up:2, cost:65, every:15 }, // Bad/Hygiene
  doctor:    { label:'Arzt',    glyph:'⚕️', need:'doctor', roof:'#b94a4a', accent:'#f1c9c9', up:2, cost:55, every:16 }, // medizinische Versorgung
  barber:    { label:'Barbier', glyph:'💈', need:'barber', roof:'#7d5aa6', accent:'#e0cef0', up:1, cost:35, every:17 }, // Zusatz-Hygiene
};
Object.keys(HEALTH).forEach(k=>{
  const g=HEALTH[k];
  BUILD[k] = { label:g.label, glyph:g.glyph, cost:g.cost, service:'health', every:g.every, up:g.up, jobs:2 };
  LABOR[k] = [2,2];               // 2 Bedienstete, Priorität wie Forum/Tempel
  B3D[k]   = { wcol:g.accent };   // Läuferfarbe (Pflicht: sonst crasht der Spawner)
});
// Gesundheits-Einrichtungen im Baumenü vor 'Abriss' einsortieren
ORDER.splice(ORDER.indexOf('raze'), 0, ...Object.keys(HEALTH));

// ============================================================
//  UNTERHALTUNG & KULTUR  (MEHRFELDRIGE Wahrzeichen)
//  Spielstätten besetzen ein Rechteck aus Feldern (foot:[Breite,Höhe]).
//  Sie werden als EIN großes Bauwerk auf der Anker-Kachel gezeichnet
//  (master), die übrigen Footprint-Kacheln sind Platzhalter (anchor,
//  ohne eigene Logik). Ein besetztes & an eine Straße angeschlossenes
//  Haus erhält über wandernde Läufer Unterhaltung (t.entertain) — das
//  hebt die Zufriedenheit und bringt einen Steuerbonus.
//  foot = Grundfläche · h = Bauhöhe · tiers = Sitzränge · life = Läufer-
//  Reichweite · roof/accent = Stein-/Akzentfarbe. Neue Spielstätte:
//  eine Zeile ergänzen — Menü, Arbeitskräfte, Reihenfolge folgen automatisch.
// ============================================================
const CULTURE = {
  theater:      { label:'Theater',      glyph:'🎭', foot:[2,2], h:30, tiers:2, stage:true,  roof:'#ddd2bb', accent:'#efe7d6', trim:'#a8452f', cost:90,  up:3, every:14, jobs:3, life:30 },
  amphitheater: { label:'Amphitheater', glyph:'🏟️', foot:[3,2], h:38, tiers:3, stage:false, arches:true, arcLevels:2, roof:'#d9c49b', accent:'#caa24a', trim:'#b23a2c', cost:170, up:4, every:13, jobs:4, life:42 },
  colosseum:    { label:'Kolosseum',    glyph:'🎪', foot:[4,4], h:52, tiers:5, stage:false, arcade2:true, arches:true, arcLevels:3, attic:true, velarium:true, roof:'#e7e2d6', accent:'#c9a24a', trim:'#b23a2c', cost:300, up:6, every:12, jobs:6, life:58 },
};
Object.keys(CULTURE).forEach(k=>{
  const g=CULTURE[k];
  BUILD[k] = { label:g.label, glyph:g.glyph, cost:g.cost, service:'entertain', every:g.every, up:g.up, jobs:g.jobs, foot:g.foot, life:g.life };
  LABOR[k] = [g.jobs,2];          // Bedienstete (Schauspieler/Gladiatoren etc.), Priorität wie Forum/Tempel
  B3D[k]   = { wcol:g.accent };   // Läuferfarbe (Pflicht: sonst crasht der Spawner)
});
// Spielstätten im Baumenü vor 'Abriss' einsortieren
ORDER.splice(ORDER.indexOf('raze'), 0, ...Object.keys(CULTURE));

// ============================================================
//  BILDUNG
//  Wandernde Dienst-Läufer (wie Therme/Arzt) versorgen Häuser mit
//  ihrem jeweiligen "need". Ein Haus gilt als gebildet, sobald es
//  Schule UND Bibliothek erreicht — das hebt die Zufriedenheit und
//  bringt einen Steuerbonus. Die Akademie ist die Prestige-Stufe:
//  ist sie zusätzlich angeschlossen, VERDOPPELT sich der Bildungs-
//  Steuerbonus (analog zum Barbier bei der Gesundheit). Neue
//  Einrichtung: einfach eine Zeile ergänzen — Menü, Arbeitskräfte,
//  Läuferfarbe und Baureihenfolge ziehen sich automatisch.
//  Hinweis: die Bedarf-Flags heißen schul/biblio/akad (NICHT 'school',
//  das markiert in findWaterPath einen Fischschwarm).
//  roof = Dachfarbe (drawEducation), accent = Akzent-/Läuferfarbe (Pflicht).
// ============================================================
const EDUCATION = {
  school:  { label:'Schule',     glyph:'📖', need:'schul',  roof:'#4a78b0', accent:'#cfe0f4', up:2, cost:55,  every:15 }, // Grundbildung
  library: { label:'Bibliothek', glyph:'📚', need:'biblio', roof:'#6f9c45', accent:'#dcecbf', up:2, cost:70,  every:16 }, // zweite Stufe
  academy: { label:'Akademie',   glyph:'🎓', need:'akad',   roof:'#9c6f3f', accent:'#efd8b8', up:3, cost:120, every:17 }, // Prestige (verdoppelt Bonus)
};
Object.keys(EDUCATION).forEach(k=>{
  const g=EDUCATION[k];
  BUILD[k] = { label:g.label, glyph:g.glyph, cost:g.cost, service:'education', every:g.every, up:g.up, jobs:2 };
  LABOR[k] = [2,2];               // 2 Bedienstete (Lehrer/Gelehrte), Priorität wie Forum/Tempel
  B3D[k]   = { wcol:g.accent };   // Läuferfarbe (Pflicht: sonst crasht der Spawner)
});
// Bildungs-Einrichtungen im Baumenü vor 'Abriss' einsortieren
ORDER.splice(ORDER.indexOf('raze'), 0, ...Object.keys(EDUCATION));

// ============================================================
//  ATTRAKTIVITÄT (Desirability) · GÄRTEN & SKULPTUREN
//  Schmuckbauten strahlen Attraktivität auf die umliegenden Felder aus
//  — ein STATISCHES Radialfeld, KEINE Läufer, kein Personal, kein
//  Straßenanschluss nötig. Industrie & Lager in der Nähe mindern sie.
//  Häuser auf attraktivem Grund erhalten einen Steuerbonus; sind sie
//  voll versorgt (Villa) UND steht die Attraktivität hoch genug, steigen
//  sie zur höchsten Stufe (Palast) auf. Neue Schmuckbauten: einfach eine
//  Zeile in DECO ergänzen — Menü, Render, Sim ziehen sich alles aus der
//  Tabelle. desire = Schönheit im Zentrum · range = Reichweite (Felder).
// ============================================================
const DECO = {
  garden: { label:'Garten',   glyph:'🌳', desire:3, range:2, cost:18, up:0 }, // kleiner Schönheitsspender, günstig
  statue: { label:'Skulpturen', glyph:'🗿', desire:7, range:3, cost:45, up:1 }, // starker Schönheitsspender; beim Bau zufällige Variante (Statue/Reiter/Säule/Obelisk/Büste)
  arch:   { label:'Triumphbogen', glyph:'🏛', desire:12, range:5, cost:320, up:3, monument:true }, // Monument: großer Prestigebau
  column: { label:'Ehrensäule',   glyph:'🗼', desire:15, range:6, cost:480, up:3, monument:true }, // Monument: Säule mit Spiralfries
};
Object.keys(DECO).forEach(k=>{
  const g=DECO[k];
  // KEIN service/jobs/wcol -> reines Schmuckfeld (kein Spawner, kein Personal)
  BUILD[k] = { label:g.label, glyph:g.glyph, cost:g.cost, up:g.up, deco:true, desire:g.desire, range:g.range, monument:!!g.monument };
});
// Schmuckbauten im Baumenü vor 'Abriss' einsortieren
ORDER.splice(ORDER.indexOf('raze'), 0, ...Object.keys(DECO));

// Industrie & Lager mindern die Attraktivität in der Nähe (Reichweite UGLY_RANGE).
// Werte negativ — der Schmuck muss die Wohngegend von der Produktion trennen.
const DECO_UGLY = { ruin:-4, claypit:-3, pottery:-3, workshop:-3, quarry:-3, marblequarry:-3, woodcutter:-2, warehouse:-2, mill:-2, bakery:-1, farm:-1,
  oilpress:-3, winery:-3, weavery:-3, smithy:-3, ironmine:-3, olivegrove:-1, vineyard:-1, pasture:-1, vegfarm:-1, livestock:-2 };
const UGLY_RANGE   = 2;
// ---- Schwellen ----
const ATTRACT_BONUS = 4;   // Extra-Steuer für Häuser auf attraktivem Grund (analog zu Keramik/Gesundheit/Kultur/Bildung)
const ATTRACT_MIN   = 3;   // ab dieser Attraktivität greift der Steuerbonus
const DESIRE_LVL4   = 8;
const DOWNGRADE_GRACE = 40;  // Ticks, die ein Haus unterversorgt sein darf, bevor es eine Stufe absteigt (verhindert Flackern)   // ab dieser Attraktivität steigt ein voll versorgtes Haus (Villa) zum Palast (Stufe 4) auf
