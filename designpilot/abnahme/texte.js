// Texts of GEBAEUDE_Abnahme.html; zahlen.js next to it is written from spiel/*.json.
const ALLGEMEIN = [
  ['leitidee', 'Leitidee: der offene Kreis', 'Der Planet ist ein lebender Magnet, und einmal am Tag schlägt sein Feld um. Jeder geschlossene Ring aus Eisen würde dabei durchbrennen. Deshalb stehen hier einzelne Rippen statt Hallenrahmen, und wo sich ein Kreis schließen würde, sitzt ein roter Isolator. Die größte Form ist immer der wichtigste Arbeitsschritt.', [['reihe-alt', 'Alle großen Gebäude vorher, als Bild und als Umriss', 'Vorher'], ['reihe-neu', 'Alle großen Gebäude jetzt, als Bild und als Umriss', 'Jetzt']]],
  ['boden', 'Fundament aus dem Boden', 'Die Bodenplatten sind weg. Jedes Gebäude steht auf erstarrtem Gestein, das dem Grundriss der Maschinen folgt, flach ausläuft und 1,3 m in den Boden reicht. So passt es auch an einen Hang und auf einen runden Planeten.', [['boden', 'Fundamente im Spiel aus der Nähe', 'Aufnahme aus dem Spiel']]],
  ['ferne', 'Fernmodelle', 'Aus der Ferne sieht ein Gebäude jetzt so aus wie aus der Nähe. Die alten Fernmodelle hatten Löcher und zerrissene Flächen. Eine Prüfung vergleicht nun Umriss, Fläche, Farbe und Lampen aus sechzehn Richtungen: Vom alten Stand fallen 75 von 76 Modellen durch, vom neuen keines.', [['fern-alt', 'Fernmodelle vorher', 'Vorher: oben nah, darunter fern'], ['fern-neu', 'Fernmodelle jetzt', 'Jetzt: oben nah, darunter fern']]],
]
const GRUPPEN = [
  ['rohstoffe', 'Rohstoffe', 'Was aus dem Boden und aus dem Fluss kommt.', [
    ['miner', 'Bohrturm', 'Ein weißer Bogen, dessen Sehne der Bohrer ist. Der Antrieb gleitet an der Sehne hinab und dreht die Schnecke senkrecht ins Vorkommen, der Bogen fängt die Kraft ab. Beim Zurückfahren bringt sie Gestein mit herauf, ringsum liegt der Aushub, das Erz rutscht am roten Kragen heraus.'],
    ['fuel_miner', 'Kleinminer', 'Eine haushohe Schraube dreht sich selbst ins Erz. Die Pflanzenzelle davor treibt sie an.'],
    ['water_pump', 'Wasserpumpe', 'Eine gläserne Spirale schraubt den Fluss nach oben. Das untere Ende liegt im Wasser, jede Umdrehung schöpft einen Schluck, und man sieht ihn bis in den Tank steigen.'],
    ['oil_pump', 'Ölpumpe', 'Gestalt wie abgenommen. Neu sind Fundament und Fernmodell, der Schriftzug ist weg.'],
  ]],
  ['energie', 'Energie', 'Strom, Speicher und Kernkraft.', [
    ['generator', 'Generator', 'Ein Rad aus acht Gärkammern voller Pflanzen, das zugleich der Dynamo ist. Bei jedem Schritt kommt ein Ballen in die nächste Kammer, das Gas strömt durch die Speichen zur Nabe, und der Rand läuft zwischen Kupferspulen.'],
    ['coal_generator', 'Kohlegenerator', 'Eine Laterne ohne Dampf: In der Mitte brennt das Feuer, in seinem Sog drehen sich breite Läufer übereinander. Die Kohle liegt offen im Bunker.'],
    ['storage_bank', 'Speicherbank', 'Acht Säulen stehen in einem offenen Kreis um ein schweres Schwungrad. Jede Säule zeigt mit einem Balken den Ladestand.'],
    ['fuel_plant', 'Brennstoffanlage', 'Sechs Zentrifugen stehen um den Schacht, in dem die Brennelemente entstehen. Das Werk sieht aus wie das, was es herstellt.'],
    ['reactor', 'Reaktor', 'Eine Sanduhr, deren Taille brennt. Unten ein Kragen, der im Boden wurzelt, oben ein offener Trichter, dazwischen kreisen Flügel um das Licht.'],
    ['cooling_station', 'Kühlstation', 'Die Luft ist dünn, also geht die Wärme über Fläche weg: Zwei Reihen Federn stehen wie ein Rad um eine Nabe, klappen zusammen und öffnen sich wieder.'],
    ['spent_fuel_store', 'Abklinglager', 'Eine Laterne aus Wasser: Die Brennelemente kühlen in einem Brunnen aus Glas. Der Dampf schlägt sich unter dem weiten Schirm nieder und läuft ohne Pumpe durch die Kupferrohre zurück, unten fahren die Behälter hinein und heraus.'],
  ]],
  ['huetten', 'Hütten und Metall', 'Von der Kohle bis zum Träger.', [
    ['smelter', 'Schmelzer', 'Gestalt wie abgenommen. Neu ist die Bewegung: Die drei Elektroden fahren nacheinander hoch und wieder in die Schmelze. Dazu kommen Tore, Fundament und Fernmodell, der Schriftzug ist weg.'],
    ['coke_oven', 'Koksofen', 'Gestalt wie abgenommen. Neu ist die Bewegung: Die schwere Tür senkt sich vor die Glut und fährt wieder hoch. Dazu kommen Tore, Fundament und Fernmodell, der Schriftzug ist weg.'],
    ['steelworks', 'Stahlwerk', 'Die Schmelze bleibt oben im Kessel. Glühende Blöcke laufen in einem großen Bogen über Rollen nach unten, werden dabei von Gelb zu Dunkelrot und kommen als fertige Träger an.'],
    ['aluminum_plant', 'Aluminiumwerk', 'Nichts darf reine Schmelze berühren: Eine haushohe Spule hält sie in der Luft, fertiges Metall tropft darunter in die Formen.'],
    ['alloy_foundry', 'Legierungswerk', 'Zwei Pfannen kippen zur Mitte und gießen in eine Schale. Das gemischte Metall läuft in die Formen eines Drehtischs.'],
    ['constructor', 'Konstruktor', 'Ein Stern aus sechs Werkzeugen fällt mit seinem ganzen Gewicht von oben auf das Werkstück, steigt wieder und dreht sich weiter.'],
    ['assembler', 'Montageanlage', 'Drei riesige Finger halten die Arbeit. Jeder taucht für seinen Teil des Auftrags auf das Werkstück hinab.'],
  ]],
  ['elektronik', 'Elektronik', 'Vom Quarz bis zum Rechner.', [
    ['silicon_furnace', 'Siliziumofen', 'Ein Turm, der Kristalle aus der Schmelze zieht. Sie steigen langsam drehend hinter einem Glasschlitz nach oben, werden dort geschnitten und fahren zum Ausgang hinab.'],
    ['wafer_station', 'Waferstation', 'Scheiben auf einer Säule. Der Kristall steht in der Mitte, jede Scheibe ist eine Säge, und die geschnittenen Wafer fahren auf ihr mit.'],
    ['semiconductor_fab', 'Halbleiterfertiger', 'Hier darf nichts zittern und kein Feld stören: Der Block steht auf vier Federbeinen, eine offene Spule rundherum hält den Puls ab.'],
    ['pcb_line', 'Leiterplattenlinie', 'Eine einzige grüne Bahn läuft über vier hohe Walzen, taucht dazwischen ins Bad und wird am Ende zu Platinen geschnitten.'],
    ['electronics_assembler', 'Elektronikassembler', 'Ein stehendes Rad aus Kassetten. Platinen und Chips gehen hinein, mit jedem Auftrag rückt es weiter, oben prüft der Bogen, hinten kommt ein Rechner heraus.'],
    ['battery_factory', 'Batteriefertiger', 'Zwei große Folienrollen, eine aus Kupfer und eine aus Aluminium, speisen einen Wickler.'],
  ]],
  ['chemie', 'Öl, Wasser und Chemie', 'Alles, was fließt.', [
    ['refinery', 'Raffinerie', 'Drei Kolonnen teilen sich ein Feuer und winden sich darum. Gas und leichtes Öl steigen, schweres Öl sinkt, die Produkte stehen in Glas.'],
    ['polymer_plant', 'Polymeranlage', 'Eine Harfe aus heißen Fäden: Sie laufen vom Hals herab, kühlen unterwegs ab und werden in einer schrägen Rinne zum Schneider geführt.'],
    ['chemical_plant', 'Chemiewerk', 'Drei haushohe Kolben, in denen Wasser, Leichtöl und Salz reagieren. Säure geht durch das Rohr, Gummi rollt als Ballen heraus.'],
    ['water_treatment', 'Wasseraufbereitung', 'Rohwasser steigt im Mast nach oben und fällt in Strahlen durch vier Schalen. Jede ist größer und klarer als die darüber.'],
    ['tank', 'Tank', 'Ein Tropfen, unten schwer und oben ausgezogen. Fünf Schaugläser zeigen den Füllstand.'],
    ['fuel_storage', 'Brennstofflager', 'Eine Kugel auf drei Rippen über der Leitung. Der Streifen vorn zeigt den Füllstand, das Rad dreht sich, wenn etwas fließt.'],
  ]],
  ['siedlung', 'Siedlung', 'Wo die Leute leben und wovon.', [
    ['housing_module', 'Wohnmodul', 'Von vorn wie abgenommen. Die Rückseite hat jetzt Fenster, einen Versorgungsschacht und ein Rankgitter. Fundament und Fernmodell sind neu, das Schild auf dem Dach ist weg.'],
    ['farm', 'Farm', 'Das Gewächshaus bleibt wie abgenommen. Neu ist ein Bogen, der langsam über das Gewölbe fährt, das Glas wäscht und die Beete beleuchtet. Fundament, Fernmodell und Stromanschluss sind neu, das Schild davor ist weg.'],
    ['food_factory', 'Nahrungsmittelfabrik', 'Ein einziger riesiger Topf. Pflanzen und Salz fahren über den Rand, ein schweres Rührwerk dreht sich darin, hinten kommen gefüllte Dosen heraus.'],
    ['consumer_goods_factory', 'Konsumgüterfabrik', 'Eine Glaskugel voller Waren auf einem Stiel. Das Material fährt im Stiel hinauf, die Pakete rutschen außen herum wieder hinunter.'],
    ['supply_hub', 'Versorgungshub', 'Das Erste, was Siedler gemeinsam aufbauen: drei Zelte über einem Markt, auf der Sonnenseite mit Solarfolie. Unten wird gehandelt, oben starten die Boten.'],
    ['research_lab', 'Forschungsstation', 'Gestalt wie abgenommen. Neu sind Fundament und Fernmodell, das Schild am Fuß ist weg.'],
  ]],
  ['lager', 'Lager und Verkehr', 'Was wartet und was fährt.', [
    ['storage', 'Lager', 'Zwei Stapel Kisten mit einem Schacht dazwischen. Ein geknickter Arm hebt jede Kiste vom Band über die Kante.'],
    ['buffer', 'Durchgangslager', 'Eine endlose Kette aus Kisten, auf der einen Seite hinauf, oben herum und auf der anderen wieder hinab, im Takt des Bandes.'],
    ['polymer_depot', 'Polymer-Lieferdepot', 'Hier verlässt der Kunststoff den Boden: Kisten klettern zwischen vier Seilen zu einem Ballon, der im Wind schwankt. Dort hängt der Vorrat.'],
    ['freight_depot', 'Frachtdepot', 'Ein Bündel Frachtröhren, an beiden Enden offen. Kisten kommen herein, fahren zwischen den Röhren hoch und werden in die mittlere Reihe geschoben.'],
    ['freight_terminal', 'Frachtterminal', 'Acht Container hängen in einem zwölf Meter hohen Rad. Links unten wird gepackt, rechts geleert, vorn legen die Lastwagen an.'],
    ['rail_station', 'Güterbahnhof', 'Sieben Rippen steigen hinter dem Bahnsteig auf und neigen sich wie eine Welle über den Zug. Unter dem Kamm trägt eine Laufkatze die Container zum Wagen.'],
  ]],
]
const OFFEN = [
  'Der Zweck eines Gebäudes ist am reinen Umriss schwerer zu erraten als vorher: 8 von 42 richtig, bei den alten Formen 19 von 41. Dafür sehen sich die Gebäude weniger ähnlich: Einen Doppelgänger haben noch 9 statt 23.',
  'Der Kritiker gibt im Mittel 5,4 von 10 Punkten, am Anfang waren es 4,8. Kein Gebäude kommt über 7. Seine häufigsten Einwände: dunkler Sockel unter dem Gebäude und zu leise Arbeitsbewegung.',
  'Bei Wasserpumpe, Generator und Leiterplattenfertigung war der letzte Umbau nicht besser. Dort bleibt die Fassung davor.',
  'Tank und Wohnmodul haben keine bewegten Teile.',
  'Fundamente sind im Spiel auf ebenem Boden, am Ufer und auf dem Erzvorkommen angesehen, am steilen Hang nicht. Einen runden Planeten gibt es im Spiel noch nicht.',
  'Die neuen Modelle belegen 40 MB statt 33 MB. Die Bildzeit ist in drei dichten Szenen nicht gestiegen: 18 statt 19 ms, 9 statt 12 ms und 17 statt 23 ms (Profil Hoch, 1280 × 720, Radeon 610M).',
  'Die letzte Änderung an den Fernmodellen hat nur die automatische Prüfung gesehen, der Kritiker nicht mehr.',
  'Nicht geprüft: das Windows-Paket mit den neuen Modellen, der lange Spieldurchlauf und schwächere Rechner.',
]
