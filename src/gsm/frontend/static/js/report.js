const Report = (() => {

    let records_persone = [];
    let fields_persone = [];

    let records_servizi = [];
    let fields_servizi = [];
    let serviziMap = {};

    let records_bisogni = [];
    let fields_bisogni = [];
    let bisogniMap = {};

    let records_aggiornamenti = [];
    let fields_aggiornamenti = [];

    function init() {
        console.log('Inizializzazione pagina report');
        setupFilters();
        fetchSummary();
        setupExportButtons();
    }

    // Filtri del resoconto, passati as-is a report_summary
    let summaryFilters = {};

    function setSummaryFilters(filters) {
        summaryFilters = filters || {};
        fetchSummary();
    }

    // Legge i controlli del pannello
    function readFilters() {
        const da = document.getElementById('filterFromDate').value;
        const a = document.getElementById('filterToDate').value;
        const filters = {};
        if (da || a) filters.periodo = { da, a };
        const genere = [...document.querySelectorAll('input[name="filterGenere"]:checked')].map(c => c.value);
        if (genere.length) filters.genere = genere;
        selezioniCatalogo.forEach(({ nome, select, tutti }) => {
            const ids = select.getValue();
            if (ids.length) filters[nome] = { ids, tutti: document.getElementById(tutti).checked };
        });
        return filters;
    }

    // Selettori multipli di servizi e bisogni (voci del catalogo), valorizzati da setupFilters
    const selezioniCatalogo = [
        { nome: 'servizi', campo: 'descrizione_servizio', alt: 'nome_servizio', id: 'filterServizi', tutti: 'filterServiziTutti' },
        { nome: 'bisogni', campo: 'descrizione_bisogno', alt: 'nome_bisogno', id: 'filterBisogni', tutti: 'filterBisogniTutti' }
    ];

    function setupSelezioniCatalogo() {
        selezioniCatalogo.forEach(voce => {
            voce.select = new TomSelect(`#${voce.id}`, {
                plugins: ['remove_button'],
                maxOptions: null,
                onChange: onFiltersChanged
            });
            document.getElementById(voce.tutti).addEventListener('change', () => {
                if (voce.select.getValue().length) onFiltersChanged();
            });
            fetch('/q', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: voce.nome })
            })
                .then(response => response.json())
                .then(data => {
                    const opzioni = (data.data || [])
                        .map(r => ({ value: r._id, text: r[voce.campo] || r[voce.alt] || r._id }))
                        .sort((a, b) => a.text.localeCompare(b.text, 'it'));
                    voce.select.addOptions(opzioni);
                })
                .catch(error => console.error(`Errore nel caricamento ${voce.nome}:`, error));
        });
    }

    // Legge i controlli del pannello e ricalcola il resoconto
    function onFiltersChanged() {
        setSummaryFilters(readFilters());
    }

    function setupFilters() {
        const now = new Date();
        const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        document.getElementById('filterFromDate').value = firstOfMonth;
        setupSelezioniCatalogo();
        summaryFilters = readFilters();
        ['filterFromDate', 'filterToDate'].forEach(id =>
            document.getElementById(id).addEventListener('change', onFiltersChanged));
        document.querySelectorAll('input[name="filterGenere"]').forEach(c =>
            c.addEventListener('change', onFiltersChanged));
        CONFRONTI.forEach(c => document.getElementById(c.id).addEventListener('change', () => renderSummary()));
        document.getElementById('filterReset').addEventListener('click', () => {
            document.getElementById('filterFromDate').value = '';
            document.getElementById('filterToDate').value = '';
            document.querySelectorAll('input[name="filterGenere"]').forEach(c => { c.checked = false; });
            selezioniCatalogo.forEach(voce => {
                voce.select.clear(true);
                document.getElementById(voce.tutti).checked = false;
            });
            onFiltersChanged();
        });
    }

    function fetchSummary() {
        fetch('/q', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: 'report_summary', kwargs: { filters: summaryFilters } })
        })
            .then(response => response.json())
            .then(data => renderSummary(data.items || []))
            .catch(error => console.error('Errore nel caricamento resoconto:', error));
    }

    // Ultimo resoconto ricevuto: le checkbox di confronto ridisegnano senza richiamare il server
    let lastSummaryItems = [];
    // Sezioni chiuse (in partenza le meno usate): restano tali quando il resoconto viene ridisegnato
    const sezioniChiuse = new Set(['luogo nascita', 'Bisogni']);

    const CONFRONTI = [
        { id: 'confrontoMeseScorso', nome: 'mese_scorso', classe: 'confronto-mese' },
        { id: 'confrontoAnnoPrecedente', nome: 'anno_precedente', classe: 'confronto-anno' }
    ];

    // Valore del periodo di confronto per una voce; key indica la riga (dettaglio o tabella), metric la colonna di una tabella
    function valoreConfronto(item, nome, key, metric) {
        const conf = item.confronti && item.confronti[nome];
        if (!conf) return null;
        if (item.table) {
            const row = ((conf.table && conf.table.rows) || []).find(r => r.key === key);
            return row ? row.values[metric] : 0;
        }
        if (key === undefined) return conf.value;
        const found = (conf.breakdown || []).find(b => b.key === key);
        return found ? found.value : 0;
    }

    // Righe di un dettaglio: quelle del periodo corrente più quelle presenti solo nei confronti attivi
    function chiaviDettaglio(item) {
        const keys = item.breakdown.map(b => b.key);
        CONFRONTI.forEach(c => {
            const conf = item.confronti && item.confronti[c.nome];
            if (!conf || !document.getElementById(c.id).checked) return;
            (conf.breakdown || []).forEach(b => { if (!keys.includes(b.key)) keys.push(b.key); });
        });
        return keys;
    }

    function renderSummary(items) {
        if (items) lastSummaryItems = items;
        const container = document.getElementById('summary-items');
        container.className = 'summary-sections';
        container.innerHTML = '';
        // Cella del valore con le differenze dei confronti attivi
        const valueCell = (value, item, key, metric) => {
            const v = document.createElement('span');
            v.className = 'summary-value';
            v.textContent = value == null ? '-' : Number(value).toLocaleString('it-IT');
            if (value != null) {
                CONFRONTI.forEach(c => {
                    const checkbox = document.getElementById(c.id);
                    const previous = valoreConfronto(item, c.nome, key, metric);
                    if (!checkbox.checked || previous == null) return;
                    const diff = value - previous;
                    const d = document.createElement('span');
                    d.className = c.classe;
                    d.textContent = ` (${diff > 0 ? '+' : diff < 0 ? '-' : ''}${Math.abs(diff).toLocaleString('it-IT')})`;
                    v.appendChild(d);
                });
            }
            return v;
        };
        const makeRow = (grid, value, label, item, key) => {
            const l = document.createElement('span');
            l.className = 'fw-bold';
            l.textContent = String(label).toUpperCase();
            const cell = document.createElement('div');
            cell.className = 'summary-cell';
            cell.append(l, valueCell(value, item, key));
            grid.appendChild(cell);
        };
        // Raggruppa per titolo di sezione (section, altrimenti il filtro che splitta la voce, altrimenti 'Complessivo')
        const titoloSezione = item => item.section || (item.split_by ? item.split_by.replace(/_/g, ' ') : 'Complessivo');
        const sections = new Map();
        lastSummaryItems.forEach(item => {
            const k = titoloSezione(item);
            if (!sections.has(k)) sections.set(k, []);
            sections.get(k).push(item);
        });
        sections.forEach((sectionItems, titolo) => {
            const section = document.createElement('div');
            section.className = 'summary-section';
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'section-toggle mb-2';
            toggle.textContent = titolo.toUpperCase();
            section.appendChild(toggle);
            const grid = document.createElement('div');
            // Le tabelle vanno su 6 colonne, le altre voci affiancate su 5
            const table = sectionItems.some(item => item.table);
            grid.className = table ? 'summary-grid-6' : 'summary-grid-5';
            sectionItems.forEach(item => {
                if (item.table) {
                    // Una scheda per voce della tabella: nome in grassetto, poi una riga per colonna con il valore
                    item.table.rows.forEach(row => {
                        const block = document.createElement('div');
                        block.className = 'summary-block';
                        const title = document.createElement('div');
                        title.className = 'fw-bold';
                        title.textContent = String(row.label).toUpperCase();
                        block.appendChild(title);
                        item.table.columns.forEach(col => {
                            const line = document.createElement('div');
                            line.className = 'summary-cell';
                            const l = document.createElement('span');
                            l.textContent = col.label.toUpperCase();
                            line.append(l, valueCell(row.values[col.key], item, row.key, col.key));
                            block.appendChild(line);
                        });
                        grid.appendChild(block);
                    });
                } else if (item.breakdown) {
                    chiaviDettaglio(item).forEach(key => {
                        const b = item.breakdown.find(x => x.key === key);
                        makeRow(grid, b ? b.value : 0, key, item, key);
                    });
                } else {
                    makeRow(grid, item.value, item.label, item);
                }
            });
            const mostra = aperta => {
                grid.classList.toggle('d-none', !aperta);
                toggle.classList.toggle('collapsed', !aperta);
                toggle.setAttribute('aria-expanded', aperta);
            };
            mostra(!sezioniChiuse.has(titolo));
            toggle.addEventListener('click', () => {
                if (!sezioniChiuse.delete(titolo)) sezioniChiuse.add(titolo);
                mostra(!sezioniChiuse.has(titolo));
            });
            section.appendChild(grid);
            container.appendChild(section);
        });
    }

    function fetchData() {
        // Fetch persone
        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: 'persone'
            })
        })
            .then(response => response.json())
            .then(data => {
                console.log('Dati persone ricevuti:', data);
                records_persone = data.data;
                fields_persone = data.columns;
                checkDataLoaded();
            })
            .catch(error => console.error('Errore nel caricamento persone:', error));

        // Fetch servizi
        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: 'servizi'
            })
        })
            .then(response => response.json())
            .then(data => {
                console.log('Dati servizi ricevuti:', data);
                records_servizi = data.data;
                fields_servizi = data.columns;
                serviziMap = data.data.reduce((map, servizio) => {
                    map[servizio._id] = servizio.descrizione_servizio || servizio.nome_servizio;
                    return map;
                }, {});
                checkDataLoaded();
            })
            .catch(error => console.error('Errore nel caricamento servizi:', error));

        // Fetch bisogni
        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: 'bisogni'
            })
        })
            .then(response => response.json())
            .then(data => {
                console.log('Dati bisogni ricevuti:', data);
                records_bisogni = data.data;
                fields_bisogni = data.columns;
                bisogniMap = data.data.reduce((map, bisogno) => {
                    map[bisogno._id] = bisogno.descrizione_bisogno || bisogno.nome_bisogno;
                    return map;
                }, {});
                checkDataLoaded();
            })
            .catch(error => console.error('Errore nel caricamento bisogni:', error));

        // Fetch aggiornamenti
        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: 'tutti_aggiornamenti'
            })
        })
            .then(response => response.json())
            .then(data => {
                console.log('Dati aggiornamenti ricevuti:', data);
                records_aggiornamenti = data.data;
                fields_aggiornamenti = data.columns;
                checkDataLoaded();
            })
            .catch(error => console.error('Errore nel caricamento aggiornamenti:', error));
    }

    function checkDataLoaded() {
        if (records_persone.length > 0 && records_servizi.length > 0 && records_bisogni.length > 0 && records_aggiornamenti.length > 0) {
            document.getElementById('loading').style.display = 'none';
            console.log('Tutti i dati caricati, pronti per i grafici');
            createTimelineChart();
            createGenereChart();
            createCondizioneAbitativaChart();
        }
    }

    function createTimelineChart() {
        // Prepara i dati con le date
        const data = records_aggiornamenti.map(agg => ({
            data: new Date(agg.data),
            count: 1
        }));

        console.log('Dati timeline:', data);

        const spec = {
            "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
            "description": "Andamento degli accessi nel tempo",
            "data": { "values": data },
            "mark": "bar",
            "encoding": {
                "x": {
                    "timeUnit": "yearmonthdate",
                    "field": "data",
                    "type": "temporal",
                    "axis": { 
                        "title": "Data",
                        "format": "%d/%m/%Y"
                    }
                },
                "y": {
                    "aggregate": "sum",
                    "field": "count",
                    "type": "quantitative",
                    "axis": { "title": "Numero accessi" }
                },
                "color": {
                    "value": "#4c78a8"
                }
            }
        };

        console.log('Creazione chart timeline in #vis-timeline');
        
        // Calcola larghezza dal container
        const container = document.querySelector('#vis-timeline');
        const width = container.offsetWidth - 60;
        spec.width = width;
        spec.height = 200;
        
        vegaEmbed('#vis-timeline', spec, { 
            actions: false,
            renderer: 'canvas'
        })
            .then(result => console.log('Chart timeline creato con successo', result))
            .catch(error => console.error('Errore creazione chart timeline:', error));
    }

    function createGenereChart() {
        // Aggrega i dati per genere
        const genereCounts = {};
        records_persone.forEach(persona => {
            const genere = persona.genere || 'Non specificato';
            genereCounts[genere] = (genereCounts[genere] || 0) + 1;
        });

        // Converti in array per Vega
        const data = Object.keys(genereCounts).map(genere => ({
            genere: genere,
            count: genereCounts[genere]
        }));

        console.log('Dati genere:', data);

        const spec = {
            "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
            "description": "Distribuzione per genere",
            "data": { "values": data },
            "mark": "bar",
            "encoding": {
                "x": {
                    "field": "genere",
                    "type": "nominal",
                    "axis": { 
                        "title": "Genere",
                        "labelAngle": 0
                    }
                },
                "y": {
                    "field": "count",
                    "type": "quantitative",
                    "axis": { "title": "Numero persone" }
                },
                "color": {
                    "field": "genere",
                    "type": "nominal",
                    "legend": null
                }
            }
        };

        console.log('Creazione chart genere in #vis-1');
        
        // Calcola larghezza dal container
        const container = document.querySelector('#vis-1');
        const width = container.offsetWidth - 60; // Padding + margine
        spec.width = width;
        spec.height = 200;
        
        vegaEmbed('#vis-1', spec, { 
            actions: false,
            renderer: 'canvas'
        })
            .then(result => console.log('Chart genere creato con successo', result))
            .catch(error => console.error('Errore creazione chart genere:', error));
    }

    function createCondizioneAbitativaChart() {
        // Aggrega i dati per condizione_abitativa e genere
        const aggregated = {};
        
        records_persone.forEach(persona => {
            const condizione = persona.condizione_abitativa || 'Non specificato';
            const genere = persona.genere || 'Non specificato';
            
            if (!aggregated[condizione]) {
                aggregated[condizione] = {};
            }
            aggregated[condizione][genere] = (aggregated[condizione][genere] || 0) + 1;
        });

        // Converti in formato per Vega
        const data = [];
        Object.keys(aggregated).forEach(condizione => {
            Object.keys(aggregated[condizione]).forEach(genere => {
                data.push({
                    condizione: condizione,
                    genere: genere,
                    count: aggregated[condizione][genere]
                });
            });
        });

        console.log('Dati condizione abitativa:', data);

        const spec = {
            "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
            "description": "Condizione abitativa per genere",
            "data": { "values": data },
            "mark": "bar",
            "encoding": {
                "x": {
                    "field": "condizione",
                    "type": "nominal",
                    "axis": { 
                        "title": "Condizione Abitativa",
                        "labelAngle": -45
                    }
                },
                "y": {
                    "field": "count",
                    "type": "quantitative",
                    "axis": { "title": "Numero persone" }
                },
                "color": {
                    "field": "genere",
                    "type": "nominal",
                    "legend": { "title": "Genere" }
                },
                "xOffset": {
                    "field": "genere"
                }
            }
        };

        console.log('Creazione chart condizione abitativa in #vis-2');
        
        // Calcola larghezza dal container
        const container = document.querySelector('#vis-2');
        const width = container.offsetWidth - 60;
        spec.width = width;
        spec.height = 200;
        
        vegaEmbed('#vis-2', spec, { 
            actions: false,
            renderer: 'canvas'
        })
            .then(result => console.log('Chart condizione abitativa creato con successo', result))
            .catch(error => console.error('Errore creazione chart condizione abitativa:', error));
    }

    // Resoconto in formato lungo: una riga per ogni numero, con i confronti come colonne numeriche
    function righeResoconto() {
        const righe = [];
        const aggiungi = (sezione, voce, metrica, item, key, metric, valore) => {
            const mese = valoreConfronto(item, 'mese_scorso', key, metric);
            const anno = valoreConfronto(item, 'anno_precedente', key, metric);
            righe.push({
                sezione, voce, metrica, valore,
                mese_scorso: mese,
                diff_mese: mese == null ? null : valore - mese,
                anno_precedente: anno,
                diff_anno: anno == null ? null : valore - anno
            });
        };
        lastSummaryItems.forEach(item => {
            const titolo = item.section || (item.split_by ? item.split_by.replace(/_/g, ' ') : 'Totali');
            const sezione = titolo.charAt(0).toUpperCase() + titolo.slice(1);
            if (item.table) {
                item.table.rows.forEach(row => item.table.columns.forEach(col =>
                    aggiungi(sezione, row.label, col.label, item, row.key, col.key, row.values[col.key])));
            } else if (item.breakdown) {
                const chiavi = item.breakdown.map(b => b.key);
                CONFRONTI.forEach(c => {
                    const conf = item.confronti && item.confronti[c.nome];
                    ((conf && conf.breakdown) || []).forEach(b => { if (!chiavi.includes(b.key)) chiavi.push(b.key); });
                });
                chiavi.forEach(key => {
                    const b = item.breakdown.find(x => x.key === key);
                    aggiungi(sezione, key, '', item, key, undefined, b ? b.value : 0);
                });
            } else {
                aggiungi(sezione, item.label, '', item, undefined, undefined, item.value);
            }
        });
        return righe;
    }

    function scaricaFile(contenuto, tipo, nome) {
        const url = window.URL.createObjectURL(new Blob([contenuto], { type: tipo }));
        const a = document.createElement('a');
        a.href = url;
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }

    function downloadResoconto(formato) {
        const righe = righeResoconto();
        if (!righe.length) {
            alert('Nessun dato da esportare');
            return;
        }
        const today = new Date().toISOString().split('T')[0];
        if (formato === 'jsonl') {
            scaricaFile(righe.map(r => JSON.stringify(r)).join('\n'), 'application/jsonl', `report_resoconto_${today}.jsonl`);
            return;
        }
        // Separatore ';' e BOM UTF-8: Excel italiano apre così colonne e accenti correttamente
        const colonne = Object.keys(righe[0]);
        const cella = v => v == null ? '' : typeof v === 'number' ? String(v) : `"${String(v).replace(/"/g, '""')}"`;
        const csv = [colonne.join(';'), ...righe.map(r => colonne.map(c => cella(r[c])).join(';'))].join('\r\n');
        scaricaFile('\ufeff' + csv, 'text/csv;charset=utf-8;', `report_resoconto_${today}.csv`);
    }

    function setupExportButtons() {
        [['exportResocontoCsvBtn', 'csv'], ['exportResocontoJsonlBtn', 'jsonl']].forEach(([id, formato]) => {
            const btn = document.getElementById(id);
            if (btn) btn.addEventListener('click', e => { e.preventDefault(); downloadResoconto(formato); });
        });
    }

    return { init, setSummaryFilters };
})();

document.addEventListener('DOMContentLoaded', () => {
    Report.init();
});
