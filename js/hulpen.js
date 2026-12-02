// Kleine hulpjes voor het scherm: elementen maken, bladen, vragen en meldingen.

// Maakt een element. Tekst wordt altijd als tekst toegevoegd, nooit als HTML.
export function h(tag, attrs, ...kinderen) {
  const e = document.createElement(tag);
  let waarde;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'value') waarde = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kind of kinderen.flat(Infinity)) {
    if (kind == null || kind === false) continue;
    e.append(kind.nodeType ? kind : String(kind));
  }
  if (waarde !== undefined) e.value = waarde;   // na de kinderen, zodat het ook bij <select> werkt
  return e;
}

// Rij met keuzeknoppen waarvan er één actief is. `opties`: [[waarde, tekst], ...].
export function keuze(opties, huidig, bijKeuze) {
  const knoppen = opties.map(([waarde, tekst]) => h('button', {
    type: 'button', 'aria-pressed': String(waarde === huidig),
    onclick: () => {
      knoppen.forEach((k) => k.setAttribute('aria-pressed', String(k === knop(waarde))));
      bijKeuze(waarde);
    },
  }, tekst));
  const knop = (waarde) => knoppen[opties.findIndex(([w]) => w === waarde)];
  return h('div', { class: 'keuze', style: `grid-template-columns: repeat(${opties.length}, 1fr)` }, knoppen);
}

export function veld(label, invoer, hulp) {
  return h('label', { class: 'veld' }, h('span', null, label), invoer, hulp && h('small', null, hulp));
}

const blad = () => document.getElementById('blad');
export function openBlad(...inhoud) {
  blad().replaceChildren(...inhoud);
  if (!blad().open) blad().showModal();
}
export const sluitBlad = () => blad().close();
export const dialoogOpen = () => !!document.querySelector('dialog[open]');

// Stelt een ja/nee-vraag met grote knoppen. Geeft true bij ja.
export function vraag(tekst, jaTekst, { gevaar = false } = {}) {
  const d = document.getElementById('vraag');
  return new Promise((klaar) => {
    const kies = (antwoord) => { d.close(); klaar(antwoord); };
    d.replaceChildren(
      h('p', null, tekst),
      h('div', { class: 'knoppen' },
        h('button', { class: 'knop', type: 'button', onclick: () => kies(false) }, 'Annuleer'),
        h('button', { class: `knop ${gevaar ? 'stop' : 'donker'}`, type: 'button', onclick: () => kies(true) }, jaTekst)),
    );
    d.oncancel = () => klaar(false);
    d.showModal();
  });
}

// Maakt van een async-functie er een die niet twee keer tegelijk kan lopen (dubbel tikken).
// Een formulier-event wordt altijd tegengehouden, ook als de aanroep genegeerd wordt.
export function eenTegelijk(fn) {
  let bezig = false;
  return async (...args) => {
    args[0]?.preventDefault?.();
    if (bezig) return undefined;
    bezig = true;
    try { return await fn(...args); } finally { bezig = false; }
  };
}

// Klein camionette-icoon, in de tekstkleur.
export function camionetteIcoon() {
  const s = document.createElement('span');
  s.className = 'cam-icoon';
  s.setAttribute('aria-label', 'Camionette');
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3.2v2.8h-7"/><circle cx="6.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/></svg>';
  return s;
}

// Bewaart een bestand. Op de iPhone werkt een gewone download niet in een beginscherm-app: daar gaat het via het deelblad.
export async function deelBestand(naam, type, delen, titel) {
  const bestand = new File(delen, naam, { type });
  if (navigator.canShare?.({ files: [bestand] })) {
    try { await navigator.share({ files: [bestand], title: titel }); } catch { /* geannuleerd */ }
    return;
  }
  const link = h('a', { href: URL.createObjectURL(bestand), download: naam });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

let toastTimer;
export function toast(tekst) {
  const t = document.getElementById('toast');
  t.textContent = tekst;
  t.classList.add('zichtbaar');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('zichtbaar'), 3500);
}

// Kopieert tekst naar het klembord, met een terugval voor oudere browsers.
export async function kopieer(tekst) {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }, tekst);
    document.body.append(ta);
    ta.select();
    const gelukt = document.execCommand('copy');
    ta.remove();
    return gelukt;
  }
}
