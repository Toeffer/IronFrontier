"""The acceptance page of the second planet: PLANET2_Abnahme.html and abnahme2/*.jpg
LISTE=abnahme2/bilder.json node serve.mjs probe   (pictures to out/)
PLANET=2 node serve.mjs gang sanftling Gehen      (strips: wolkenhals Gehen, stelzer Gehen, huepfer Springen, segler Fliegen, zottel Gehen, firnfuchs Gehen, schneehase Springen)
python planet2_abnahme.py"""
import html
from pathlib import Path
from PIL import Image
# id, title, text, pictures, strip of twelve pictures
TEILE=[('system','Das Doppelsystem',[
  ('doppel','Zwei Planeten, fest aneinander gebunden','Beide wenden sich immer dieselbe Seite zu. Entfernung, Tageslauf, Licht und Schatten kommen aus einer einzigen Datei. Die vier Bilder zeigen einen Umlauf.',['aussen-0','aussen-1','aussen-2','aussen-3']),
  ('schwester','Der Kompassplanet am Himmel','Er steht über dem neuen Planeten still, nimmt zu und ab und leuchtet nachts. Auf der abgewandten Seite sieht man ihn nie.',['schwester-berg','schwester-nacht']),
  ('gegen','Der neue Planet am Himmel des Kompassplaneten','Die einzige große Änderung am ersten Planeten, dazu sein Licht und der passende Tageslauf.',['gegen-tag','gegen-nacht']),
  ('mittag','Der Mittagsschatten','Einmal am Tag schiebt sich die Schwester vor die Sonne. Blüten schließen sich, Herden rücken zusammen, danach regnet es kurz und das Land dampft. Neu im Bild: der Ring der Herde und dieselbe Wiese vor und im Schatten.',['schatten-1','schatten-2','schatten-3','dampf','ring','bluete-auf','bluete-zu']),
  ('fahrt','Fahrt hinüber','Eine Probefahrt der Kamera auf dem Weg des späteren Fahrstuhls. Sie beweist, dass beide Ankerplätze genau übereinander liegen. Kein Bild: am besten selbst fahren, mit M und „Fahrt hinüber“.',[])]),
 ('orte','Landschaften des Gegenplaneten',[
  ('anger','Anger','Neuer Ankunftsort: offene Wiesen, eine Herde am Hang, darüber groß die Schwester.',['anger','anger-nacht']),
  ('ebene','Weite Ebene','Neuer Ort: flacher Boden zum Bauen, offen in alle Richtungen, die Schwester im Blick.',['ebene','ebene-nacht']),
  ('forst','Forst','Riesen mit gemeinsamem Kronendach, darunter Farn und Jungwuchs.',['forst','forst-nacht']),
  ('hochland','Hochland','Neuer Ankunftsort: Bergwiese mit zwei Herden vor einer Felskette. Der Fels hat dicke ruhige und dünne brüchige Bänke statt eines wiederholten Musters.',['hochland','hochland-nacht']),
  ('marsch','Marsch','Schilf, Tümpel und Bäume auf Stelzen.',['marsch','marsch-nacht']),
  ('steppe','Steppe','Trockenes Gras, die Schwester steht hier tief am Horizont.',['steppe','steppe-nacht']),
  ('heide','Heide auf der Sternseite','Ohne zweites Licht. Hier ist die Nacht wirklich dunkel.',['heide','heide-nacht']),
  ('firn','Firn','Blankes Eis mit unregelmäßigen Rissen und eigene Wintertiere. Neu: Schnee mit Kruste, Windkanten und einem Rand, der Dicke hat, Wehen um die Steine und am Fuß der Wände, dazu Wände aus gebrochenen Blöcken mit Schnee darauf.',['firn','firn-nacht','f-01','f-05','f-wand','f-wand2','f-stein0','f-stein1']),
  ('kueste','Küste','Strand, Dünen und Brandung.',['kueste','kueste-nacht']),
  ('lagune','Lagune','Flaches klares Wasser mit wanderndem Lichtnetz am Grund.',['lagune','lagune-nacht','lagune-tief'])]),
 ('tiere','Tiere',[
  ('sanftling','Sanftling','Weidet in Reihe hinter dem ältesten Tier. Im Mittagsschatten schließt die Herde einen Ring um das Junge. Neu gebaut: Augen mit Lidern, ein Maul, das kaut, einzelne Haarbüschel.',['nah-sanftling','sanftling','!gang-sanftling-Gehen']),
  ('wolkenhals','Wolkenhals','Sehr groß, sehr langsam, mit einem Garten auf dem Rücken und Flechten am Hals. Neu gebaut wie der Sanftling, mit dichtem Fell an Hals und Beinen.',['nah-wolkenhals','wolkenhals','!gang-wolkenhals-Gehen']),
  ('huepfer','Hüpfer','Sitzt, schaut, springt drei bis fünf Sätze. Neu gebaut: Er stößt sich mit beiden Hinterbeinen ab und landet auf ihnen, der Schwanz hält das Gleichgewicht.',['nah-huepfer','huepfer','!gang-huepfer-Springen']),
  ('stelzer','Stelzer','Watet im flachen Wasser. Neu gebaut: Augen und ein Schnabel, der sich öffnet.',['nah-stelzer','stelzer','!gang-stelzer-Gehen']),
  ('zottel','Zottel (im Firn)','Vorbild ist der Moschusochse. Neu gebaut: Das Fell wächst als einzelne Strähnen aus der Haut und hängt vom Rücken herab, der Wulst an der Seite ist weg. Dazu Augen, breite Schnauze und Maul. Schiebt den Schnee mit der Stirn beiseite. Kommst du näher als 14 Meter, schließt die Herde einen Ring um das Junge, wie es Moschusochsen tun, ebenso im Mittagsschatten.',['nah-zottel','zottel','zottel-ring','!gang-zottel-Gehen']),
  ('firnfuchs','Firnfuchs (im Firn)','Vorbild ist der Polarfuchs. Neu gebaut: spitze Schnauze mit Maul, schräge Augen, dichtes Fell. Trabt mit tiefer Nase, bleibt stehen und horcht, was unter dem Schnee läuft.',['nah-firnfuchs','firnfuchs','!gang-firnfuchs-Gehen']),
  ('schneehase','Schneehase (im Firn)','Vorbild ist der Polarhase: weiß mit schwarzen Ohrspitzen, sitzt und springt davon, wenn man näher kommt. Neu gebaut, auch der Sprung: Abstoß mit den Hinterbeinen, gestreckter Flug, Landung erst mit den Vorderpfoten, dann schwingen die Hinterbeine vor. Keine Pfote sinkt mehr sichtbar ein.',['nah-schneehase','schneehase','!gang-schneehase-Springen']),
  ('segler','Segler','Viele Vögel, die wie ein einziger Körper fliegen. Neu gebaut: Augen, Schnabel und einzelne Federn am Körper.',['nah-segler','segler','!gang-segler-Fliegen']),
  ('falter','Falter','Fliegt von Blüte zu Blüte und setzt sich mit geschlossenen Flügeln.',['falter','!streif-falter']),
  ('fischchen','Fischchen','Schwärme in der Lagune und vor der Küste.',['fischchen','!streif-fisch'])]),
 ('pflanzen','Pflanzen und Boden',[
  ('halle','Gemeinschaftsbaum','Sechs Stämme, eine Krone, darunter ein Raum mit Lampen in der Nacht. 35 Stück auf dem ganzen Planeten.',['halle']),
  ('riese','Riesen des Forsts','Mehrere Stämme wachsen zu einer Krone zusammen.',['riese']),
  ('stelze','Stelzbaum und Schilf','Der Baum steht auf Wurzeln über dem nassen Boden.',['stelze']),
  ('nachtkerze','Nachtkerze','Schwarzer Kerzenbaum der Sternseite, seine Blüten leuchten nachts.',['nachtkerze','nachtkerze-nacht']),
  ('boden','Boden vor den Füßen','Kurzer Rasen, Kraut mit Adern, Heide und Blüten.',['boden-1','boden-2','boden-3']),
  ('blatt','Zwei Seiten an jedem Blatt','Grün für die Sonne, silbern für das Licht der Schwester. Abends wenden sich Wiesen und Kronen. Zu sehen in jedem Tag-und-Nacht-Paar oben.',[])]),
 ('anker','Ankerplätze',[
  ('anker1','Ankerplatz auf dem Kompassplaneten','Ein Hain von drüben steht im Halbkreis um den Platz, dichter und höher als zuvor.',['anker1','anker1-hoch']),
  ('anlage','Versuchsanlage neben dem Ankerplatz','Größenvergleich mit Gebäuden aus dem Spiel. Die Schwester steht hier fast senkrecht, das gehört zum Ankerplatz.',['anlage','anlage-nacht']),
  ('anker2','Ankerplatz auf dem Gegenplaneten','Eine Spirale aus sieben fremden Pflanzenarten in ungleichen Gruppen, das Gras reckt sich zur Mitte hin nach oben, nach außen bis zu siebenfach groß, darüber der Zug nach oben. Der Platz in der Mitte bleibt für den Fahrstuhl frei.',['anker2','anker2-hoch','anker2-nacht'])]),
 ('frage','Änderung am ersten Planeten',[
  ('kontakt','Kontaktschatten auf dem Kompassplaneten berichtigt','Der kleine Zusatzschatten rechnete dort mit verkehrter Tiefe und warf manchmal falsche Schatten vor die Füße. Das ist jetzt wie auf dem neuen Planeten behoben. „Ändern“ heißt: zurück zum alten Stand.',[])])]
