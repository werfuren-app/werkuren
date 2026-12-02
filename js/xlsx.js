// Minimale xlsx-schrijver zonder bibliotheek: een zip zonder compressie met de verplichte onderdelen.
// Tekst staat als gewone tekst (nooit als formule); getallen als getal met een opmaak.
// shortcut: geen formules, kleuren of samengevoegde cellen, alleen tabellen; upgrade als dat nodig wordt.

const TABEL = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (const b of bytes) c = TABEL[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// `bestanden`: [[naam, tekst], ...] -> Uint8Array van een zip (methode "stored").
function zip(bestanden) {
  const enc = new TextEncoder();
  const nu = new Date();
  const tijd = (nu.getHours() << 11) | (nu.getMinutes() << 5) | (nu.getSeconds() >> 1);
  const datum = ((nu.getFullYear() - 1980) << 9) | ((nu.getMonth() + 1) << 5) | nu.getDate();
  const delen = [], centraal = [];
  let positie = 0;
  for (const [naam, tekst] of bestanden) {
    const n = enc.encode(naam), d = enc.encode(tekst), crc = crc32(d);
    const lokaal = new DataView(new ArrayBuffer(30));
    lokaal.setUint32(0, 0x04034b50, true);
    lokaal.setUint16(4, 20, true);                       // versie
    lokaal.setUint16(10, tijd, true);
    lokaal.setUint16(12, datum, true);
    lokaal.setUint32(14, crc, true);
    lokaal.setUint32(18, d.length, true);                // grootte na compressie (= zonder compressie)
    lokaal.setUint32(22, d.length, true);
    lokaal.setUint16(26, n.length, true);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(12, tijd, true);
    cd.setUint16(14, datum, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, d.length, true);
    cd.setUint32(24, d.length, true);
    cd.setUint16(28, n.length, true);
    cd.setUint32(42, positie, true);                     // waar het bestand in de zip begint
    delen.push(new Uint8Array(lokaal.buffer), n, d);
    centraal.push(new Uint8Array(cd.buffer), n);
    positie += 30 + n.length + d.length;
  }
  const grootteCd = centraal.reduce((som, x) => som + x.length, 0);
  const eind = new DataView(new ArrayBuffer(22));
  eind.setUint32(0, 0x06054b50, true);
  eind.setUint16(8, bestanden.length, true);
  eind.setUint16(10, bestanden.length, true);
  eind.setUint32(12, grootteCd, true);
  eind.setUint32(16, positie, true);
  const alles = [...delen, ...centraal, new Uint8Array(eind.buffer)];
  const uit = new Uint8Array(alles.reduce((som, x) => som + x.length, 0));
  let p = 0;
  for (const x of alles) { uit.set(x, p); p += x.length; }
  return uit;
}

const esc = (t) => String(t)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kol = (i) => String.fromCharCode(65 + i);          // A..Z: genoeg voor deze tabellen
const RUIM = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const KOP = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// Celopmaak voor de rijen: gewone tekst of getal, of {v, s} met een stijl.
export const vet = (v) => ({ v, s: 1 });
export const aantal = (v) => ({ v: Math.round(v * 100) / 100, s: 2 });
export const euro = (v) => ({ v: Math.round(v * 100) / 100, s: 3 });
export const vetEuro = (v) => ({ v: Math.round(v * 100) / 100, s: 4 });

function bladXml(rijen, breedtes) {
  const data = rijen.map((rij, r) => `<row r="${r + 1}">${rij.map((cel, i) => {
    if (cel == null || cel === '') return '';
    const { v, s = 0 } = typeof cel === 'object' ? cel : { v: cel };
    const ref = `${kol(i)}${r + 1}`;
    return typeof v === 'number' && Number.isFinite(v)
      ? `<c r="${ref}" s="${s}"><v>${v}</v></c>`
      : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols = breedtes.map((b, i) => `<col min="${i + 1}" max="${i + 1}" width="${b}" customWidth="1"/>`).join('');
  return `${KOP}<worksheet xmlns="${RUIM}"><cols>${cols}</cols><sheetData>${data}</sheetData></worksheet>`;
}

const STIJLEN = `${KOP}<styleSheet xmlns="${RUIM}">
<fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
<xf numFmtId="4" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
</cellXfs></styleSheet>`;

// Excel eist unieke bladnamen van hoogstens 31 tekens, zonder []:*?/\
function bladnamen(namen) {
  const gebruikt = new Set();
  return namen.map((naam) => {
    const basis = (naam.replace(/[[\]:*?/\\]/g, '-').trim() || 'Blad').slice(0, 31);
    let uit = basis, n = 2;
    while (gebruikt.has(uit.toLowerCase())) uit = `${basis.slice(0, 31 - String(n).length - 3)} (${n++})`;
    gebruikt.add(uit.toLowerCase());
    return uit;
  });
}

// `bladen`: [{ naam, rijen: [[cel, ...], ...], breedtes: [18, 40, ...] }] -> Blob van een .xlsx
export function maakXlsx(bladen) {
  const namen = bladnamen(bladen.map((b) => b.naam));
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const bestanden = [
    ['[Content_Types].xml', `${KOP}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + bladen.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + '</Types>'],
    ['_rels/.rels', `${KOP}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${KOP}<workbook xmlns="${RUIM}" xmlns:r="${rel}"><sheets>`
      + namen.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', `${KOP}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + bladen.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${bladen.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STIJLEN],
    ...bladen.map((b, i) => [`xl/worksheets/sheet${i + 1}.xml`, bladXml(b.rijen, b.breedtes)]),
  ];
  return new Blob([zip(bestanden)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
