// Excel-export van gesloten facturen, rechtstreeks in de app (werkt ook offline).
// Per factuur een blad met de Dexxter-lijnen en de dagen; bij meer dan één factuur ook een blad Overzicht.
import { toast, deelBestand } from './hulpen.js';
import { data, klant } from './staat.js';
import { factuurTotaal, perDag, totalen, camionetteTotaal } from './rekenen.js';
import { fmtDatum, periodeTekst, vandaagStr, FACTUURLIJN } from './formaat.js';
import { maakXlsx, vet, aantal, euro, vetEuro } from './xlsx.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const regsVan = (f) => data.registraties.filter((r) => r.factuur_id === f.id);
const veiligeNaam = (t) => String(t).replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'export';

function factuurBlad(f) {
  const regs = regsVan(f);
  const t = factuurTotaal(regs, f);
  const btw = f.btw_verlegd ? 'verlegd' : `${Number(f.btw_pct) || 0} %`;
  const periode = periodeTekst(f.periode_van, f.periode_tot);
  const titel = f.nummer ? `Factuur ${f.nummer}` : 'Factuur zonder nummer';
  const rijen = [
    [vet(titel)],
    ['Klant', klant(f.klant_id)?.naam ?? ''],
    ['Periode', periode],
    ['Btw', btw],
    [],
    [vet('Omschrijving'), vet('Aantal'), vet('Eenheid'), vet('Prijs excl. btw'), vet('Totaal excl. btw')],
    ...t.lijnen.map((l) => [`${FACTUURLIJN[l.soort]} ${periode}`, aantal(l.aantalHonderdsten / 100),
      l.soort === 'km' ? 'km' : 'uur', euro(l.prijsCent / 100), euro(l.bedragCent / 100)]),
    ['', '', '', vet('Totaal excl. btw'), vetEuro(t.exclCent / 100)],
    ['', '', '', f.btw_verlegd ? 'Btw verlegd' : `Btw ${btw}`, euro(t.btwCent / 100)],
    ['', '', '', vet('Totaal incl. btw'), vetEuro(t.inclCent / 100)],
    [],
    [vet('Dagen')],
    [vet('Datum'), vet('Productief (u)'), vet('Onproductief (u)'), vet('Camionette (u)'), vet('Gereden km')],
    ...perDag(regs).map(({ datum, blokken }) => {
      const w = totalen(blokken), c = camionetteTotaal(blokken);
      return [fmtDatum(datum), aantal(w.prodMin / 60), aantal(w.onprodMin / 60), aantal(c.min / 60), c.km];
    }),
  ];
  return { naam: f.nummer ? titel : `Factuur ${f.volgnr}`, rijen, breedtes: [40, 16, 18, 18, 18] };
}

function overzichtBlad(facturen, k) {
  const sommen = facturen.map((f) => ({ f, t: factuurTotaal(regsVan(f), f) }));
  const som = (veld) => sommen.reduce((a, x) => a + x.t[veld], 0) / 100;
  return {
    naam: 'Overzicht',
    breedtes: [24, 28, 16, 16, 16],
    rijen: [
      [vet(`Gesloten facturen ${k.naam}`)],
      [],
      [vet('Factuur'), vet('Periode'), vet('Excl. btw'), vet('Btw'), vet('Incl. btw')],
      ...sommen.map(({ f, t }) => [f.nummer || 'zonder nummer', periodeTekst(f.periode_van, f.periode_tot),
        euro(t.exclCent / 100), euro(t.btwCent / 100), euro(t.inclCent / 100)]),
      [vet('Totaal'), '', vetEuro(som('exclCent')), vetEuro(som('btwCent')), vetEuro(som('inclCent'))],
    ],
  };
}

// Maakt één Excel-bestand van de gegeven facturen en biedt het aan om op te slaan of te delen.
export async function exporteerFacturen(facturen, k) {
  try {
    const rij = [...facturen].sort((a, b) => a.periode_tot.localeCompare(b.periode_tot) || (a.volgnr || 0) - (b.volgnr || 0));
    const bladen = [...(rij.length > 1 ? [overzichtBlad(rij, k)] : []), ...rij.map(factuurBlad)];
    const naam = rij.length === 1
      ? `Factuur_${veiligeNaam(rij[0].nummer || rij[0].volgnr)}.xlsx`
      : `Facturen_${veiligeNaam(k.naam)}_${vandaagStr()}.xlsx`;
    await deelBestand(naam, XLSX, [maakXlsx(bladen)], 'Werkuren facturen');
  } catch (fout) {
    console.error(fout);
    toast('Het Excel-bestand maken lukte niet.');
  }
}
