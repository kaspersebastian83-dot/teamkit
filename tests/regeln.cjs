// TeamKit – Regeln ohne Browser (Audit Lauf 3, C13): Datum im Text (erkenneTag/bisAus), Lesefenster der Dateien (laden),
// „Neu“ bei „Gilt jetzt“ (giltNeu) und der Rückmeldung-Link. Lädt die Abschnitte aus index.html in eine eigene V8-Sitzung;
// das Datum „heute“ ist fest (Fr 20.11.2026, 10:00), damit der Test an jedem Tag gleich läuft. Nur erfundene Einträge.
// node tests/regeln.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const stueck = (von, bis) => { const a = html.indexOf(von), b = html.indexOf(bis, a); assert.ok(a > 0 && b > a, 'Abschnitt fehlt: ' + von); return html.slice(a, b); };
const JETZT = new Date(2026, 10, 20, 10, 0, 0).getTime();
class FesteZeit extends Date { constructor(...a){ if (a.length) super(...a); else super(JETZT); } static now(){ return JETZT; } }
function sitzung(lokal = {}){
  const speicher = new Map(Object.entries(lokal));
  const c = vm.createContext({ console, Map, Set, Math, Number, String, JSON, RegExp, Promise, Date: FesteZeit, URLSearchParams, isNaN,
    location: { search: '' }, window: {}, document: { getElementById: () => ({}) },
    localStorage: { getItem: k => speicher.has(k) ? speicher.get(k) : null, setItem: (k, v) => speicher.set(k, String(v)) } });
  c.window.parent = c.window; c.meldung = () => {};
  c.istIch = v => !!v && v.kuerzel === lokal.ich;   // Personen-Abschnitt braucht den Ordner – hier nur das Kürzel
  c.toasts = []; c.toast = t => c.toasts.push(t); c.render = () => {}; c.schreibHinweis = () => {};
  c.ichOderFrage = () => lokal.ich ? { kuerzel: lokal.ich, name: lokal.ich } : null;
  vm.runInContext(stueck('const TK_ORDNER', '/* ---------- Helfer') + stueck('/* ---------- Helfer', 'const ICON') + '\nmeldung = () => {}; toast = t => toasts.push(t);' +
    stueck('/* ---------- Lesen', '/* ---------- Schreiben') + stueck('/* ---------- Schreiben', '/* ---------- Anzeige') +
    '\nglobalThis.T = { S, erkenneTag, bisAus, laden, giltNeu, giltGesehenMerken, seit, reaktion, toasts, kurzAktiv, K: { KURZ_DATUM_MAX, UEBERGANG_TAG } };', c);
  return c.T;
}
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('OK ' + name); };
const de = d => d.toLocaleDateString('de-DE');

