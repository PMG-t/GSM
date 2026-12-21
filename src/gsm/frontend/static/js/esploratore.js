(() => {
    'use strict';

    const CHIAVE_STORAGE = 'lab-dashboard';
    const COLORE = '#31665a';
    const COLORE_CONFRONTO = '#bb7257';
    const COLORE_MEDIA = '#a5362b';
    const ETICHETTA_CORRENTE = 'Periodo selezionato';
    const ETICHETTA_PRECEDENTE = 'Stesso periodo, anno precedente';

    const UNITA = { persone: 'Persone', servizi: 'Voci di servizio', bisogni: 'Voci di bisogno', monitor: 'Note di monitoraggio' };
    const TIPI = {
        bar: 'Barre', stack: 'Impilate', stack100: 'Barre al 100%', line: 'Linea', combo: 'Barre + linea',
        pie: 'Anello', heatmap: 'Heatmap', hist: 'Istogramma', box: 'Box plot', scatter: 'Dispersione',
        table: 'Tabella', kpi: 'Numero'
    };
    const MISURE = { count: 'Conteggio', unique: 'Persone distinte', pct: 'Percentuale (%)', sum: 'Somma', mean: 'Media' };
    const HEAT = {
        count: 'Persone distinte',
        records: 'Record',
        pct: '% delle persone della riga',
        diff: 'Scarto dalla quota complessiva',
        ratio: 'Rapporto rispetto alla quota complessiva'
    };
    const HEAT_NOTE = {
        count: 'Persone distinte per cella',
        records: 'Record per cella',
        pct: 'Percentuale delle persone distinte della riga',
        diff: 'Scarto, in punti percentuali, dalla quota complessiva della colonna',
        ratio: 'Rapporto rispetto alla quota complessiva della colonna (1 = pari al riferimento)'
    };
    const CONFRONTI = { none: 'Nessuno', average: 'Media dei gruppi', previous: 'Stesso periodo dell’anno precedente' };
    const MISURE_NUMERICHE = ['sum', 'mean'];
    const CAMPI_NUMERICI = ['eta', 'nserv', 'nbis'];
    const GRANE = { month: 'Mese', quarter: 'Trimestre', year: 'Anno' };
    const TIPI_CON_SPLIT = ['stack', 'stack100', 'heatmap', 'scatter'];
    const VEGA_TIPI = Object.keys(TIPI).filter(k => k !== 'table' && k !== 'kpi');
    const TIPI_SENZA_SPLIT = ['kpi', 'pie', 'hist', 'box', 'combo'];
    const OPERATORI = {
        categorico: [['eq', 'è uguale a'], ['ne', 'è diverso da'], ['contains', 'contiene']],
        numerico: [['eq', '='], ['ne', '≠'], ['gte', '≥'], ['lte', '≤']],
        data: [['gte', 'dal'], ['lte', 'fino al (incluso)']]
    };

    const $ = id => document.getElementById(id);
    const fmt = n => n.toLocaleString('it-IT');
    const testo = (n, pct = false) => (n === null || n === undefined) ? '< 5' : fmt(n) + (pct ? '%' : '');
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const nuovoId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const valido = (valore, ammessi, predefinito) => ammessi.includes(valore) ? valore : predefinito;

    const griglia = $('griglia');
    const fileImporta = $('fileImporta');

    let campiCache = {};       // unità -> campi con valori ammessi
    let globali = [];          // filtri globali (solo campi di persona)
    let grafici = [];          // configurazioni dei grafici
    let contatore = 0;
    const richieste = new Map();   // id -> token dell'ultima richiesta
    const viste = new Map();       // id -> promessa di vegaEmbed (per finalize)
    const specs = new Map();       // id -> specifica Vega-Lite dell'ultimo disegno (per l'esportazione)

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

    function caricaCampi(unita) {
        if (campiCache[unita]) return Promise.resolve(campiCache[unita]);
        return chiama('esplora_campi', { unita }).then(d => {
            campiCache[unita] = d.campi;
            return d.campi;
        });
    }

    function preparaCampi() {
        const unita = [...new Set(['persone', ...grafici.map(c => c.unita)])];
        return Promise.all(unita.map(caricaCampi));
    }

    const campiDi = unita => campiCache[unita] || [];
    const campoDi = (unita, chiave) => campiDi(unita).find(c => c.key === chiave);
    const etichettaCampo = (unita, chiave) => campoDi(unita, chiave)?.label || chiave || '';
    const cardDaElemento = el => {
        const radice = el.closest('[data-grafico]');
        return radice ? grafici.find(c => c.id === radice.dataset.grafico) : null;
    };

    function misuraLabel(c) {
        if (c.tipo === 'heatmap') return HEAT[c.heat];
        if (MISURE_NUMERICHE.includes(c.metrica)) {
            return `${MISURE[c.metrica]} di ${etichettaCampo('persone', c.num)}`;
        }
        return MISURE[c.metrica] || c.metrica;
    }

    function titoloAuto(c) {
        return c.tipo === 'kpi' ? misuraLabel(c) : `${TIPI[c.tipo]} · ${etichettaCampo(c.unita, c.x)}`;
    }

    function descrizione(c) {
        const parti = [UNITA[c.unita]];
        if (c.tipo === 'scatter') {
            parti.push(`X: ${etichettaCampo(c.unita, c.x)}`, `Y: ${etichettaCampo(c.unita, c.split)}`);
        } else if (c.tipo === 'box') {
            parti.push(`${etichettaCampo('persone', c.num)} per ${etichettaCampo(c.unita, c.x)}`);
        } else {
            parti.push(misuraLabel(c));
            if (c.tipo !== 'kpi' && c.x) parti.push(`per ${etichettaCampo(c.unita, c.x)}`);
            if (c.split && c.tipo !== 'heatmap') parti.push(`suddiviso per ${etichettaCampo(c.unita, c.split)}`);
            if (c.split && c.tipo === 'heatmap') parti.push(`righe: ${etichettaCampo(c.unita, c.split)}`);
        }
        if (c.confronto !== 'none') parti.push(`confronto: ${CONFRONTI[c.confronto].toLowerCase()}`);
        if (c.filtri.length) parti.push(`${c.filtri.length} ${c.filtri.length === 1 ? 'filtro' : 'filtri'}`);
        return parti.join(' · ');
    }

    // --- regole di coerenza della configurazione (le stesse del server) ---------

    function misureAmmesse(c) {
        if (c.tipo === 'stack100') return ['count', 'unique', 'sum'];
        if (c.tipo === 'hist') return ['count', 'unique'];
        if (c.tipo === 'scatter') return ['unique'];
        return Object.keys(MISURE);
    }

    function opzioniX(c) {
        const campi = campiDi(c.unita);
        if (c.tipo === 'hist' || c.tipo === 'scatter') return campi.filter(f => f.tipo === 'numerico');
        if (c.tipo === 'combo') return campi.filter(f => f.tipo === 'data');
        if (c.tipo === 'line') return campi.filter(f => f.tipo !== 'categorico');
        return campi;
    }

    function confrontoPrevioPossibile(c) {
        return (c.tipo === 'line' || c.tipo === 'combo') && !c.split && c.metrica !== 'pct'
            && campoDi(c.unita, c.x)?.tipo === 'data';
    }

    function opzioniConfronto(c) {
        const previous = confrontoPrevioPossibile(c);
        const voci = k => [k, CONFRONTI[k]];
        if (c.tipo === 'bar') return [voci('none'), voci('average')];
        if (c.tipo === 'line') return [voci('none'), voci('average'), ...(previous ? [voci('previous')] : [])];
        if (c.tipo === 'combo') return [voci('none'), ...(previous ? [voci('previous')] : []), voci('average')];
        return [voci('none')];
    }

    function xPreferita(c, xs) {
        const preferiti = (c.tipo === 'combo' || c.tipo === 'line') ? ['data_aggiornamento', 'data_inserimento', 'eta']
            : (c.tipo === 'hist' || c.tipo === 'scatter') ? ['eta'] : ['condizione_classe'];
        const chiave = preferiti.find(k => xs.some(f => f.key === k));
        return chiave || xs[0]?.key || '';
    }

    function splitPredefinito(c, ammessi) {
        const altri = ammessi.filter(f => f.key !== c.x);
        const preferiti = c.tipo === 'scatter' ? ['nserv', 'nbis', 'eta'] : ['genere', 'lavoro', 'fascia_eta'];
        const chiave = preferiti.find(k => altri.some(f => f.key === k));
        return chiave || altri.find(f => f.tipo === 'categorico' || c.tipo === 'scatter')?.key || null;
    }

    function adatta(c) {
        const campi = campiDi(c.unita);
        if (!campi.length) return c;
        c.filtri = c.filtri.filter(f => campi.some(k => k.key === f.field));
        if (c.tipo !== 'kpi') {
            const xs = opzioniX(c);
            if (!xs.some(f => f.key === c.x)) c.x = xPreferita(c, xs);
        }
        if (TIPI_SENZA_SPLIT.includes(c.tipo)) {
            c.split = null;
        } else {
            const ammessi = c.tipo === 'scatter' ? campi.filter(f => f.tipo === 'numerico') : campi;
            const ok = c.split && c.split !== c.x && ammessi.some(f => f.key === c.split);
            if (!ok) c.split = TIPI_CON_SPLIT.includes(c.tipo) ? splitPredefinito(c, ammessi) : null;
        }
        const misure = misureAmmesse(c);
        if (!misure.includes(c.metrica)) c.metrica = misure.includes('unique') ? 'unique' : misure[0];
        if (!opzioniConfronto(c).some(([k]) => k === c.confronto)) c.confronto = 'none';
        return c;
    }

    // --- stato -------------------------------------------------------------------

    function normalizzaFiltri(lista) {
        if (!Array.isArray(lista)) return [];
        return lista
            .filter(f => f && typeof f === 'object')
            .map(f => ({ field: String(f.field || ''), op: String(f.op || ''), value: String(f.value ?? '') }));
    }

    function normalizzaGrafico(c) {
        const tipo = valido(c.tipo, Object.keys(TIPI), 'bar');
        const cfg = {
            id: /^[\w-]+$/.test(String(c.id || '')) ? String(c.id) : nuovoId(),
            unita: valido(c.unita, Object.keys(UNITA), 'persone'),
            tipo,
            x: String(c.x || ''),
            metrica: valido(c.metrica, Object.keys(MISURE), 'unique'),
            num: valido(c.num, CAMPI_NUMERICI, 'eta'),
            split: c.split ? String(c.split) : null,
            grana: valido(c.grana, Object.keys(GRANE), 'month'),
            confronto: valido(c.confronto, Object.keys(CONFRONTI), 'none'),
            heat: valido(c.heat, Object.keys(HEAT), 'count'),
            wide: !!c.wide,
            filtri: normalizzaFiltri(c.filtri)
        };
        cfg.titolo = String(c.titolo || '').trim().slice(0, 120) || `${TIPI[tipo]} · ${cfg.x}`;
        return cfg;
    }

    function esempi() {
        return [
            { titolo: 'Persone per condizione abitativa', tipo: 'bar', x: 'condizione_classe' },
            { titolo: 'Persone per genere e fascia di età', tipo: 'stack', x: 'fascia_eta', split: 'genere' },
            { titolo: 'Composizione per genere in ogni fascia di età', tipo: 'stack100', x: 'fascia_eta', split: 'genere' },
            { titolo: 'Persone registrate per mese', tipo: 'line', x: 'data_inserimento', confronto: 'previous' },
            { titolo: 'Aggiornamenti dei servizi: valore e anno precedente', unita: 'servizi', tipo: 'combo', x: 'data_aggiornamento', metrica: 'count', confronto: 'previous', wide: true },
            { titolo: 'Servizi per condizione abitativa (% nella riga)', unita: 'servizi', tipo: 'heatmap', x: 'servizio', split: 'condizione_classe', heat: 'pct', wide: true },
            { titolo: 'Distribuzione per età', tipo: 'hist', x: 'eta', metrica: 'unique' },
            { titolo: 'Età per condizione abitativa', tipo: 'box', x: 'condizione_classe', num: 'eta' },
            { titolo: 'Servizi e bisogni per persona', tipo: 'scatter', x: 'nserv', split: 'nbis' },
            { titolo: 'Persone distinte', tipo: 'kpi', metrica: 'unique' }
        ].map(normalizzaGrafico);
    }

    function salva() {
        localStorage.setItem(CHIAVE_STORAGE, JSON.stringify({ versione: 2, globali, grafici }));
        $('riepilogo').textContent = `${grafici.length} ${grafici.length === 1 ? 'grafico' : 'grafici'}`
            + (globali.length ? ` · ${globali.length} ${globali.length === 1 ? 'filtro globale' : 'filtri globali'}` : '');
    }

    function caricaStato() {
        let stato = null;
        try {
            stato = JSON.parse(localStorage.getItem(CHIAVE_STORAGE) || 'null');
        } catch (err) {
            stato = null;
        }
        if (stato && Array.isArray(stato.grafici)) {
            globali = normalizzaFiltri(stato.globali);
            grafici = stato.grafici.map(normalizzaGrafico);
        } else {
            globali = [];
            grafici = [];
        }
    }

    // --- filtri ------------------------------------------------------------------

    function rigaFiltro(f, i, campi, prefisso) {
        const campo = campi.find(c => c.key === f.field) || campi[0];
        if (!campo) return '';
        if (campo.key !== f.field) Object.assign(f, { field: campo.key, op: OPERATORI[campo.tipo][0][0], value: '' });
        const ops = OPERATORI[campo.tipo];
        if (!ops.some(([k]) => k === f.op)) f.op = ops[0][0];

        const opzioniCampo = campi.map(c => `<option value="${esc(c.key)}"${c.key === campo.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('');
        const opzioniOp = ops.map(([k, l]) => `<option value="${k}"${k === f.op ? ' selected' : ''}>${l}</option>`).join('');
        const idLista = `${prefisso}-dl-${i}`;
        let input;
        if (campo.tipo === 'categorico') {
            input = `<input type="text" class="form-control form-control-sm" list="${idLista}" data-k="value" value="${esc(f.value)}" placeholder="Valore">
                <datalist id="${idLista}">${(campo.valori || []).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
        } else {
            const tipoInput = campo.tipo === 'data' ? 'date' : 'number';
            input = `<input type="${tipoInput}" ${campo.tipo === 'numerico' ? 'step="any"' : ''} class="form-control form-control-sm" data-k="value" value="${esc(f.value)}">`;
        }
        return `<div class="row g-1 align-items-center mb-1" data-filtro="${i}">
            <div class="col-4"><select class="form-select form-select-sm" data-k="field" aria-label="Campo del filtro">${opzioniCampo}</select></div>
            <div class="col-3"><select class="form-select form-select-sm" data-k="op" aria-label="Operatore">${opzioniOp}</select></div>
            <div class="col-4">${input}</div>
            <div class="col-1 text-end"><button type="button" class="btn btn-sm btn-outline-danger" data-k="del" aria-label="Rimuovi filtro">×</button></div>
        </div>`;
    }

    function filtriHtml(lista, campi, prefisso) {
        return lista.map((f, i) => rigaFiltro(f, i, campi, prefisso)).join('');
    }

    function nuovoFiltro(campi) {
        const campo = campi[0];
        return { field: campo?.key || '', op: OPERATORI[campo?.tipo || 'categorico'][0][0], value: '' };
    }

    // Eventi dei filtri per un contenitore: `lista` e `campi` ricevono la riga del filtro modificata.
    function collegaFiltri({ contenitore, lista, campi, onValore, onStruttura }) {
        contenitore.addEventListener('change', e => {
            const riga = e.target.closest('[data-filtro]');
            const k = e.target.dataset.k;
            if (!riga || !k) return;
            const f = lista(riga)[Number(riga.dataset.filtro)];
            if (!f) return;
            if (k === 'field') {
                const campo = campi(riga).find(c => c.key === e.target.value);
                Object.assign(f, { field: e.target.value, op: OPERATORI[campo?.tipo || 'categorico'][0][0], value: '' });
                onStruttura(riga);
            } else if (k === 'op') {
                f.op = e.target.value;
                onValore(riga);
            } else if (k === 'value') {
                f.value = e.target.value;
                onValore(riga);
            }
        });
        contenitore.addEventListener('click', e => {
            const bottone = e.target.closest('[data-k="del"]');
            const riga = bottone && bottone.closest('[data-filtro]');
            if (!riga) return;
            lista(riga).splice(Number(riga.dataset.filtro), 1);
            onStruttura(riga);
        });
    }

    function disegnaFiltriGlobali() {
        $('gFiltri').innerHTML = filtriHtml(globali, campiDi('persone'), 'gl');
    }

    collegaFiltri({
        contenitore: $('gFiltri'),
        lista: () => globali,
        campi: () => campiDi('persone'),
        onValore: () => { salva(); renderGriglia(); },
        onStruttura: () => { disegnaFiltriGlobali(); salva(); renderGriglia(); }
    });

    collegaFiltri({
        contenitore: griglia,
        lista: riga => cardDaElemento(riga).filtri,
        campi: riga => campiDi(cardDaElemento(riga).unita),
        onValore: riga => { salva(); caricaGrafico(cardDaElemento(riga)); },
        onStruttura: riga => { const c = cardDaElemento(riga); salva(); ridisegnaCard(c.id); }
    });

    // --- scheda del grafico ------------------------------------------------------

    const coppieCampi = lista => lista.map(f => [f.key, f.label]);
    const opzioni = (coppie, valore) => coppie
        .map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(valore) ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const selettore = (chiave, coppie, valore, etichetta) =>
        `<select class="form-select form-select-sm flex-fill" data-c="${chiave}" aria-label="${esc(etichetta || chiave)}">${opzioni(coppie, valore)}</select>`;

    function assiYHtml(c) {
        const campi = campiDi(c.unita);
        const numerici = CAMPI_NUMERICI.map(k => [k, etichettaCampo('persone', k)]);
        if (c.tipo === 'heatmap') {
            return ['Asse Y · righe', selettore('split', coppieCampi(campi.filter(f => f.key !== c.x)), c.split, 'Righe')];
        }
        if (c.tipo === 'scatter') {
            const ammessi = campi.filter(f => f.tipo === 'numerico' && f.key !== c.x);
            return ['Asse Y · valore', selettore('split', coppieCampi(ammessi), c.split, 'Asse Y')];
        }
        if (c.tipo === 'box') return ['Asse Y · valore', selettore('num', numerici, c.num, 'Campo numerico')];
        let html = selettore('metrica', misureAmmesse(c).map(k => [k, MISURE[k]]), c.metrica, 'Misura');
        if (MISURE_NUMERICHE.includes(c.metrica)) html += selettore('num', numerici, c.num, 'Campo numerico');
        return [c.tipo === 'hist' ? 'Asse Y · conteggio' : 'Asse Y · misura', html];
    }

    function assiXHtml(c) {
        if (c.tipo === 'kpi') return '';
        const data = campoDi(c.unita, c.x)?.tipo === 'data' || (c.tipo !== 'scatter' && campoDi(c.unita, c.split)?.tipo === 'data');
        return `<div class="lab-asse lab-asse-x solo-modifica">
            <label>Asse X · raggruppa per</label>
            <div class="d-flex flex-wrap gap-1">
                ${selettore('x', coppieCampi(opzioniX(c)), c.x, 'Asse X')}
                ${data ? selettore('grana', Object.entries(GRANE), c.grana, 'Granularità') : ''}
            </div>
        </div>`;
    }

    function contestoHtml(c) {
        const campi = campiDi(c.unita);
        let etichetta, controllo;
        if (c.tipo === 'heatmap') {
            etichetta = 'Intensità del colore';
            controllo = selettore('heat', Object.entries(HEAT), c.heat, 'Intensità del colore');
        } else if (c.tipo === 'combo') {
            etichetta = 'Linea di confronto';
            controllo = selettore('confronto', opzioniConfronto(c), c.confronto, 'Linea di confronto');
        } else if (['kpi', 'pie', 'hist', 'box', 'scatter'].includes(c.tipo)) {
            return '';
        } else {
            const coppie = [...(TIPI_CON_SPLIT.includes(c.tipo) ? [] : [['', 'Nessuna']]), ...coppieCampi(campi.filter(f => f.key !== c.x))];
            etichetta = 'Colore / suddivisione';
            controllo = selettore('split', coppie, c.split || '', 'Suddivisione');
        }
        return `<div class="solo-modifica d-flex flex-wrap align-items-center gap-2">
            <small class="text-muted">${etichetta}</small><div class="d-flex" style="min-width: 220px;">${controllo}</div>
        </div>`;
    }

    function cardHtml(c) {
        const [etichettaY, controlliY] = assiYHtml(c);
        const tipi = Object.entries(TIPI)
            .map(([k, l]) => `<button type="button" class="btn btn-outline-secondary btn-sm${c.tipo === k ? ' active' : ''}" data-tipo="${k}" aria-pressed="${c.tipo === k}">${l}</button>`)
            .join('');
        const confronti = opzioniConfronto(c);
        const dettagli = (c.tipo === 'bar' || c.tipo === 'line') ? `
            <details class="solo-modifica">
                <summary class="small text-muted">Confronti e opzioni avanzate</summary>
                <div class="d-flex flex-wrap align-items-center gap-2 mt-1">
                    <small class="text-muted">Riferimento</small>
                    <div class="d-flex" style="min-width: 220px;">${selettore('confronto', confronti, c.confronto, 'Riferimento')}</div>
                </div>
                <small class="text-muted">Le percentuali sono quote dei record, non tassi di prevalenza.</small>
            </details>` : '';
        return `<div class="${c.wide ? 'col-12' : 'col-12 col-xl-6'}" data-grafico="${esc(c.id)}">
            <div class="card h-100"><div class="card-body d-flex flex-column gap-2">
                <div class="d-flex justify-content-between align-items-center">
                    <small class="text-muted solo-modifica">${esc(UNITA[c.unita])} · ${esc(TIPI[c.tipo])}</small>
                    <div class="d-flex gap-1 ms-auto">
                        <div class="btn-group btn-group-sm solo-modifica">
                            <button type="button" class="btn btn-outline-secondary" data-azione="su" title="Sposta prima">↑</button>
                            <button type="button" class="btn btn-outline-secondary" data-azione="giu" title="Sposta dopo">↓</button>
                            <button type="button" class="btn btn-outline-secondary" data-azione="largo" title="Allarga o restringi">↔</button>
                            <button type="button" class="btn btn-outline-secondary" data-azione="duplica" title="Duplica">⧉</button>
                            <button type="button" class="btn btn-outline-danger" data-azione="elimina" title="Elimina">×</button>
                        </div>
                        <div class="dropdown">
                            <button type="button" class="btn btn-outline-secondary btn-sm dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">Esporta</button>
                            <ul class="dropdown-menu dropdown-menu-end">
                                <li><button type="button" class="dropdown-item${VEGA_TIPI.includes(c.tipo) ? '' : ' disabled'}" data-azione="png">Immagine PNG</button></li>
                                <li><button type="button" class="dropdown-item" data-azione="html">Pagina HTML</button></li>
                            </ul>
                        </div>
                    </div>
                </div>
                <input type="text" class="form-control form-control-sm lab-titolo" data-c="titolo" maxlength="120" aria-label="Titolo del grafico" value="${esc(c.titolo)}">
                <div class="solo-modifica d-flex flex-wrap justify-content-between align-items-start gap-2">
                    <div class="d-flex flex-wrap gap-1 lab-tipi" role="group" aria-label="Tipo di grafico">${tipi}</div>
                    <div class="d-flex" style="min-width: 170px;">${selettore('unita', Object.entries(UNITA), c.unita, 'Unità di analisi')}</div>
                </div>
                ${contestoHtml(c)}
                <div class="lab-plot">
                    ${c.tipo === 'kpi' ? '' : `<div class="lab-asse solo-modifica"><label>${etichettaY}</label>${controlliY}</div>`}
                    <div class="corpo" style="${c.tipo === 'kpi' ? 'grid-column: 1 / -1;' : ''}"><p class="small text-muted mb-0">Caricamento…</p></div>
                    ${assiXHtml(c)}
                </div>
                ${c.tipo === 'kpi' ? `<div class="solo-modifica lab-asse"><label>Misura</label>${controlliY}</div>` : ''}
                <div class="small text-muted descrizione">${esc(descrizione(c))}</div>
                <div class="nota small text-muted"></div>
                <div class="solo-modifica border-top pt-2">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                        <span class="small fw-semibold">Filtri di questo grafico</span>
                        <button type="button" class="btn btn-outline-secondary btn-sm" data-azione="filtro">+ Filtro</button>
                    </div>
                    ${filtriHtml(c.filtri, campiDi(c.unita), c.id) || '<small class="text-muted">Nessun filtro locale</small>'}
                </div>
                ${dettagli}
            </div></div>
        </div>`;
    }

    function finalizza(id) {
        specs.delete(id);
        const vista = viste.get(id);
        if (vista) vista.then(v => v.finalize()).catch(() => {});
        viste.delete(id);
    }

    function renderGriglia() {
        [...viste.keys()].forEach(finalizza);
        richieste.clear();
        if (!grafici.length) {
            griglia.innerHTML = '<div class="col-12"><p class="text-muted">Nessun grafico. Premi “+ Nuovo grafico” per iniziare.</p></div>';
            return;
        }
        griglia.innerHTML = grafici.map(cardHtml).join('');
        grafici.forEach(caricaGrafico);
    }

    function ridisegnaCard(id) {
        const c = grafici.find(g => g.id === id);
        const el = griglia.querySelector(`[data-grafico="${id}"]`);
        if (!c || !el) return;
        finalizza(id);
        el.outerHTML = cardHtml(c);
        caricaGrafico(c);
    }

    function nuovoGrafico() {
        const c = adatta(normalizzaGrafico({ tipo: 'bar', x: 'condizione_classe', titolo: 'Nuovo grafico' }));
        c.titolo = titoloAuto(c);
        grafici.push(c);
        salva();
        if (grafici.length === 1) {
            renderGriglia();
        } else {
            griglia.insertAdjacentHTML('beforeend', cardHtml(c));
            caricaGrafico(c);
        }
        griglia.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function aggiorna(c, chiave, valore) {
        const dopo = () => { salva(); ridisegnaCard(c.id); };
        if (chiave === 'unita') {
            caricaCampi(valore).then(() => {
                c.unita = valore;
                adatta(c);
                dopo();
            }).catch(err => alert(`Errore: ${err.message}`));
            return;
        }
        c[chiave] = chiave === 'split' ? (valore || null) : valore;
        adatta(c);
        dopo();
    }

    function cambiaTipo(c, tipo) {
        if (c.tipo === tipo) return;
        c.tipo = tipo;
        adatta(c);
        if (tipo === 'combo' && c.confronto === 'none' && confrontoPrevioPossibile(c)) c.confronto = 'previous';
        salva();
        ridisegnaCard(c.id);
    }

    function muovi(id, passo) {
        const i = grafici.findIndex(c => c.id === id);
        const j = i + passo;
        if (i < 0 || j < 0 || j >= grafici.length) return;
        [grafici[i], grafici[j]] = [grafici[j], grafici[i]];
        salva();
        renderGriglia();
    }

    function duplica(id) {
        const i = grafici.findIndex(c => c.id === id);
        if (i < 0) return;
        const originale = grafici[i];
        grafici.splice(i + 1, 0, {
            ...originale,
            id: nuovoId(),
            titolo: `${originale.titolo} (copia)`,
            filtri: originale.filtri.map(f => ({ ...f }))
        });
        salva();
        renderGriglia();
    }

    function elimina(id) {
        const cfg = grafici.find(c => c.id === id);
        if (!cfg || !confirm(`Eliminare il grafico "${cfg.titolo}"?`)) return;
        grafici = grafici.filter(c => c.id !== id);
        salva();
        renderGriglia();
    }

    griglia.addEventListener('click', e => {
        const c = cardDaElemento(e.target);
        if (!c) return;
        const tipo = e.target.closest('[data-tipo]');
        if (tipo) return cambiaTipo(c, tipo.dataset.tipo);
        const bottone = e.target.closest('[data-azione]');
        if (!bottone) return;
        const azione = bottone.dataset.azione;
        if (azione === 'su') muovi(c.id, -1);
        else if (azione === 'giu') muovi(c.id, 1);
        else if (azione === 'largo') { c.wide = !c.wide; salva(); renderGriglia(); }
        else if (azione === 'duplica') duplica(c.id);
        else if (azione === 'elimina') elimina(c.id);
        else if (azione === 'filtro') {
            c.filtri.push(nuovoFiltro(campiDi(c.unita)));
            salva();
            ridisegnaCard(c.id);
        } else if (azione === 'png') esportaPng(c);
        else if (azione === 'html') esportaHtml(c);
    });

    griglia.addEventListener('change', e => {
        const chiave = e.target.dataset.c;
        const c = chiave && cardDaElemento(e.target);
        if (!c) return;
        if (chiave === 'titolo') {
            c.titolo = e.target.value.trim() || titoloAuto(c);
            e.target.value = c.titolo;
            salva();
            return;
        }
        aggiorna(c, chiave, e.target.value);
    });

    // --- dati e grafici ----------------------------------------------------------

    function corpoDi(id) {
        return griglia.querySelector(`[data-grafico="${id}"] .corpo`);
    }

    function payload(c) {
        return {
            unita: c.unita,
            tipo: c.tipo,
            x: c.x,
            split: c.split || null,
            metrica: c.metrica,
            num: c.num,
            grana: c.grana,
            confronto: c.confronto,
            heat: c.heat,
            filtri: c.filtri,
            filtri_globali: globali
        };
    }

    function caricaGrafico(c) {
        const token = ++contatore;
        richieste.set(c.id, token);
        const corpo = corpoDi(c.id);
        if (!corpo) return;
        corpo.innerHTML = '<p class="small text-muted mb-0">Caricamento…</p>';
        chiama('esplora_grafico', { config: payload(c) })
            .then(d => {
                if (richieste.get(c.id) !== token) return;
                const el = corpoDi(c.id);
                if (el) disegna(c, d, el);
            })
            .catch(err => {
                const el = corpoDi(c.id);
                if (richieste.get(c.id) === token && el) {
                    el.innerHTML = `<p class="small text-danger mb-0">Errore: ${esc(err.message)}</p>`;
                }
            });
    }

    function notaGrafico(c, d) {
        const nascoste = d.righe.filter(r => r.v === null).length;
        const parti = [`Base: ${fmt(d.totale.n)} persone`];
        if (nascoste) parti.push(`${nascoste} ${nascoste === 1 ? 'cella' : 'celle'} con meno di 5 persone non mostrate`);
        if (c.tipo === 'box') parti.push('riquadro: dal 25° al 75° percentile; tacca: mediana; linea: dal 10° al 90°; una volta per persona');
        if (c.tipo === 'heatmap') parti.push(HEAT_NOTE[c.heat]);
        if (c.tipo === 'stack100') parti.push('ogni barra vale 100%; le celle nascoste non sono incluse');
        if (c.tipo === 'scatter') parti.push('la dimensione del cerchio indica le persone');
        if (c.unita !== 'persone' && ['heatmap', 'stack100', 'stack'].includes(c.tipo)) {
            parti.push('nei dati evento le categorie possono sovrapporsi');
        }
        return parti.join(' · ');
    }

    function disegna(c, d, corpo) {
        const nota = corpo.closest('[data-grafico]').querySelector('.nota');
        if (d.soppresso) {
            corpo.innerHTML = '<p class="small text-muted mb-0">Meno di 5 persone nel filtro: risultato non mostrato.</p>';
            nota.textContent = '';
            return;
        }
        nota.textContent = c.tipo === 'kpi' ? `Base: ${fmt(d.totale.n)} persone` : notaGrafico(c, d);
        if (c.tipo === 'kpi') {
            corpo.innerHTML = kpiHtml(c, d);
        } else if (c.tipo === 'table') {
            corpo.innerHTML = tabellaHtml(c, d);
        } else {
            disegnaVega(c, d, corpo);
        }
    }

    function kpiHtml(c, d) {
        return `<div class="text-center py-3">
            <div class="kpi-value">${testo(d.totale.v, c.metrica === 'pct')}</div>
            <div class="small text-muted mt-1">${esc(misuraLabel(c))}</div>
        </div>`;
    }

    function tabellaHtml(c, d) {
        const pct = c.metrica === 'pct';
        const etX = etichettaCampo(c.unita, c.x);
        const mappa = new Map(d.righe.map(r => [`${r.x}\u0001${r.s}`, r]));
        const cella = (x, s) => {
            const r = mappa.get(`${x}\u0001${s}`);
            return r ? testo(r.v, pct) : '< 5';
        };
        if (!c.split) {
            const corpo = d.x_ordine.map(x => {
                const r = mappa.get(`${x}\u0001`);
                const persone = r && r.n !== null ? fmt(r.n) : '< 5';
                return `<tr><td>${esc(x)}</td><td class="text-end">${cella(x, '')}</td><td class="text-end">${persone}</td></tr>`;
            }).join('');
            return `<div class="table-responsive"><table class="table table-sm mb-0">
                <thead><tr><th>${esc(etX)}</th><th class="text-end">${esc(misuraLabel(c))}</th><th class="text-end">Persone</th></tr></thead>
                <tbody>${corpo}</tbody></table></div>`;
        }
        const intestazioni = d.s_ordine.map(s => `<th class="text-end">${esc(s)}</th>`).join('');
        const corpo = d.x_ordine.map(x => `<tr><td>${esc(x)}</td>${d.s_ordine.map(s => `<td class="text-end">${cella(x, s)}</td>`).join('')}</tr>`).join('');
        return `<div class="table-responsive"><table class="table table-sm mb-0">
            <thead><tr><th>${esc(etX)}</th>${intestazioni}</tr></thead>
            <tbody>${corpo}</tbody></table></div>`;
    }

    function etichettaHeat(v, modo) {
        if (modo === 'pct') return `${fmt(v)}%`;
        if (modo === 'diff') return `${v > 0 ? '+' : ''}${fmt(v)} pp`;
        if (modo === 'ratio') return `${fmt(v)}×`;
        return fmt(v);
    }

    function angoloEtichette(ordine) {
        return ordine.length > 6 || ordine.some(x => x.length > 12) ? -35 : 0;
    }

    function specGrafico(c, d) {
        const pct = c.metrica === 'pct';
        const etX = etichettaCampo(c.unita, c.x);
        const etS = c.split ? etichettaCampo(c.unita, c.split) : '';
        const misura = misuraLabel(c);
        const ordX = d.x_ordine;
        const ordS = d.s_ordine;
        const righe = d.righe
            .filter(r => r.v !== null)
            .map(r => ({ x: r.x, s: r.s, v: r.v, n: r.n, etichetta: testo(r.v, pct) }));
        const asseX = { field: 'x', type: 'nominal', sort: ordX, title: etX, axis: { labelAngle: angoloEtichette(ordX), labelLimit: 180 } };
        const asseY = { field: 'v', type: 'quantitative', title: misura };
        const tooltip = [{ field: 'x', type: 'nominal', title: etX }];
        if (c.split) tooltip.push({ field: 's', type: 'nominal', title: etS });
        tooltip.push({ field: 'etichetta', type: 'nominal', title: misura }, { field: 'n', type: 'quantitative', title: 'Persone' });
        const serie = { field: 's', type: 'nominal', sort: ordS, title: etS };

        let dati = righe;
        let capi;
        switch (c.tipo) {
            case 'bar': {
                const encoding = { x: asseX, y: asseY, tooltip };
                if (c.split) {
                    encoding.color = serie;
                    encoding.xOffset = { field: 's', sort: ordS };
                }
                capi = [{ mark: c.split ? { type: 'bar' } : { type: 'bar', color: COLORE }, encoding }];
                break;
            }
            case 'hist':
                capi = [{ mark: { type: 'bar', color: COLORE }, encoding: { x: { ...asseX, axis: { labelAngle: 0 } }, y: { ...asseY, title: misura }, tooltip } }];
                break;
            case 'stack':
                capi = [{ mark: { type: 'bar' }, encoding: { x: asseX, y: asseY, color: serie, tooltip } }];
                break;
            case 'stack100':
                capi = [{
                    mark: { type: 'bar' },
                    encoding: { x: asseX, y: { ...asseY, stack: 'normalize', axis: { format: '%' }, title: 'Quota' }, color: serie, tooltip }
                }];
                break;
            case 'line': {
                const encoding = { x: { ...asseX, type: 'ordinal' }, y: asseY, tooltip };
                if (c.split) encoding.color = serie;
                if (c.confronto === 'previous' && d.confronto) {
                    const dominio = [ETICHETTA_CORRENTE, ETICHETTA_PRECEDENTE];
                    dati = [
                        ...righe.map(r => ({ ...r, s: ETICHETTA_CORRENTE })),
                        ...d.confronto
                            .filter(r => r.v !== null)
                            .map(r => ({ x: r.x, s: ETICHETTA_PRECEDENTE, v: r.v, etichetta: testo(r.v, pct) }))
                    ];
                    encoding.color = { field: 's', type: 'nominal', title: null, scale: { domain: dominio, range: [COLORE, COLORE_CONFRONTO] } };
                    encoding.strokeDash = { field: 's', type: 'nominal', legend: null, scale: { domain: dominio, range: [[1, 0], [5, 4]] } };
                    encoding.tooltip = [
                        { field: 'x', type: 'nominal', title: etX },
                        { field: 's', type: 'nominal', title: 'Serie' },
                        { field: 'etichetta', type: 'nominal', title: misura }
                    ];
                }
                capi = [{ mark: { type: 'line', point: true, color: COLORE }, encoding }];
                break;
            }
            case 'combo': {
                capi = [{ mark: { type: 'bar', color: COLORE }, encoding: { x: { ...asseX, type: 'ordinal' }, y: asseY, tooltip } }];
                if (c.confronto === 'previous' && d.confronto) {
                    const precedenti = d.confronto
                        .filter(r => r.v !== null)
                        .map(r => ({ x: r.x, v: r.v, etichetta: testo(r.v, pct) }));
                    capi.push({
                        data: { values: precedenti },
                        mark: { type: 'line', point: true, color: COLORE_CONFRONTO, strokeWidth: 2.5 },
                        encoding: {
                            x: { field: 'x', type: 'ordinal', sort: ordX },
                            y: { field: 'v', type: 'quantitative' },
                            tooltip: [
                                { field: 'x', type: 'nominal', title: etX },
                                { field: 'etichetta', type: 'nominal', title: ETICHETTA_PRECEDENTE }
                            ]
                        }
                    });
                }
                break;
            }
            case 'pie':
                capi = [{
                    mark: { type: 'arc', innerRadius: 50 },
                    encoding: {
                        theta: { field: 'v', type: 'quantitative' },
                        color: { field: 'x', type: 'nominal', sort: ordX, title: etX },
                        tooltip
                    }
                }];
                break;
            case 'heatmap': {
                const medio = c.heat === 'ratio' ? 1 : 0;
                const divergente = c.heat === 'diff' || c.heat === 'ratio';
                dati = righe.map(r => ({
                    ...r,
                    etichetta: etichettaHeat(r.v, c.heat),
                    intensita: Math.abs(r.v - (divergente ? medio : 0))
                }));
                const massimo = Math.max(0, ...dati.map(r => r.intensita));
                const posizione = { x: asseX, y: { field: 's', type: 'nominal', sort: ordS, title: etS } };
                const scala = divergente
                    ? { scheme: 'redblue', reverse: true, domainMid: medio }
                    : { scheme: 'greens' };
                capi = [
                    {
                        mark: { type: 'rect' },
                        encoding: { ...posizione, color: { field: 'v', type: 'quantitative', title: misura, scale: scala, legend: { titleLimit: 220 } }, tooltip }
                    },
                    {
                        mark: { type: 'text', fontSize: 11 },
                        encoding: {
                            ...posizione,
                            text: { field: 'etichetta', type: 'nominal' },
                            color: { condition: { test: `datum.intensita > ${massimo * 0.6}`, value: '#ffffff' }, value: '#1f2d2a' }
                        }
                    }
                ];
                break;
            }
            case 'box': {
                dati = d.righe.filter(r => r.box).map(r => ({
                    x: r.x, lo: r.box[0], q1: r.box[1], med: r.box[2], q3: r.box[3], hi: r.box[4], n: r.n
                }));
                const etV = etichettaCampo('persone', c.num);
                const x = { field: 'x', type: 'nominal', sort: ordX, title: etX, axis: { labelAngle: angoloEtichette(ordX), labelLimit: 180 } };
                const y = campo => ({ field: campo, type: 'quantitative', title: etV });
                const tip = [
                    { field: 'x', type: 'nominal', title: etX },
                    { field: 'med', type: 'quantitative', title: 'Mediana' },
                    { field: 'q1', type: 'quantitative', title: '25° percentile' },
                    { field: 'q3', type: 'quantitative', title: '75° percentile' },
                    { field: 'lo', type: 'quantitative', title: '10° percentile' },
                    { field: 'hi', type: 'quantitative', title: '90° percentile' },
                    { field: 'n', type: 'quantitative', title: 'Persone' }
                ];
                capi = [
                    { mark: { type: 'rule', color: COLORE }, encoding: { x, y: y('lo'), y2: { field: 'hi' } } },
                    { mark: { type: 'bar', color: '#a9c7bf', stroke: COLORE, size: 24 }, encoding: { x, y: y('q1'), y2: { field: 'q3' }, tooltip: tip } },
                    { mark: { type: 'tick', color: '#1f2d2a', thickness: 2, size: 24 }, encoding: { x, y: y('med') } }
                ];
                break;
            }
            case 'scatter':
                capi = [{
                    mark: { type: 'circle', color: COLORE, opacity: 0.7 },
                    encoding: {
                        x: { field: 'x', type: 'nominal', sort: ordX, title: etX, axis: { labelAngle: 0 } },
                        y: { field: 's', type: 'nominal', sort: [...ordS].reverse(), title: etS },
                        size: { field: 'v', type: 'quantitative', title: 'Persone', scale: { rangeMax: 900 } },
                        tooltip: [
                            { field: 'x', type: 'nominal', title: etX },
                            { field: 's', type: 'nominal', title: etS },
                            { field: 'etichetta', type: 'nominal', title: 'Persone' }
                        ]
                    }
                }];
                break;
            default:
                throw new Error(`Tipo di grafico non supportato: ${c.tipo}`);
        }

        if (c.confronto === 'average' && d.media !== null && ['bar', 'line', 'combo'].includes(c.tipo)) {
            capi.push({
                data: { values: [{ m: d.media }] },
                mark: { type: 'rule', color: COLORE_MEDIA, strokeDash: [4, 4] },
                encoding: {
                    y: { field: 'm', type: 'quantitative' },
                    tooltip: [{ field: 'm', type: 'quantitative', title: 'Media dei gruppi' }]
                }
            });
        }

        const spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            width: 'container',
            height: 260,
            autosize: { type: 'fit', contains: 'padding' },
            data: { values: dati }
        };
        if (capi.length === 1) Object.assign(spec, capi[0]);
        else spec.layer = capi;
        return spec;
    }

    function disegnaVega(c, d, corpo) {
        if (typeof vegaEmbed !== 'function') {
            corpo.innerHTML = '<p class="small text-muted mb-0">Grafico non disponibile: librerie di visualizzazione non caricate.</p>';
            return;
        }
        corpo.innerHTML = '';
        const contenitore = document.createElement('div');
        corpo.appendChild(contenitore);
        const spec = specGrafico(c, d);
        specs.set(c.id, spec);
        viste.set(c.id, vegaEmbed(contenitore, spec, { actions: false, renderer: 'canvas' })
            .catch(err => {
                corpo.innerHTML = `<p class="small text-danger mb-0">Grafico non disegnabile: ${esc(err.message)}</p>`;
            }));
    }

    // --- esportazione del singolo grafico ----------------------------------------

    function nomeFile(c) {
        const base = c.titolo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return base || 'grafico';
    }

    function scarica(href, nome) {
        const link = document.createElement('a');
        link.href = href;
        link.download = nome;
        link.click();
    }

    async function esportaPng(c) {
        const spec = specs.get(c.id);
        if (!spec) return alert('Il grafico non è ancora pronto.');
        const host = document.createElement('div');
        host.style.cssText = 'position: fixed; left: -10000px; top: 0;';
        document.body.appendChild(host);
        try {
            const specPng = {
                ...spec,
                width: 720,
                background: '#ffffff',
                title: { text: c.titolo, subtitle: descrizione(c), anchor: 'start', subtitleColor: '#555555' }
            };
            const risultato = await vegaEmbed(host, specPng, { actions: false, renderer: 'canvas' });
            scarica(await risultato.view.toImageURL('png', 2), `${nomeFile(c)}.png`);
            risultato.view.finalize();
        } catch (err) {
            alert(`Esportazione non riuscita: ${err.message}`);
        } finally {
            host.remove();
        }
    }

    function esportaHtml(c) {
        const corpo = corpoDi(c.id);
        const nota = corpo.closest('[data-grafico]').querySelector('.nota').textContent;
        const spec = specs.get(c.id);
        let contenuto;
        let librerie = '';
        if (spec) {
            const json = JSON.stringify({ ...spec, background: '#ffffff' }).replace(/</g, '\\u003c');
            librerie = `<script src="https://cdn.jsdelivr.net/npm/vega@5"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-lite@5"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-embed@6"></script>`;
            contenuto = `<div id="grafico" style="width: 100%;"></div>
<script>vegaEmbed('#grafico', ${json}, { actions: false });</script>`;
        } else if (corpo.firstElementChild && !corpo.querySelector('.text-danger')) {
            contenuto = corpo.innerHTML;
        } else {
            return alert('Il grafico non è ancora pronto.');
        }
        const pagina = `<!DOCTYPE html>
<html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.titolo)}</title>
<style>
body { font: 14px system-ui, sans-serif; color: #1f2d2a; max-width: 900px; margin: 24px auto; padding: 0 16px; }
h1 { font-size: 20px; margin: 0 0 4px; }
.descrizione, .nota { color: #5b6b66; font-size: 12px; margin: 4px 0; }
.kpi-value { font-size: 36px; font-weight: 700; color: #31665a; text-align: center; }
.text-center, .text-end { text-align: center; }
.text-end { text-align: right; }
table { border-collapse: collapse; width: 100%; font-size: 13px; }
th, td { padding: 4px 8px; border-bottom: 1px solid #dde4e1; text-align: left; }
th.text-end, td.text-end { text-align: right; }
</style>
${librerie}
</head><body>
<h1>${esc(c.titolo)}</h1>
<div class="descrizione">${esc(descrizione(c))}</div>
${contenuto}
<div class="nota">${esc(nota)}</div>
</body></html>`;
        const url = URL.createObjectURL(new Blob([pagina], { type: 'text/html' }));
        scarica(url, `${nomeFile(c)}.html`);
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    // --- importazione, esportazione, avvio ---------------------------------------

    function esporta() {
        const blob = new Blob([JSON.stringify({ versione: 2, globali, grafici }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'laboratorio-dati.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    function importa(file) {
        file.text()
            .then(contenuto => {
                const dati = JSON.parse(contenuto);
                if (!dati || !Array.isArray(dati.grafici)) throw new Error('manca l’elenco dei grafici.');
                if (grafici.length && !confirm('Sostituire i grafici attuali con quelli del file?')) return null;
                globali = normalizzaFiltri(dati.globali);
                grafici = dati.grafici.map(normalizzaGrafico);
                return ricarica();
            })
            .catch(err => alert(`Import non riuscito: ${err.message}`));
    }

    function ricarica() {
        return preparaCampi().then(() => {
            grafici.forEach(adatta);
            salva();
            disegnaFiltriGlobali();
            renderGriglia();
        });
    }

    function init() {
        $('btnNuovo').addEventListener('click', nuovoGrafico);
        $('btnAggiungiInFondo').addEventListener('click', nuovoGrafico);
        $('btnAnteprima').addEventListener('click', () => {
            const attiva = document.body.classList.toggle('anteprima');
            $('btnAnteprima').textContent = attiva ? 'Torna a modificare' : 'Anteprima dashboard';
        });
        $('gAggiungi').addEventListener('click', () => {
            globali.push(nuovoFiltro(campiDi('persone')));
            salva();
            disegnaFiltriGlobali();
        });
        $('gAzzera').addEventListener('click', () => {
            if (!globali.length) return;
            globali = [];
            salva();
            disegnaFiltriGlobali();
            renderGriglia();
        });
        $('btnEsporta').addEventListener('click', esporta);
        $('btnImporta').addEventListener('click', () => fileImporta.click());
        fileImporta.addEventListener('change', e => {
            const file = e.target.files[0];
            e.target.value = '';
            if (file) importa(file);
        });
        $('btnEsempi').addEventListener('click', () => {
            if (!confirm('Sostituire i grafici attuali con gli esempi?')) return;
            grafici = esempi();
            ricarica();
        });

        caricaCampi('persone')
            .then(() => {
                caricaStato();
                return ricarica();
            })
            .catch(err => {
                griglia.innerHTML = `<div class="col-12"><p class="text-danger">Errore nel caricamento: ${esc(err.message)}</p></div>`;
            });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