OFFEN=['<b>Schnee und Fels im Firn:</b> Fünfzig Kritiker haben diesen Teil angesehen, alle sagten Nein, zuletzt mit der Note 6 von 10. Dein Ziel von 7,5 in jedem Punkt ist nicht erreicht. Danach habe ich noch Schnee am Fuß der Felsblöcke angehäuft und die Schneeränder ausgefranst, ein neues Urteil gibt es dazu nicht. Noch schwach: Schnee auf flachem Boden wirkt dünn, die Bergwand im Hochland weich und die Firnwand gleichmäßig gestapelt.','<b>Bilder je Sekunde im laufenden Spiel:</b> Die Prüfung verlangt 45. Am 30.12.2026 fielen beide Planeten zuerst durch und bestanden in einer Wiederholung mit demselben Programm. Der Rechner ist zeitweise langsamer, warum, ist nicht geklärt. Die Bildzeit hält überall 11 ms ein, an einigen Orten erst in der Wiederholung.','<b>Urteil über den ganzen Planeten vom 28.12.2026, vor den Schneeänderungen:</b> Idee 7,5, Ausführung 5,5. Weiter schwach sind Blüten und Stämme auf Armlänge und der Ankerplatz in Augenhöhe.','<b>Neue Tiere:</b> Nur ich habe sie beurteilt, kein Kritiker. Aus einer Armlänge erkennt man die Haarbüschel als flache Streifen, Nase und Stirn bleiben gemalt. Falter und Fischchen sind unverändert.','<b>Tiere:</b> Etwa vier von zehn zufälligen Blicken zeigen ein Tier, das man erkennt.','<b>Der Ton</b> ist gemessen, nicht gehört.','<b>Das Gehgefühl</b> habe ich nicht mit der Hand geprüft.']
def streifen(quelle):   # twelve moments side by side
    B=Image.new('RGB',(1920,810))
    for i in range(12):B.paste(Image.open(f'out/{quelle}-{i:02}.jpg').convert('RGB').resize((480,270)),(i%4*480,i//4*270))
    return B
def seite():
    Z=Path('abnahme2');Z.mkdir(exist_ok=True)
    for _,_,L in TEILE:
        for *_,B in L:
            for b in B:
                s=b.lstrip('!');(streifen('t2-'+s[7:]) if s.startswith('streif') else Image.open(f'out/{s}.jpg').convert('RGB')).save(Z/(s+'.jpg'),quality=84,optimize=True)
    alt=Path('Abnahme.html').read_text(encoding='utf8');css=alt[alt.index('<style>'):alt.index('</style>')]+'\n[hidden]{display:none!important}.streif{aspect-ratio:64/27;grid-column:1/-1}.inhalt article{margin-bottom:56px}.offen{max-width:72ch}.offen li{margin:8px 0}\n</style>'
    H=[];namen={'aussen':'Von außen','nacht':'Nacht'}
    for sid,t,L in TEILE:
        H.append(f'<section id="{sid}"><h2>{t}</h2><p></p>')
        for i,n,x,B in L:
            F=''.join(f'<a class="bild{" streif" if b[0]=="!" else ""}" href="abnahme2/{b.lstrip("!")}.jpg" target="_blank" title="In voller Größe öffnen"><img loading="lazy" src="abnahme2/{b.lstrip("!")}.jpg" alt="{html.escape(n)}{", Bewegung in zwölf Bildern" if b[0]=="!" else ", Bild "+str(k+1)}"></a>'for k,b in enumerate(B))
            H.append(f'<article>{"<div class=zwei>"+F+"</div>" if F else ""}<div class="text"><h3>{n}</h3><p>{x}</p></div><fieldset class="urteil" data-id="{i}" data-name="{html.escape(n)}" aria-label="{html.escape(n)}"><label><input type="radio" name="{i}" value="ja" data-text="Annehmen">Annehmen</label><label class="aendern"><input type="radio" name="{i}" value="nein" data-text="Ändern">Ändern</label><textarea aria-label="Anmerkung zu {html.escape(n)}" placeholder="Was soll anders werden?"></textarea></fieldset></article>')
        H.append('</section>')
    nav=''.join(f'<a href="#{s}">{t.split(" ")[0] if s!="system" else "Doppelsystem"}</a>'for s,t,_ in TEILE if s!='frage')+'<a href="#ehrlich">Offen</a>'
    Path('PLANET2_Abnahme.html').write_text(f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IronFrontier · Abnahme: der Gegenplanet</title>
{css}</head><body>
<div class="top"><div><nav aria-label="Bereiche" id="nav" hidden>{nav}</nav><span class="dim" id="stand" role="status"></span></div></div>
<main><div class="kopf"><h1>Ein zweiter Planet und das Doppelsystem</h1></div>
<div class="tor" id="tor"><h2>Erst selbst umhergehen, dann hier weiterlesen</h2><p>Diese Seite verrät, was es zu entdecken gibt.</p><ul>
<li><b>Starten:</b> <b>Landschaft ansehen.cmd</b> in diesem Ordner doppelt anklicken. Ein noch offenes Fenster vorher schließen. Der erste Start dauert bis zu einer halben Minute.</li>
<li><b>Losgehen:</b> Du beginnst auf dem Kompassplaneten neben der Fabrik. Einmal ins Bild klicken, dann mit <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> gehen. Schau zuerst zum Himmel.</li>
<li><b>Hinüber zum neuen Planeten:</b> <kbd>M</kbd> öffnet die Reiseziele. „Fahrt hinüber“ zeigt den Weg, „Gleich zum Gegenplaneten“ springt sofort. Auf demselben Weg geht es zurück.</li>
<li><b>Zeit lassen:</b> Ein Tag dauert 24 Minuten. Bleib mindestens einen ganzen. <kbd>T</kbd> springt zur nächsten Tageszeit.</li>
<li><b>Von außen:</b> „Beide von außen“ im selben Menü zeigt das ganze Paar.</li></ul>
<button id="auf">Ich war draußen, Vorschläge zeigen</button></div>
<div id="inhalt" class="inhalt" hidden>
<div class="kopf"><p>Alle Bilder stammen aus dem laufenden Programm. Am Spiel selbst ist nichts geändert, der erste Planet sieht bis auf Himmel, Licht, Ankerplatz und die berichtigten Kontaktschatten aus wie zuvor.</p><p>Leitidee: eine Welt mit zwei Lichtern. Die Sonne wandert, die Schwester steht still. Alles, was hier lebt, hat sich auf beide eingerichtet.</p></div>
{"".join(H)}
<section id="ehrlich"><h2>Was offen bleibt</h2><p></p><ul class="offen">{"".join(f"<li>{o}</li>"for o in OFFEN)}</ul></section></div></main>
<div class="fuss" id="fuss" hidden><div><span id="zahl" aria-live="polite"></span><div class="wahl" style="margin:0"><button class="leise" id="rest">Alle offenen annehmen</button><button id="kopie">Ergebnis kopieren</button></div></div></div>
<script>
const $=q=>document.querySelector(q),KEY='ironfrontier-planet2-abnahme',TOR=KEY+'-tor',all=[...document.querySelectorAll('.urteil')]
const auf=()=>{{for(const i of['nav','inhalt','fuss'])$('#'+i).hidden=false;$('#tor').hidden=true}}
try{{if(localStorage.getItem(TOR))auf()}}catch{{}}
$('#auf').onclick=()=>{{auf();try{{localStorage.setItem(TOR,'1')}}catch{{}}scrollTo(0,0)}}
let save={{}};try{{save=JSON.parse(localStorage.getItem(KEY))??{{}}}}catch{{}}
for(const f of all){{const s=save[f.dataset.id];if(!s)continue;const r=f.querySelector(`input[value="${{s.v}}"]`);if(r)r.checked=true;f.querySelector('textarea').value=s.t??''}}
const read=()=>all.map(f=>({{id:f.dataset.id,name:f.dataset.name,r:f.querySelector('input:checked'),t:f.querySelector('textarea').value.trim()}}))
function update(){{const l=read(),n=l.filter(q=>q.r).length;$('#zahl').textContent=n===l.length?`Alle ${{n}} Vorschläge entschieden. Jetzt das Ergebnis kopieren und in den Chat einfügen.`:`${{n}} von ${{l.length}} Vorschlägen entschieden`
  try{{localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(l.map(q=>[q.id,{{v:q.r?.value,t:q.t}}]))))}}catch{{}}}}
document.addEventListener('input',update);update()
$('#rest').onclick=()=>{{for(const f of all)if(!f.querySelector('input:checked')&&!f.querySelector('textarea').value.trim())f.querySelector('input').checked=true;update()}}
$('#kopie').onclick=async()=>{{const text='Abnahme Gegenplanet und Doppelsystem\\n'+read().map(q=>`- ${{q.name}}: ${{q.r?q.r.dataset.text:'offen'}}${{q.t?' – '+q.t.replace(/\\s+/g,' '):''}}`).join('\\n')
  let ok=true;try{{await navigator.clipboard.writeText(text)}}catch{{const t=document.createElement('textarea');t.value=text;document.body.append(t);t.select();ok=document.execCommand('copy');t.remove()}}
  $('#stand').textContent=ok?'Kopiert. Im Chat mit Strg+V einfügen.':'Kopieren nicht möglich. Bitte die Entscheidungen im Chat nennen.'}}
</script></body></html>
''',encoding='utf8')
    print('PLANET2_Abnahme.html',sum(f.stat().st_size for f in Z.glob('*.jpg'))//1024,'KB Bilder')
seite()
