const GridAggiornamenti = (() => {

    const _export_ordered_fields = [
        // DOC: Persona
        "persona_id",
        // DOC: Aggiornamento
        "data",
        // DOC: Persona
        "cognome",
        "nome",
        // DOC: Aggiornamento
        "tipo",
        "nome_aggiornamento",
        "note",
        // DOC: Persona
        "data_inserimento",
        "data_nascita",
        "eta",
        "luogo_nascita",
        "citta",
        "genere",
        "documento",
        "telefono",
        "stato_civile",
        "figli",
        "condizione_abitativa",
        "categoria_ethos",
        "lavoro",
        "in_carico_presso",
        "istruzione",
        "residenza",
        "servizi_sociali",
    ]

    let gridApi = null;
    let gridData = [];
    let currentQuery = 'tutti_aggiornamenti';

    const EXPORT_QUERY_MAP = {
        'tutti_aggiornamenti': 'tutti_aggiornamenti_full',
        'primi_accessi': 'primi_accessi_full'
    };

    function init() {
        console.log('Inizializzazione griglia aggiornamenti');
        fetchData('tutti_aggiornamenti');

        document.querySelectorAll('#aggiornamenti-tabs .nav-link').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#aggiornamenti-tabs .nav-link').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                fetchData(btn.dataset.query);
            });
        });
    }

    function fetchData(queryName) {
        currentQuery = queryName;
        const gridDiv = document.querySelector('#grid-aggiornamenti');
        gridDiv.style.visibility = 'hidden';

        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: queryName
            })
        })
            .then(response => response.json())
            .then(data => {
                console.log('Dati aggiornamenti ricevuti:', data);
                gridData = data.data;
                if (gridApi) {
                    gridApi.setGridOption('rowData', gridData);
                } else {
                    createGrid();
                }
                gridDiv.style.visibility = 'visible';
            })
            .catch(error => {
                console.error('Errore nel caricamento aggiornamenti:', error);
                gridDiv.style.visibility = 'visible';
            });
    }

    function createGrid() {
        const columnDefs = [
            {
                headerName: '',
                field: 'apri',
                width: 100,
                pinned: 'left',
                cellRenderer: params => {
                    const data = params.data;
                    const dataISO = new Date(data.data).toISOString();
                    return `<a href="/persona/${data.persona_id}?tipo=${data.tipo}&item_id=${data.item_id}&data=${encodeURIComponent(dataISO)}" class="btn btn-sm btn-primary">Apri</a>`;
                }
            },
            {
                headerName: 'Data',
                field: 'data',
                sortable: true,
                filter: 'agDateColumnFilter',
                width: 150,
                valueFormatter: params => {
                    if (!params.value) return '';
                    return new Date(params.value).toLocaleDateString('it-IT', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                },
                sort: 'desc'
            },
            {
                headerName: 'Cognome',
                field: 'cognome',
                sortable: true,
                filter: true,
                width: 150
            },
            {
                headerName: 'Nome',
                field: 'nome',
                sortable: true,
                filter: true,
                width: 150
            },
            {
                headerName: 'Tipo',
                field: 'tipo',
                sortable: true,
                filter: true,
                width: 120,
                cellRenderer: params => {
                    const tipo = params.value;
                    if (tipo === 'servizio') {
                        return '<span class="badge bg-primary">Servizio</span>';
                    } else if (tipo === 'bisogno') {
                        return '<span class="badge bg-info">Bisogno</span>';
                    }
                    return tipo;
                }
            },
            {
                headerName: 'Servizio/Bisogno',
                field: 'item_nome',
                sortable: true,
                filter: true,
                flex: 1,
                minWidth: 200
            },
            {
                headerName: 'Note',
                field: 'note',
                sortable: true,
                filter: true,
                flex: 2,
                minWidth: 300,
                wrapText: true,
                autoHeight: true
            }
        ];

        const gridOptions = {
            columnDefs: columnDefs,
            rowData: gridData,
            defaultColDef: {
                resizable: true,
                sortable: true,
                filter: true
            },
            pagination: false,
            domLayout: 'normal',
            onGridReady: params => {
                gridApi = params.api;
                setupQuickFilter();
            }
        };

        const gridDiv = document.querySelector('#grid-aggiornamenti');
        agGrid.createGrid(gridDiv, gridOptions);
        setupExportButtons();
    }

    function setupQuickFilter() {
        const searchInput = document.getElementById('searchInput');
        searchInput.addEventListener('input', (e) => {
            gridApi.setGridOption('quickFilterText', e.target.value);
        });
    }

    function setupExportButtons() {
        const exportCsvBtn = document.getElementById('exportCsvBtn');
        const exportJsonlBtn = document.getElementById('exportJsonlBtn');

        exportCsvBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fetchFullData('csv');
            closeExportDropdown();
        });

        exportJsonlBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fetchFullData('jsonl');
            closeExportDropdown();
        });
    }

    function closeExportDropdown() {
        const toggle = document.getElementById('exportDropdown');
        bootstrap.Dropdown.getOrCreateInstance(toggle).hide();
    }

    // Chiave che identifica un aggiornamento, uguale tra griglia (item_nome) ed export full (nome_aggiornamento).
    // Le date sono troncate al secondo perché la griglia le riceve in formato RFC 1123.
    function aggiornamentoKey(row, nomeItem) {
        const str = String(row.data);
        // Le date "full" sono ISO naive in UTC: senza timezone vanno trattate come UTC, non come ora locale
        const hasTz = /(Z|GMT|[+-]\d{2}:?\d{2})$/.test(str);
        const seconds = Math.floor(Date.parse(hasTz ? str : str + 'Z') / 1000);
        return [row.persona_id, row.tipo, nomeItem, seconds].join('|');
    }

    // Mappa chiave -> posizione nella griglia (dopo filtri e ordinamento)
    function getFilteredRowOrder() {
        const order = new Map();
        let index = 0;
        gridApi.forEachNodeAfterFilterAndSort(node => {
            const key = aggiornamentoKey(node.data, node.data.item_nome);
            if (!order.has(key)) order.set(key, index);
            index++;
        });
        return order;
    }

    function selectFilteredRows(rows, order) {
        return rows
            .filter(row => order.has(aggiornamentoKey(row, row.nome_aggiornamento)))
            .sort((a, b) =>
                order.get(aggiornamentoKey(a, a.nome_aggiornamento)) -
                order.get(aggiornamentoKey(b, b.nome_aggiornamento))
            );
    }

    function fetchFullData(format) {
        const exportQuery = EXPORT_QUERY_MAP[currentQuery] || 'tutti_aggiornamenti_full';
        const today = new Date().toISOString().split('T')[0];
        const prefix = currentQuery === 'primi_accessi' ? 'primi_accessi' : 'aggiornamenti';
        const applyFilters = document.getElementById('exportApplyFilters').checked;
        const filteredOrder = applyFilters ? getFilteredRowOrder() : null;

        return fetch('/q', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: exportQuery })
        })
            .then(r => r.json())
            .then(result => {
                let rows = result.data || [];
                if (filteredOrder) {
                    rows = selectFilteredRows(rows, filteredOrder);
                }
                if (format === 'csv') {
                    downloadCsvFromRows(rows, `${prefix}_${today}.csv`);
                } else {
                    downloadJsonlFromRows(rows, `${prefix}_${today}.jsonl`);
                }
            })
            .catch(err => console.error('Errore export:', err));
    }

    function downloadCsvFromRows(rows, filename) {
        if (!rows.length) return;
        const cols = _export_ordered_fields
        const escape = v => {
            const s = v === null || v === undefined ? '' : String(v);
            return s.includes(',') || s.includes('"') || s.includes('\n')
                ? `"${s.replace(/"/g, '""')}"`
                : s;
        };
        const header = cols.map(escape).join('\t');
        const body = rows.map(row =>
            cols.map(c => {
                let val = row[c];
                return escape(val);
            }).join('\t')
        ).join('\n');
        triggerDownload(`${header}\n${body}`, filename, 'text/csv');
    }

    function downloadJsonlFromRows(rows, filename) {
        const content = rows.map(r => JSON.stringify(
            Object.fromEntries(
                _export_ordered_fields
                .filter(f => f in r)
                .map(f => [f, r[f]])
            )
        )).join('\n');
        triggerDownload(content, filename, 'application/jsonl');
    }

    function triggerDownload(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }

    function showEditModal(personaId, tipo, itemId, dataISO, note, itemNome) {
        const tipoLabel = tipo === 'servizio' ? 'servizio' : 'bisogno';
        const modalHtml = `
            <div class="modal fade" id="editAggModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Modifica aggiornamento per ${tipoLabel} "${itemNome}"</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <label for="editAggNote" class="form-label">Note</label>
                            <textarea id="editAggNote" class="form-control" rows="4" style="resize: vertical; max-height: 200px;">${note}</textarea>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnEditAgg">Salva</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('editAggModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('editAggModal'));
        modal.show();

        document.getElementById('btnEditAgg').addEventListener('click', () => {
            const newNote = document.getElementById('editAggNote').value;
            editAggiornamento(personaId, tipo, itemId, dataISO, newNote);
            modal.hide();
        });

        document.getElementById('editAggModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });
    }

    function editAggiornamento(personaId, tipo, itemId, oldDataISO, newNote) {
        const payload = {
            persona_id: personaId,
            tipo: tipo,
            item_id: itemId,
            old_data: oldDataISO,
            new_note: newNote,
            new_data: new Date().toISOString()
        };

        console.log('Modifica aggiornamento:', payload);

        fetch('/edit-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Aggiornamento modificato:', data);
                if (data.success) {
                    // Ricarica i dati
                    fetchData();
                }
            })
            .catch(error => console.error('Errore nella modifica:', error));
    }

    function deleteAggiornamento(personaId, tipo, itemId, dataISO, cognome, nome) {
        if (!confirm(`Sei sicurə di voler eliminare questo aggiornamento per ${cognome} ${nome}?`)) {
            return;
        }

        const payload = {
            persona_id: personaId,
            tipo: tipo,
            item_id: itemId,
            data: dataISO
        };

        console.log('Eliminazione aggiornamento:', payload);

        fetch('/delete-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Aggiornamento eliminato:', data);
                if (data.success) {
                    // Ricarica i dati
                    fetchData();
                }
            })
            .catch(error => console.error('Errore nell\'eliminazione:', error));
    }

    return { init, showEditModal, deleteAggiornamento };
})();

document.addEventListener('DOMContentLoaded', () => {
    GridAggiornamenti.init();
});
