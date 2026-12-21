(function () {
    'use strict';

    const ROSSO = '#a5362b';
    const VERDE = '#31665a';
    const GRIGIO = '#839c90';
    const PARZIALE = '#ad7652';
    // Il 2020 inizia a novembre: non è un anno completo per i confronti storici.
    const PRIMO_ANNO_COMPLETO = 2021;
    const MESI_BREVI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    const MESI_LUNGHI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
        'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

    const $ = id => document.getElementById(id);
    const oggi = new Date();
    const annoCorrente = oggi.getFullYear();
    // Mesi completi dell'anno in corso: quelli prima del mese corrente.
    const meseCorrente = oggi.getMonth();

    let dati = null;
    let richiesta = 0;
    let cella = [0, 0];
    let opzioniPronte = false;
    let trend = null;
    let trendToken = 0;

    const fmtDec = v => v.toLocaleString('it-IT', { maximumFractionDigits: 1 });
    const fmtInt = n => n === null ? '< 5' : n.toLocaleString('it-IT');
    const fmtPct = p => p === null ? 'n.d.' : fmtDec(p) + '%';
    const esc = s => String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    // Frazione c/n di una quota; c nascosto sotto soglia.
    const frazione = q => q.n === null ? 'n.d.' : (q.c === null ? '< 5' : q.c) + '/' + q.n;
    const descrizione = q => q.n === null ? 'meno di 5 persone nel gruppo'
        : q.c === null ? `meno di 5 persone su ${q.n}` : `${q.c} persone su ${q.n}`;
    const descrizioneN = n => n === null ? 'meno di 5 persone' : `${n} persone`;

    const etichettaValore = (v, misura) => {
        if (v === null) return 'n.d.';
        const segno = misura === 'diff' && v > 0 ? '+' : '';
        const unita = { pct: '%', diff: ' p.p.', ratio: '×' }[misura] || '';
        return segno + fmtDec(v) + unita;
    };

    // Valore mostrato per una quota r rispetto al riferimento rif.
    function valore(r, rif, misura) {
        if (r.p === null || rif.p === null) return null;
        if (misura === 'pct') return r.p;
        if (misura === 'count') return r.c;
        if (misura === 'diff') return r.p - rif.p;
        return rif.p ? r.p / rif.p : null;
    }

    function chiama(query, kwargs) {
        return fetch('/q', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, kwargs })
        })
            .then(r => r.json())
            .then(d => {
                if (d.error) throw new Error(d.error);
                return d;
            });
    }

    function caricaDati() {
        const token = ++richiesta;
        $('avviso').textContent = '';
        return chiama('dashboard_abitare', {
            filtri: { condizione: $('condizione').value, genere: $('genere').value, eta: $('eta').value },
            riferimento: $('riferimento').value,
            matrice: { righe: $('matriceRighe').value, colonne: $('matriceColonne').value },
            combinazioni: { prima: $('combinazioniPrima').value, seconda: $('combinazioniSeconda').value }
        }).then(risposta => {
            if (token !== richiesta) return;
            dati = risposta;
            disegna();
        }).catch(err => {
            if (token === richiesta) $('avviso').textContent = 'Dati non disponibili: ' + err.message;
        });
    }

    function disegna() {
        popolaOpzioni();
        disegnaKpi();
        disegnaBarre('ethos', dati.ethos, dati.totale, ROSSO);
        const nonCompilato = dati.ethos.find(e => e.key === 'non_compilato');
        $('ethosNota').textContent = nonCompilato
            ? `Schede senza ETHOS compilato: ${fmtInt(nonCompilato.n)}. Non equivalgono a persone con casa stabile.`
            : '';
        disegnaBarre('archivioServizi', dati.servizi_archivio, dati.totale, VERDE);
        disegnaTrend();
        disegnaTemporale();
        $('campione').textContent = `Persone con i filtri di genere ed età: ${fmtInt(dati.confronto.n)}.`;
        disegnaConfronto();
        disegnaMatrice();
        disegnaGruppo();
    }

    function popolaOpzioni() {
        if (opzioniPronte) return;
        opzioniPronte = true;
        anniDati().forEach(a => $('anno').add(new Option(a, a)));
        dati.confronto.esiti.forEach((nome, i) => $('esito').add(new Option(nome, i)));
    }

    function disegnaKpi() {
        const k = dati.kpi;
        $('kpiPersone').textContent = fmtInt(k.persone);
        $('kpiStrada').textContent = fmtInt(k.strada);
        $('kpiMonitor').textContent = fmtInt(k.monitor_abitativo);
        $('kpiBisogno').textContent = fmtInt(k.bisogno_abitativo);
    }

    function disegnaBarre(id, righe, totale, colore) {
        $(id).innerHTML = righe.map(r => {
            const larghezza = r.n === null || !totale ? 0 : 100 * r.n / totale;
            return `<div class="barra-riga"><div class="barra-etichetta"><span>${esc(r.label)}</span>` +
                `<b>${esc(fmtInt(r.n))}</b></div><div class="traccia"><div class="barra-fill" ` +
                `style="width:${larghezza}%;background:${colore}"></div></div></div>`;
        }).join('');
    }

    function anniDati() {
        const anni = new Set([String(annoCorrente)]);
        Object.values(dati.andamento).forEach(serie => Object.keys(serie).forEach(k => anni.add(k.slice(0, 4))));
        return [...anni].sort();
    }

    const riga = (periodo, v, stato) => ({ periodo, v, stato, testo: v === null ? 'meno di 5' : String(v) });

    // Anno 'tutti': somme annuali (senza i mesi sotto soglia). Un anno: i 12 mesi, assenti = 0.
    function righeTrend() {
        const serie = dati.andamento[$('serie').value];
        const anno = $('anno').value;
        if (anno === 'tutti') {
            return anniDati().map(a => {
                const v = Object.entries(serie)
                    .filter(([k, x]) => k.startsWith(a + '-') && x !== null)
                    .reduce((s, [, x]) => s + x, 0);
                return riga(a, v, a === String(annoCorrente) ? 'in corso' : 'completo');
            });
        }
        return MESI_BREVI.map((mese, i) => {
            const chiave = `${anno}-${String(i + 1).padStart(2, '0')}`;
            const v = chiave in serie ? serie[chiave] : 0;
            const stato = anno === String(annoCorrente) && i >= meseCorrente ? 'in corso' : 'completo';
            return riga(mese, v, stato);
        });
    }

    function specTrend(righe) {
        return {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            width: 'container',
            height: 220,
            data: { values: righe },
            encoding: {
                x: { field: 'periodo', type: 'ordinal', sort: null, axis: { title: null, labelAngle: 0 } }
            },
            layer: [
                {
                    mark: { type: 'bar' },
                    encoding: {
                        y: { field: 'v', type: 'quantitative', axis: { title: null } },
                        color: {
                            field: 'stato', type: 'nominal',
                            scale: { domain: ['completo', 'in corso'], range: [VERDE, PARZIALE] },
                            legend: { title: null, orient: 'top' }
                        },
                        tooltip: [
                            { field: 'periodo', type: 'nominal', title: 'Periodo' },
                            { field: 'testo', type: 'nominal', title: 'Persone' },
                            { field: 'stato', type: 'nominal', title: 'Stato' }
                        ]
                    }
                },
                {
                    transform: [{ filter: 'datum.v != null' }],
                    mark: { type: 'text', dy: -8, fontSize: 11 },
                    encoding: {
                        y: { field: 'v', type: 'quantitative' },
                        text: { field: 'testo', type: 'nominal' }
                    }
                }
            ]
        };
    }

    async function disegnaTrend() {
        const token = ++trendToken;
        if (trend) {
            trend.finalize();
            trend = null;
        }
        const el = $('trend');
        el.innerHTML = '<div class="grafico-trend"></div>';
        if (typeof vegaEmbed !== 'function') {
            el.innerHTML = '<p class="small text-danger">Grafico non disponibile: librerie Vega non caricate.</p>';
            return;
        }
        try {
            const risultato = await vegaEmbed(el.firstChild, specTrend(righeTrend()), { actions: false, renderer: 'canvas' });
            if (token !== trendToken) {
                risultato.finalize();
                return;
            }
            trend = risultato;
        } catch (err) {
            if (token === trendToken) el.textContent = 'Grafico non disponibile: ' + err.message;
        }
    }

    function disegnaTemporale() {
        const el = $('temporale');
        const anno = $('anno').value;
        const y = Number(anno);
        if (anno === 'tutti' || $('serie').value !== 'registrazione' || y <= PRIMO_ANNO_COMPLETO) {
            el.innerHTML = '<p class="small text-muted mb-0">Confronto storico disponibile solo per le nuove registrazioni degli anni dal 2022 in poi.</p>';
            return;
        }
        const mesi = y === annoCorrente ? meseCorrente : 12;
        if (mesi === 0) {
            el.innerHTML = '<p class="small text-muted mb-0">Nessun mese completo nell’anno in corso.</p>';
            return;
        }
        const serie = dati.andamento.registrazione;
        const somma = a => {
            let s = 0;
            for (let i = 0; i < mesi; i++) {
                const v = serie[`${a}-${String(i + 1).padStart(2, '0')}`];
                if (typeof v === 'number') s += v;
            }
            return s;
        };
        const attuale = somma(y);
        const precedente = somma(y - 1);
        const storici = [];
        for (let a = PRIMO_ANNO_COMPLETO; a < y; a++) storici.push(a);
        const media = storici.reduce((s, a) => s + somma(a), 0) / storici.length;
        const massimo = Math.max(1, attuale, precedente, media);
        const barra = (etichetta, v, colore) => `<div class="confronto-riga"><span>${esc(etichetta)}</span>` +
            `<div class="traccia"><div class="barra-fill" style="width:${100 * v / massimo}%;background:${colore}"></div></div>` +
            `<b>${esc(fmtDec(v))}</b></div>`;
        const variazione = (a, b) => b ? `${a >= b ? '+' : ''}${fmtDec(100 * (a - b) / b)}%` : 'n.d.';
        const periodo = mesi === 12 ? 'Gennaio–dicembre' : `Gennaio–${MESI_LUNGHI[mesi - 1]}`;
        el.innerHTML = `<hr><h3 class="h6">Rispetto allo stesso periodo</h3>` +
            `<p class="small text-muted mb-2">${esc(periodo)}${mesi < 12 ? ', mese in corso escluso perché incompleto' : ''}</p>` +
            barra(String(y), attuale, VERDE) +
            barra(String(y - 1), precedente, GRIGIO) +
            barra(storici.length === 1 ? `Media ${storici[0]}` : `Media ${storici[0]}–${y - 1}`, media, PARZIALE) +
            `<p class="mb-1"><b>${variazione(attuale, precedente)}</b> rispetto all’anno precedente · ` +
            `<b>${variazione(attuale, media)}</b> rispetto alla media</p>` +
            `<p class="small text-muted mb-0">Nuove registrazioni, non incidenza della precarietà. ` +
            `Le somme escludono i mesi con meno di 5 persone: i valori sono sottostimati.</p>`;
    }

    function disegnaConfronto() {
        const c = dati.confronto;
        const i = Number($('esito').value);
        const misura = $('misura').value;
        const rif = c.riferimento[i];
        $('benchmark').textContent = `Media del centro (filtri di genere ed età): ${fmtPct(rif.p)} · ` +
            `${descrizione(rif)}. Tutte le condizioni abitative, anche non classificate.`;

        const valori = c.classi.map(cl => valore(cl.esiti[i], rif, misura));
        const linea = { pct: rif.p, ratio: 1, diff: 0 }[misura] ?? null;
        const numerici = valori.filter(v => v !== null);
        const min = misura === 'diff' ? Math.min(-1, ...numerici) : 0;
        const max = misura === 'pct' ? 100 : Math.max(1, linea ?? 0, ...numerici);
        const pos = v => 100 * (v - min) / (max - min);
        const zero = pos(0);

        $('confronto').innerHTML = c.classi.map((cl, j) => {
            const q = cl.esiti[i];
            const v = valori[j];
            const fine = v === null ? zero : pos(v);
            const colore = q.p !== null && rif.p !== null && q.p > rif.p ? ROSSO : VERDE;
            const rifLinea = linea === null ? '' : `<span class="linea-rif" style="left:${pos(linea)}%"></span>`;
            return `<div class="confronto-riga"><span>${esc(cl.label)}</span>` +
                `<div class="traccia"><div class="barra-fill" style="left:${Math.min(zero, fine)}%;` +
                `width:${Math.abs(fine - zero)}%;background:${colore}"></div>${rifLinea}</div>` +
                `<b>${esc(etichettaValore(v, misura))} <span class="text-muted fw-normal">(${esc(frazione(q))})</span></b></div>`;
        }).join('');
    }

    function disegnaMatrice() {
        const m = dati.matrice;
        const modo = $('matriceModo').value;
        const testa = `<tr><th>${esc(m.dimensioni.righe)}</th>${m.colonne.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr>`;
        const corpo = m.righe.map((riga, j) => `<tr><th>${esc(riga.label)} ` +
            `<span class="text-muted fw-normal small">(${esc(fmtInt(riga.n))})</span></th>` +
            m.colonne.map((col, k) => {
                const q = riga.celle[k];
                const rif = col.riferimento;
                const v = valore(q, rif, modo);
                const scarto = q.p === null || rif.p === null ? 0 : q.p - rif.p;
                const alpha = 0.08 + Math.min(0.75, Math.abs(scarto) / 40 * 0.75);
                const sfondo = scarto > 0 ? `rgba(165,54,43,${alpha})` : `rgba(49,102,90,${alpha})`;
                const selezionata = j === cella[0] && k === cella[1] ? ' selezionata' : '';
                return `<td><button type="button" class="${selezionata.trim()}" data-j="${j}" data-k="${k}" ` +
                    `style="background:${sfondo}" aria-label="${esc(`${riga.label}, ${col.label}: ${descrizione(q)}`)}">` +
                    `${esc(etichettaValore(v, modo))}</button></td>`;
            }).join('') + '</tr>').join('');
        $('matrice').innerHTML = `<table class="matrice"><thead>${testa}</thead><tbody>${corpo}</tbody></table>`;
        spiegaCella();
    }

    function spiegaCella() {
        const m = dati.matrice;
        const [j, k] = cella;
        const riga = m.righe[j];
        const col = m.colonne[k];
        if (!riga || !col) {
            $('matriceNota').textContent = '';
            return;
        }
        const q = riga.celle[k];
        const rif = col.riferimento;
        const scarto = q.p === null || rif.p === null ? null : q.p - rif.p;
        const rifTesto = fmtPct(rif.p);
        $('matriceNota').textContent = `${riga.label}, ${col.label.toLowerCase()}: ${descrizione(q)}. ` +
            `${m.riferimentoEtichetta}: ${rifTesto}${rifTesto.endsWith('.') ? ' ' : '. '}` +
            (scarto === null ? 'Scarto non disponibile: dati sotto soglia.'
                : `Scarto: ${scarto > 0 ? '+' : ''}${fmtDec(scarto)} punti percentuali.`);
    }

    function disegnaBlocco(id, righe) {
        $(id).innerHTML = righe.map(r => {
            const o = r.osservato;
            const f = r.riferimento;
            const linea = (nome, q, colore) => `<div class="coppia-linea"><span>${esc(nome)}</span>` +
                `<div class="traccia"><div class="barra-fill" style="width:${q.p ?? 0}%;background:${colore}"></div></div>` +
                `<b>${esc(fmtPct(q.p))} (${esc(frazione(q))})</b></div>`;
            const d = o.p === null || f.p === null ? null : o.p - f.p;
            const dettaglio = d === null ? 'Confronto non disponibile: dati sotto soglia'
                : `${d > 0 ? '+' : ''}${fmtDec(d)} punti percentuali` +
                (f.p > 0 ? ` · ${fmtDec(o.p / f.p)} volte il riferimento` : '');
            return `<div class="mb-3"><div class="small fw-semibold">${esc(r.label)}</div>` +
                linea('Osservato', o, ROSSO) + linea('Riferimento', f, GRIGIO) +
                `<div class="small text-muted">${esc(dettaglio)}</div></div>`;
        }).join('');
    }

    function disegnaGruppo() {
        const g = dati.gruppo;
        $('riepilogoGruppo').textContent = `Gruppo osservato: ${g.osservato.etichetta} (${descrizioneN(g.osservato.n)}) · ` +
            `Riferimento: ${g.riferimento.etichetta} (${descrizioneN(g.riferimento.n)}).`;
        disegnaBlocco('lavoro', g.lavoro);
        disegnaBlocco('lavoroInverso', g.lavoro_inverso);
        disegnaBlocco('diritti', g.diritti);
        disegnaBlocco('salute', g.salute);
        disegnaBlocco('carico', g.carico);
        disegnaBlocco('bisogni', g.bisogni);
        disegnaBlocco('coppie', g.coppie);
        disegnaBlocco('ripetute', g.ripetute);
        disegnaBlocco('incrociServizi', g.servizi);
    }

    const conDati = fn => () => { if (dati) fn(); };

    ['condizione', 'genere', 'eta', 'riferimento'].forEach(id => $(id).addEventListener('change', caricaDati));
    ['esito', 'misura'].forEach(id => $(id).addEventListener('change', conDati(disegnaConfronto)));
    $('matriceModo').addEventListener('change', conDati(disegnaMatrice));
    ['matriceRighe', 'matriceColonne'].forEach(id => $(id).addEventListener('change', () => {
        cella = [0, 0];
        caricaDati();
    }));
    ['combinazioniPrima', 'combinazioniSeconda'].forEach(id => $(id).addEventListener('change', caricaDati));
    ['anno', 'serie'].forEach(id => $(id).addEventListener('change', conDati(() => {
        disegnaTrend();
        disegnaTemporale();
    })));
    $('matrice').addEventListener('click', e => {
        const b = e.target.closest('button[data-j]');
        if (!b) return;
        cella = [Number(b.dataset.j), Number(b.dataset.k)];
        disegnaMatrice();
    });
    $('reset').addEventListener('click', () => {
        $('condizione').value = 'all';
        $('genere').value = 'all';
        $('eta').value = 'all';
        $('riferimento').value = 'media';
        $('esito').value = '0';
        $('misura').value = 'pct';
        $('matriceModo').value = 'ratio';
        $('matriceRighe').value = 'condizione';
        $('matriceColonne').value = 'bisogni';
        $('combinazioniPrima').value = 'bisogni';
        $('combinazioniSeconda').value = 'bisogni';
        cella = [0, 0];
        caricaDati();
    });

    caricaDati();
})();