(async () => {
  await ok('Datum im Text: erster gültiger Treffer, Versionsnummern und unmögliche Daten zählen nicht', () => {
    const T = sitzung();
    const bis = t => de(T.bisAus('auto', t));
    assert.equal(bis('Update 0.4.2, Schulung am 20.11.'), '20.11.2026');
    assert.equal(bis('Rechnung 31.02. prüfen'), '20.11.2026', '31.02. gibt es nicht → bis heute Abend');
    assert.equal(bis('Termin am 20.11.2026 um 10.30 Uhr'), '20.11.2026');
    assert.equal(bis('Weihnachtsfeier 18.12.'), '18.12.2026');
    assert.equal(bis('Neujahrsessen 09.01.'), '9.1.2027', 'kurz nach dem Jahreswechsel: nächstes Jahr');
    assert.equal(bis('Urlaub bis 2.1.27'), '2.1.2027');
    assert.equal(bis('morgen Besprechung'), '21.11.2026');
    assert.equal(bis('Montag Ortstermin'), '23.11.2026');
    assert.equal(bis('Schulung 15.06.2027'), '19.1.2027', 'weiter als 60 Tage → auf 60 Tage gekappt');
  });

  await ok('C12: vergangenes Datum ohne Jahr hält eine Notiz nicht 60 Tage', () => {
    const T = sitzung();
    assert.equal(de(T.bisAus('auto', 'Fotos vom Sommerfest 12.09. liegen im Ordner')), '20.11.2026');
    assert.equal(de(T.bisAus('auto', 'Fotos vom 12.09. – Treffen am 25.11.')), '25.11.2026', 'vergangenes Datum übersprungen, nächster Treffer zählt');
    assert.equal(T.erkenneTag('Rückblick 15.10.'), null);
  });

  await ok('Datum im Text: Tageszeiten und Monatsnamen (0.5.5)', () => {
    const T = sitzung(), bis = t => de(T.bisAus('auto', t));   // heute = Freitag, 20.11.2026
    assert.equal(bis('Heute Morgen war der Techniker da'), '20.11.2026');
    assert.equal(bis('Wer war am Morgen im Lager?'), '20.11.2026');
    assert.equal(bis('Guten Morgen zusammen'), '20.11.2026');
    assert.equal(bis('Montag Morgen Frühstück'), '23.11.2026', 'nicht „morgen“');
    assert.equal(bis('Dienstagmittag Grillen'), '24.11.2026');
    assert.equal(bis('morgen früh Besprechung'), '21.11.2026');
    assert.equal(bis('Treffen am 8. Januar'), '8.1.2027');
    assert.equal(bis('Feier 3. Dez. um 18 Uhr'), '3.12.2026');
    assert.equal(bis('Feier 3. Dezember 20 Uhr'), '3.12.2026', '20 Uhr ist kein Jahr');
    assert.equal(bis('Messe 5. Januar 2027'), '5.1.2027');
    assert.equal(bis('Im 2. Maische-Raum'), '20.11.2026');
    assert.equal(T.erkenneTag('Treffen am 8. Januar').wort, '8. Januar');
    assert.equal(T.seit('2025-03-04T08:00:00Z'), 'seit 04.03.2025', 'Vorjahr mit Jahr');
  });

  await ok('Datum im Text: mehrere Tage am Stück – bis zum letzten (0.5.5)', () => {
    const T = sitzung(), bis = t => de(T.bisAus('auto', t));   // heute = Freitag, 20.11.2026
    for (const [t, soll] of [['Urlaub vom 23.11. bis 27.11.', '27.11.2026'], ['Urlaub 23.11.–27.11.', '27.11.2026'], ['Urlaub 23.-27.11.', '27.11.2026'], ['Urlaub Montag, 23.11. bis Freitag, 27.11.', '27.11.2026'],
      ['Betriebsferien 23.12. bis 8.1.', '8.1.2027'], ['Messe 7. bis 9. Dezember', '9.12.2026'], ['Messe 7. Dezember bis 9. Dezember', '9.12.2026'], ['Umbau 18.11. bis 25.11.', '25.11.2026'],
      ['Montag bis Mittwoch Schulung', '25.11.2026'], ['Samstag und Sonntag Bereitschaft', '22.11.2026'], ['Freitag bis Montag zu', '23.11.2026'], ['Montag, Dienstag und Mittwoch Schulung', '25.11.2026'],
      ['morgen bis Dienstag unterwegs', '24.11.2026'], ['heute bis Mittwoch', '25.11.2026'], ['Montag, 10 Uhr bis Dienstag, 16 Uhr', '24.11.2026'], ['Montag Morgen bis Dienstag', '24.11.2026'], ['23.11. und 24.11. Schulung', '24.11.2026'],
      // kein Zeitraum: wie bisher der erste Tag
      ['Montag 10 bis 12 Uhr Schulung', '23.11.2026'], ['Treffen 23.11. – 10.30 Uhr', '23.11.2026'], ['Treffen 23.11., Protokoll folgt am 30.11.', '23.11.2026'], ['Bitte bis Montag melden', '23.11.2026'], ['25.11. bis 24.11.', '25.11.2026']])
      assert.equal(bis(t), soll, t);
    assert.equal(T.erkenneTag('Urlaub vom 23.11. bis 27.11., Vertretung Ben').wort, '23.11. bis 27.11.');
    assert.equal(T.erkenneTag('montag bis mittwoch').wort, 'montag bis mittwoch');
  });

  /** _TeamKit im Speicher: genug für laden/schreibe */
  const ordner = () => {
    const d = new Map(); let mod = 1;
    const griff = name => ({ kind: 'file', getFile: async () => { const x = d.get(name); if (x.kaputt) throw Object.assign(new Error('locked'), { name: 'NotReadableError' }); return { lastModified: x.mod, size: x.text.length, text: async () => x.text }; },
      createWritable: async () => { let t = ''; return { write: async x => { t += x; }, close: async () => { d.set(name, { text: t, mod: ++mod }); } }; } });
    return { d, lege: (name, o) => d.set(name, { text: JSON.stringify(o), mod: ++mod }),
      entries: async function* (){ for (const n of [...d.keys()]) yield [n, griff(n)]; },
      getFileHandle: async (n, o) => { if (!d.has(n) && !(o && o.create)) throw Object.assign(new Error('nf'), { name: 'NotFoundError' }); return griff(n); } };
  };
  const post = (id, k = 'Nad') => ({ format: 'teamkit-kurz', version: 1, id, text: 'Kuchen', bis: '2026-11-20T23:59:00', am: '2026-11-20T08:00:00Z', von: { name: k, kuerzel: k } });
  const ID = 'k-20261120-aaaaaa', RF = `r-${ID}~Ben.json`;

  await ok('Reaktionen: schnell hintereinander und aus einem zweiten Fenster geht nichts verloren (0.5.5)', async () => {
    const T = sitzung({ ich: 'Ben' }), o = ordner(); o.lege(ID + '.json', post(ID)); T.S.tk = o; T.S.schreiben = true; await T.laden();
    const [a, b] = await Promise.all([T.reaktion(ID, x => { x.danke = true; }), T.reaktion(ID, x => { x.texte.push({ text: 'Lecker', am: '2026-11-20T09:00:00Z' }); })]);
    assert.deepEqual([a, b], [true, true]);
    let r = JSON.parse(o.d.get(RF).text); assert.equal(r.danke, true); assert.equal(r.texte.length, 1);
    r.texte.push({ text: 'aus dem zweiten Fenster', am: '2026-11-20T09:01:00Z' }); o.lege(RF, r);   // dieses Fenster weiß davon noch nichts
    await T.reaktion(ID, x => { x.danke = false; });
    r = JSON.parse(o.d.get(RF).text); assert.equal(r.danke, false); assert.deepEqual(r.texte.map(t => t.text), ['Lecker', 'aus dem zweiten Fenster']);
    o.d.get(RF).kaputt = true; const vorher = o.d.get(RF).text;
    assert.equal(await T.reaktion(ID, x => { x.danke = true; }), false, 'nicht lesbar → nicht überschreiben'); assert.equal(o.d.get(RF).text, vorher);
    assert.match(T.toasts.at(-1), /^Nicht gespeichert: die Datei ist gerade nicht lesbar/);
  });

  await ok('Eine gesperrte Datei blendet die anderen nicht aus und wird später wieder gelesen (0.5.5)', async () => {
    const T = sitzung(), o = ordner(), ID2 = 'k-20261120-bbbbbb'; o.lege(ID + '.json', post(ID)); o.lege(ID2 + '.json', post(ID2)); T.S.tk = o;
    o.d.get(ID + '.json').kaputt = true; await T.laden(); assert.deepEqual([...T.S.kurz.map(e => e.id)], [ID2]);
    o.d.get(ID + '.json').kaputt = false; await T.laden(); assert.equal(T.S.kurz.length, 2);
    o.d.get(ID + '.json').kaputt = true; await T.laden(); assert.equal(T.S.kurz.length, 2, 'schon gelesen: bleibt stehen');
  });

  await ok('„Gesehen“ ist nur, was schon auf dem Schirm stand (0.5.5)', () => {
    const T = sitzung({ ich: 'Ben' });
    T.S.gezeigt = '2026-11-20T08:30:00.000Z'; T.giltGesehenMerken();
    const g = (id, am) => ({ id, art: 'gilt', am, von: { name: 'Nad', kuerzel: 'Nad' }, erledigt: null });
    T.S.gilt = [g('g1', '2026-11-20T08:00:00Z'), g('g2', '2026-11-20T08:45:00Z')];
    assert.deepEqual([...T.giltNeu().map(e => e.id)], ['g2'], 'g2 kam nach dem letzten Zeichnen');
  });

  await ok('Lesefenster: kurze Beiträge der letzten 62 Tage, Termine nach ihrem Tag, Übergangstag, gelöschte und fremde Dateien nicht', async () => {
    const T = sitzung();
    const datei = o => ({ kind: 'file', getFile: async () => { const t = JSON.stringify(o); return { lastModified: 1, size: t.length, text: async () => t }; } });
    const kurz = (id, extra = {}) => [id + '.json', datei({ format: 'teamkit-kurz', version: 1, id, text: 'x', bis: '2026-11-20T23:59:00', am: '2026-11-01T08:00:00Z', von: { name: 'Nadine', kuerzel: 'Nad' }, ...extra })];
    const eintraege = [kurz('k-20261120-aaaaaa'), kurz('k-20260910-bbbbbb'), kurz('k-20261117-cccccc'), kurz('k-20270310-dddddd', { termin: '2027-03-10' }),
      kurz('k-20261119-eeeeee', { geloescht: true }), ['k-20261120-ffffff.json', datei({ format: 'fremd' })], ['notiz.txt', datei({})]];
    T.S.tk = { entries: async function* (){ for (const e of eintraege) yield e; } };
    await T.laden();
    assert.deepEqual([...T.S.kurz.map(e => e.id)].sort(), ['k-20261117-cccccc', 'k-20261120-aaaaaa', 'k-20270310-dddddd']);
  });

  await ok('„Neu“ bei Gilt jetzt: nur von anderen und nach der letzten Ansicht', () => {
    const T = sitzung({ 'teamkit-gilt-gesehen': '2026-11-19T12:00:00Z', ich: 'Ben' });
    const g = (id, am, k) => ({ id, art: 'gilt', am, von: { name: k, kuerzel: k }, erledigt: null });
    T.S.gilt = [g('g1', '2026-11-20T08:00:00Z', 'Nad'), g('g2', '2026-11-18T08:00:00Z', 'Nad'), g('g3', '2026-11-20T09:00:00Z', 'Ben')];
    assert.deepEqual([...T.giltNeu().map(e => e.id)], ['g1'], 'g2 schon gesehen, g3 eigener Beitrag');
  });

  await ok('Rückmeldung: „💬 Rückmeldung ↗“ (Tooltip „Fehler oder Wunsch melden“, E8) öffnet die Rückmeldung mit TeamKit und Version; Menü „Mehr …“', () => {
    assert.match(html, /<a id="mRueck" href="\.\.\/rueckmeldung\/\?app=teamkit" target="rueckmeldung" rel="noopener" title="Fehler oder Wunsch melden">💬 Rückmeldung ↗<\/a>/);
    assert.match(html, /<details class="mehr" id="mehr"><summary class="sp-knopf mehr-text">Mehr …<\/summary>/);
    assert.match(html, /\$\('mRueck'\)\.href = '\.\.\/rueckmeldung\/\?app=teamkit&version=' \+ encodeURIComponent\(APP_VERSION\)/);
  });

  console.log(`${n} Prüfungen TeamKit-Regeln bestanden`);
})().catch(e => { console.error(e); process.exit(1); });
