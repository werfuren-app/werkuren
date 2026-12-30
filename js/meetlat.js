// De uren bovenaan elk scherm: productief en onproductief (op Vandaag ook pauze), met een meetlat eronder.
import { h } from './hulpen.js';
import { fmtUmm } from './formaat.js';
import { SOORT } from './blokrij.js';

const STAPPEN = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

// Kiest een schaal met hoogstens tien vakken. Een gewone werkdag past altijd op de lat (minstens 8 uur).
export function schaal(minuten) {
  const uren = Math.max(8, minuten / 60);
  const stap = STAPPEN.find((s) => uren / s <= 10) ?? Math.ceil(uren / 10);
  return { stap, vakken: Math.ceil(uren / stap) };
}

function teller(soort, min, actief) {
  return h('div', { class: `teller ${soort}${actief ? ' actief' : ''}` }, h('p', null, SOORT[soort]), h('b', null, fmtUmm(min)));
}

// `uren`: { label, prodMin, onprodMin, pauzeMin, actief }; zonder pauzeMin staat er geen pauze; actief = de soort die nu loopt.
export function urenBalk({ label, prodMin, onprodMin, pauzeMin = null, actief }) {
  const { stap, vakken } = schaal(prodMin + onprodMin + (pauzeMin ?? 0));
  const breedte = (min) => `width:${(min / (stap * vakken * 60)) * 100}%`;
  const metPauze = pauzeMin != null;
  return [
    h('p', { class: 'uren-label' }, label),
    h('div', { class: `tellers${metPauze ? ' drie' : ''}` },
      teller('productief', prodMin, actief === 'productief'), teller('onproductief', onprodMin, actief === 'onproductief'),
      metPauze && teller('pauze', pauzeMin, actief === 'pauze')),
    h('div', { class: 'meetlat', 'aria-hidden': 'true', style: `--vakken:${vakken}` },
      h('div', { class: 'maat' }, h('i', { class: 'productief', style: breedte(prodMin) }), h('i', { class: 'onproductief', style: breedte(onprodMin) }),
        metPauze && h('i', { class: 'pauze', style: breedte(pauzeMin) })),
      h('div', { class: 'streepjes' }),
      h('div', { class: 'cijfers' }, Array.from({ length: vakken }, (_, i) => h('span', null, String((i + 1) * stap))))),
  ];
}
