const PersonaDetail = (() => {

    let personaData = null;
    let serviziMap = {};
    let bisogniMap = {};
    let serviziList = [];
    let bisogniList = [];
    let monitorList = [];
    let monitorMap = {};
    let monitorGridApi = null;

    function init() {
        console.log('Inizializzazione dettaglio persona');
        personaData = window.personaData;
        console.log('Dati persona:', personaData);
        
        fetchServiziBisogni();
        
        // Controlla se ci sono parametri URL per espandere un aggiornamento specifico
        checkUrlParams();
    }

    function checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const tipo = urlParams.get('tipo');
        const itemId = urlParams.get('item_id');
        const dataISO = urlParams.get('data');
        
        if (tipo && itemId && dataISO) {
            // Aspetta che i dati siano caricati e renderizzati
            setTimeout(() => {
                // Espandi l'accordion corretto
                const accordionId = tipo === 'servizio' ? 'collapseServizi' : 'collapseBisogni';
                const accordionElement = document.getElementById(accordionId);
                if (accordionElement) {
                    const bsCollapse = new bootstrap.Collapse(accordionElement, { toggle: true });
                }
                
                // Espandi la sezione dell'aggiornamento specifico
                setTimeout(() => {
                    const sectionId = `${tipo}-${itemId}`;
                    const section = document.getElementById(sectionId);
                    if (section) {
                        section.style.display = 'block';
                        
                        // Trova e evidenzia l'aggiornamento specifico
                        setTimeout(() => {
                            const aggItems = section.querySelectorAll('.aggiornamento-item');
                            for (let item of aggItems) {
                                const badge = item.querySelector('.badge');
                                if (badge) {
                                    const badgeText = badge.textContent.trim();
                                    // Controlla se la data corrisponde (confronto approssimativo)
                                    if (badgeText.includes(new Date(dataISO).toLocaleDateString('it-IT'))) {
                                        // Scrolla fino all'elemento
                                        item.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        // Evidenzia temporaneamente
                                        item.style.backgroundColor = '#fff3cd';
                                        setTimeout(() => {
                                            item.style.backgroundColor = '';
                                        }, 3000);
                                        break;
                                    }
                                }
                            }
                        }, 300);
                    }
                }, 500);
            }, 1000);
        }
    }

    function fetchServiziBisogni() {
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
                serviziList = data.data;
                serviziMap = data.data.reduce((map, servizio) => {
                    map[servizio._id] = servizio.descrizione_servizio || servizio.nome_servizio;
                    return map;
                }, {});
                
                renderServizi();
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
                bisogniList = data.data;
                bisogniMap = data.data.reduce((map, bisogno) => {
                    map[bisogno._id] = bisogno.nome_bisogno;
                    return map;
                }, {});
                
                renderBisogni();
            })
            .catch(error => console.error('Errore nel caricamento bisogni:', error));

        // Fetch monitor
        fetch('/q', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query: 'monitor'
            })
        })
            .then(response => response.json())
            .then(data => {
                monitorList = data.data;
                monitorMap = data.data.reduce((map, monitor) => {
                    map[monitor._id] = monitor.descrizione_monitor || monitor.nome_monitor;
                    return map;
                }, {});
                renderMonitorGrid();
            })
            .catch(error => console.error('Errore nel caricamento monitor:', error));
    }

    function renderServizi() {
        const container = document.getElementById('servizi-content');
        
        let html = `
            <button class="btn btn-sm btn-primary mb-3" onclick="PersonaDetail.showAddItemModal('servizio')">
                + Aggiungi servizio
            </button>
        `;
        
        if (!personaData.servizi || Object.keys(personaData.servizi).length === 0) {
            container.innerHTML = html + '<p class="text-muted">Nessun servizio associato</p>';
            return;
        }

        const serviziIds = Object.keys(personaData.servizi);
        const serviziList = serviziIds.map(id => {
            const nome = serviziMap[id] || id;
            const aggiornamenti = personaData.servizi[id] || [];
            return `
                <div class="servizio-item mb-3">
                    <span class="badge bg-primary" style="cursor: pointer;" onclick="PersonaDetail.toggleAggiornamenti('servizio-${id}')">
                        ${nome} <span class="badge bg-light text-dark ms-1">${aggiornamenti.length}</span>
                    </span>
                    <div id="servizio-${id}" class="aggiornamenti-section" style="display: none;">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <button class="btn btn-sm btn-success" onclick="PersonaDetail.showAddAggModal('servizio', '${id}', '${nome.replace(/'/g, "\\'")}')">
                                + Aggiungi aggiornamento
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="PersonaDetail.removeServizio('${id}', '${nome.replace(/'/g, "\\'")}')">Disiscrivi dal servizio</button>
                        </div>
                        ${renderAggiornamenti(aggiornamenti, 'servizio', id)}
                    </div>
                </div>`;
        }).join('');

        container.innerHTML = html + serviziList;
    }

    function renderBisogni() {
        const container = document.getElementById('bisogni-content');
        
        let html = `
            <button class="btn btn-sm btn-primary mb-3" onclick="PersonaDetail.showAddItemModal('bisogno')">
                + Aggiungi bisogno
            </button>
        `;
        
        if (!personaData.bisogni || Object.keys(personaData.bisogni).length === 0) {
            container.innerHTML = html + '<p class="text-muted">Nessun bisogno associato</p>';
            return;
        }

        const bisogniIds = Object.keys(personaData.bisogni);
        const bisogniItems = bisogniIds.map(id => {
            const bisognoObj = bisogniList.find(b => b._id === id);
            const nome = bisogniMap[id] || id;
            const label = nome;
            const aggiornamenti = personaData.bisogni[id] || [];
            return `
                <div class="bisogno-item mb-3">
                    <span class="badge bg-info" style="cursor: pointer;" onclick="PersonaDetail.toggleAggiornamenti('bisogno-${id}')">
                        ${label} <span class="badge bg-light text-dark ms-1">${aggiornamenti.length}</span>
                    </span>
                    <div id="bisogno-${id}" class="aggiornamenti-section" style="display: none;">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <button class="btn btn-sm btn-success" onclick="PersonaDetail.showAddAggModal('bisogno', '${id}', '${nome.replace(/'/g, "\\'")}')">
                                + Aggiungi aggiornamento
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="PersonaDetail.removeBisogno('${id}', '${nome.replace(/'/g, "\\'")}')">Disiscrivi dal bisogno</button>
                        </div>
                        ${renderAggiornamenti(aggiornamenti, 'bisogno', id)}
                    </div>
                </div>`;
        }).join('');

        container.innerHTML = html + bisogniItems;
    }

    function renderAggiornamenti(aggiornamenti, tipo, itemId) {
        if (!aggiornamenti || aggiornamenti.length === 0) {
            return '<p class="text-muted mt-2 ms-3">Nessun aggiornamento</p>';
        }

        // Ordina dal più recente al più vecchio
        const sorted = [...aggiornamenti].sort((a, b) => {
            return new Date(b.data) - new Date(a.data);
        });

        const aggList = sorted.map(agg => {
            const data = new Date(agg.data).toLocaleDateString('it-IT');
            const dataISO = new Date(agg.data).toISOString();
            return `
                <div class="aggiornamento-item">
                    <div class="d-flex align-items-start">
                        <span class="badge bg-secondary me-2">${data}</span>
                        <div class="flex-grow-1">${agg.note || 'Nessuna nota'}</div>
                        <div class="ms-2">
                            <button class="btn btn-sm btn-outline-primary py-0 px-1" style="font-size: 0.75rem;" onclick="PersonaDetail.showEditAggModal('${tipo}', '${itemId}', '${dataISO}', '${(agg.note || '').replace(/'/g, "\\'").replace(/"/g, '&quot;')}')">✏️</button>
                            <button class="btn btn-sm btn-outline-danger py-0 px-1 ms-1" style="font-size: 0.75rem;" onclick="PersonaDetail.deleteAggiornamento('${tipo}', '${itemId}', '${dataISO}')">🗑️</button>
                        </div>
                    </div>
                </div>`;
        }).join('');

        return `<div class="aggiornamenti-list">${aggList}</div>`;
    }

    function toggleAggiornamenti(sectionId) {
        const section = document.getElementById(sectionId);
        if (section) {
            section.style.display = section.style.display === 'none' ? 'block' : 'none';
        }
    }

    function showAddAggModal(tipo, itemId, itemNome) {
        const tipoLabel = tipo === 'servizio' ? 'servizio' : 'bisogno';
        const now = new Date();
        const localISO = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        const modalHtml = `
            <div class="modal fade" id="addAggModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Aggiornamento per ${tipoLabel} "${itemNome}"</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label for="aggData" class="form-label">Data e ora</label>
                                <input type="datetime-local" id="aggData" class="form-control" value="${localISO}">
                            </div>
                            <label for="aggNote" class="form-label">Note</label>
                            <textarea id="aggNote" class="form-control" rows="4" style="resize: vertical; max-height: 200px;"></textarea>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveAgg">Salva</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('addAggModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('addAggModal'));
        modal.show();

        // Aggiungi listener al bottone salva
        document.getElementById('btnSaveAgg').addEventListener('click', () => {
            const note = document.getElementById('aggNote').value;
            const dataValue = document.getElementById('aggData').value;
            const dataISO = dataValue ? new Date(dataValue).toISOString() : new Date().toISOString();
            saveAggiornamento(tipo, itemId, note, dataISO);
            modal.hide();
        });

        document.getElementById('addAggModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });
    }

    function showEditAggModal(tipo, itemId, dataISO, note) {
        const tipoLabel = tipo === 'servizio' ? 'servizio' : 'bisogno';
        const itemNome = tipo === 'servizio' ? serviziMap[itemId] : bisogniMap[itemId];
        // Converti dataISO in formato locale per datetime-local (YYYY-MM-DDTHH:MM)
        const origDate = new Date(dataISO);
        const localISO = new Date(origDate.getTime() - origDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        const modalHtml = `
            <div class="modal fade" id="editAggModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Modifica aggiornamento per ${tipoLabel} "${itemNome}"</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label for="editAggData" class="form-label">Data e ora</label>
                                <input type="datetime-local" id="editAggData" class="form-control" value="${localISO}">
                            </div>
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

        // Aggiungi listener al bottone salva
        document.getElementById('btnEditAgg').addEventListener('click', () => {
            const newNote = document.getElementById('editAggNote').value;
            const newDataValue = document.getElementById('editAggData').value;
            const newDataISO = newDataValue ? new Date(newDataValue).toISOString() : dataISO;
            editAggiornamento(tipo, itemId, dataISO, newNote, newDataISO);
            modal.hide();
        });

        document.getElementById('editAggModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });
    }

    function saveAggiornamento(tipo, itemId, note, dataISO) {
        const payload = {
            persona_id: personaData._id,
            tipo: tipo,
            item_id: itemId,
            note: note,
            data: dataISO || new Date().toISOString()
        };

        console.log('Salvataggio aggiornamento:', payload);

        fetch('/add-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Aggiornamento salvato:', data);
                if (data.success) {
                    // Aggiorna i dati locali
                    const nuovoAgg = {
                        data: payload.data,
                        note: note
                    };
                    
                    const campo = tipo === 'servizio' ? 'servizi' : 'bisogni';
                    if (!personaData[campo][itemId]) {
                        personaData[campo][itemId] = [];
                    }
                    personaData[campo][itemId].push(nuovoAgg);
                    
                    // Re-renderizza la sezione specifica
                    if (tipo === 'servizio') {
                        renderServizi();
                    } else {
                        renderBisogni();
                    }
                    
                    // Riapri la sezione appena aggiornata
                    setTimeout(() => {
                        const section = document.getElementById(`${tipo}-${itemId}`);
                        if (section) {
                            section.style.display = 'block';
                        }
                    }, 100);
                }
            })
            .catch(error => console.error('Errore nel salvataggio:', error));
    }

    function editAggiornamento(tipo, itemId, oldDataISO, newNote, newDataISO) {
        const payload = {
            persona_id: personaData._id,
            tipo: tipo,
            item_id: itemId,
            old_data: oldDataISO,
            new_note: newNote,
            new_data: newDataISO || new Date().toISOString()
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
                    // Aggiorna i dati locali
                    const campo = tipo === 'servizio' ? 'servizi' : 'bisogni';
                    const aggList = personaData[campo][itemId];
                    
                    // Rimuovi vecchio e aggiungi nuovo
                    const index = aggList.findIndex(agg => new Date(agg.data).toISOString() === oldDataISO);
                    if (index !== -1) {
                        aggList.splice(index, 1);
                    }
                    aggList.push({
                        data: payload.new_data,
                        note: newNote
                    });
                    
                    // Re-renderizza la sezione specifica
                    if (tipo === 'servizio') {
                        renderServizi();
                    } else {
                        renderBisogni();
                    }
                    
                    // Riapri la sezione appena aggiornata
                    setTimeout(() => {
                        const section = document.getElementById(`${tipo}-${itemId}`);
                        if (section) {
                            section.style.display = 'block';
                        }
                    }, 100);
                }
            })
            .catch(error => console.error('Errore nella modifica:', error));
    }

    function deleteAggiornamento(tipo, itemId, dataISO) {
        if (!confirm('Sei sicurə di voler eliminare questo aggiornamento?')) {
            return;
        }

        const payload = {
            persona_id: personaData._id,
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
                    // Aggiorna i dati locali
                    const campo = tipo === 'servizio' ? 'servizi' : 'bisogni';
                    const aggList = personaData[campo][itemId];
                    
                    // Rimuovi l'aggiornamento
                    const index = aggList.findIndex(agg => new Date(agg.data).toISOString() === dataISO);
                    if (index !== -1) {
                        aggList.splice(index, 1);
                    }
                    
                    // Re-renderizza la sezione specifica
                    if (tipo === 'servizio') {
                        renderServizi();
                    } else {
                        renderBisogni();
                    }
                    
                    // Riapri la sezione appena aggiornata
                    setTimeout(() => {
                        const section = document.getElementById(`${tipo}-${itemId}`);
                        if (section) {
                            section.style.display = 'block';
                        }
                    }, 100);
                }
            })
            .catch(error => console.error('Errore nell\'eliminazione:', error));
    }

    function showAddItemModal(tipo) {
        if (tipo === 'bisogno') {
            showAddBisognoModal();
        } else {
            showAddServizioModal();
        }
    }

    function showAddServizioModal() {
        const options = serviziList.map(item => {
            const nome = serviziMap[item._id];
            return `<option value="${item._id}">${nome}</option>`;
        }).join('');

        const modalHtml = `
            <div class="modal fade" id="addItemModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Aggiungi servizio per ${personaData.cognome} ${personaData.nome}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <label for="itemSelect" class="form-label">Seleziona servizio</label>
                            <select id="itemSelect" class="form-select">
                                <option value="">-- Seleziona --</option>
                                ${options}
                            </select>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveItem">Aggiungi</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('addItemModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('addItemModal'));
        modal.show();

        // Inizializza TomSelect
        const selectElement = document.getElementById('itemSelect');
        const tomSelect = new TomSelect(selectElement, {
            create: false,
            sortField: 'text',
            placeholder: 'Cerca servizio...'
        });

        // Aggiungi listener al bottone salva
        document.getElementById('btnSaveItem').addEventListener('click', () => {
            const itemId = tomSelect.getValue();
            if (itemId) {
                saveNewItem('servizio', itemId);
                modal.hide();
            }
        });

        document.getElementById('addItemModal').addEventListener('hidden.bs.modal', function () {
            tomSelect.destroy();
            this.remove();
        });
    }

    function showAddBisognoModal() {
        const modalHtml = `
            <div class="modal fade" id="addItemModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Aggiungi bisogno per ${personaData.cognome} ${personaData.nome}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div>
                                <label for="bisognoSelect" class="form-label">Bisogno</label>
                                <select id="bisognoSelect" class="form-select"></select>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveItem">Aggiungi</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('addItemModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('addItemModal'));
        modal.show();

        const bisognoElement = document.getElementById('bisognoSelect');
        const tomSelect = new TomSelect(bisognoElement, {
            create: false,
            sortField: 'text',
            placeholder: 'Cerca bisogno...'
        });

        bisogniList.forEach(bisogno => {
            const nome = bisogniMap[bisogno._id];
            tomSelect.addOption({ value: bisogno._id, text: nome });
        });

        document.getElementById('btnSaveItem').addEventListener('click', () => {
            const bisognoId = tomSelect.getValue();
            if (bisognoId) {
                saveNewItem('bisogno', bisognoId);
                modal.hide();
            }
        });

        document.getElementById('addItemModal').addEventListener('hidden.bs.modal', function () {
            tomSelect.destroy();
            this.remove();
        });
    }

    function saveNewItem(tipo, itemId) {
        const endpoint = tipo === 'servizio' ? '/add-servizio' : '/add-bisogno';
        const payload = {
            persona_id: personaData._id,
            item_id: itemId
        };

        console.log('Aggiunta nuovo item:', payload);

        fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Item aggiunto:', data);
                if (data.success) {
                    // Aggiorna i dati locali
                    const campo = tipo === 'servizio' ? 'servizi' : 'bisogni';
                    if (!personaData[campo]) {
                        personaData[campo] = {};
                    }
                    personaData[campo][itemId] = [];
                    
                    // Re-renderizza la sezione specifica
                    if (tipo === 'servizio') {
                        renderServizi();
                    } else {
                        renderBisogni();
                    }
                }
            })
            .catch(error => console.error('Errore nell\'aggiunta:', error));
    }

    function renderMonitorGrid() {
        const monitorData = personaData.monitor || {};
        const monitorIds = Object.keys(monitorData);
        console.log('monitorIds estratti:', monitorIds);
        
        const gridDiv = document.querySelector('#monitor-grid');
        if (!gridDiv) {
            console.log('gridDiv non trovato');
            return;
        }
        
        // Se non ci sono monitor, mostra un messaggio
        if (monitorIds.length === 0) {
            console.log('Nessun monitor da visualizzare');
            
            // Se esiste già una griglia, distruggila
            if (monitorGridApi) {
                monitorGridApi.destroy();
                monitorGridApi = null;
            }
            
            gridDiv.innerHTML = '<p class="text-muted">Nessuna situazione da monitorare. Aggiungi una situazione per iniziare.</p>';
            return;
        }
        
        // Prepara le colonne dinamiche
        const columnDefs = [
            {
                headerName: 'Data',
                field: 'data',
                sortable: true,
                filter: true,
                width: 150,
                valueFormatter: params => {
                    if (!params.value) return '';
                    return new Date(params.value).toLocaleDateString('it-IT', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit'
                    });
                },
                // I valori sono stringhe RFC 1123 ("Thu, 16 Apr 2026 ..."): vanno confrontati come date, non come testo
                comparator: (valueA, valueB) => {
                    const timeA = valueA ? new Date(valueA).getTime() : NaN;
                    const timeB = valueB ? new Date(valueB).getTime() : NaN;
                    if (isNaN(timeA) && isNaN(timeB)) return 0;
                    if (isNaN(timeA)) return -1;
                    if (isNaN(timeB)) return 1;
                    return timeA - timeB;
                },
                sort: 'desc'
            }
        ];

        // Aggiungi una colonna per ogni monitor (editabile)
        monitorIds.forEach(monitorId => {
            const monitorNome = monitorMap[monitorId] || monitorId;
            columnDefs.push({
                headerName: monitorNome,
                field: monitorId,
                sortable: true,
                filter: true,
                editable: false,
                resizable: true,
                wrapText: true,
                autoHeight: true,
                cellStyle: { lineHeight: '1.3', padding: '8px' },
                cellEditor: 'agTextCellEditor',
                onCellClicked: params => {
                    // Cella piena: modifica la nota del suo timestamp. Cella vuota: nuovo aggiornamento sulla data della riga
                    const timestamp = params.data[`ts_${monitorId}`];
                    showEditMonitorNoteModal(monitorId, monitorNome, timestamp || params.data.data, params.value || '', !timestamp);
                }
            });
        });

        // Raggruppa per giorno: una riga per giorno. Se una situazione ha più aggiornamenti nello stesso giorno,
        // il k-esimo (in ordine di orario) va nella k-esima riga di quel giorno, così nessuna nota viene sovrascritta.
        // Ogni cella conserva il timestamp esatto in `ts_<monitorId>` per modifiche puntuali.
        const righePerGiorno = {};
        monitorIds.forEach(monitorId => {
            const aggiornamenti = (monitorData[monitorId] || [])
                .map(agg => ({ timestamp: agg.data, time: new Date(agg.data).getTime(), note: agg.note || '' }))
                .sort((a, b) => a.time - b.time);

            const occorrenzePerGiorno = {};
            aggiornamenti.forEach(agg => {
                const giornoKey = new Date(agg.time).toISOString().slice(0, 10);
                const indice = occorrenzePerGiorno[giornoKey] || 0;
                occorrenzePerGiorno[giornoKey] = indice + 1;

                if (!righePerGiorno[giornoKey]) righePerGiorno[giornoKey] = [];
                if (!righePerGiorno[giornoKey][indice]) {
                    righePerGiorno[giornoKey][indice] = { data: agg.timestamp };
                }
                righePerGiorno[giornoKey][indice][monitorId] = agg.note;
                righePerGiorno[giornoKey][indice][`ts_${monitorId}`] = agg.timestamp;
            });
        });

        const rowData = Object.keys(righePerGiorno)
            .sort()
            .flatMap(giornoKey => righePerGiorno[giornoKey]);

        console.log('Monitor grid - Colonne:', columnDefs.length);
        console.log('Monitor grid - Righe:', rowData.length);
        console.log('Raw data', rowData)

        // Se la griglia esiste già, aggiorna colonne e dati
        if (monitorGridApi) {
            monitorGridApi.setGridOption('columnDefs', columnDefs);
            monitorGridApi.setGridOption('rowData', rowData);
            if (rowData.length === 0) {
                monitorGridApi.showNoRowsOverlay();
            } else {
                monitorGridApi.hideOverlay();
            }
            monitorGridApi.sizeColumnsToFit();
            
            // Aggiorna anche il pannello colonne
            createMonitorFieldPanel(columnDefs);
        } else {
           
            const gridOptions = {
                columnDefs: columnDefs,
                rowData: rowData,
                defaultColDef: {
                    sortable: true,
                    filter: true,
                    resizable: true
                },
                editType: 'fullRow',
                overlayNoRowsTemplate: '<span style="padding: 10px; border: 2px solid #ddd; background: #f9f9f9;">Nessun aggiornamento. Clicca su "Aggiungi riga di aggiornamento" per iniziare.</span>'
            };

            gridDiv.innerHTML = ''; 
            
            try {
                monitorGridApi = agGrid.createGrid(gridDiv, gridOptions);
                
                // Usa setTimeout per permettere al DOM di stabilizzarsi
                setTimeout(() => {
                    if (rowData.length === 0) {
                        monitorGridApi.showNoRowsOverlay();
                    }
                    monitorGridApi.sizeColumnsToFit();
                }, 50);
                
                // Crea il pannello di selezione colonne
                createMonitorFieldPanel(columnDefs);
                
                // Setup del filtro globale
                setupMonitorQuickFilter();
        
            } catch (error) {
                console.error('ERRORE nella creazione della griglia:', error);
                console.error('Stack:', error.stack);
            }
        }
    }

    function createMonitorFieldPanel(columnDefs) {
        const panel = document.querySelector('#monitor-field-panel');
        if (!panel) return;
        
        panel.innerHTML = '<h5 class="mb-3">Colonne</h5>';
        
        columnDefs.forEach(colDef => {
            const field = colDef.field;
            const headerName = colDef.headerName;
            const isVisible = !colDef.hide;
            
            const div = document.createElement('div');
            div.className = 'form-check mb-1';
            div.innerHTML = `
                <input class="form-check-input" type="checkbox" id="col-monitor-${field}" ${isVisible ? 'checked' : ''}>
                <label class="form-check-label" for="col-monitor-${field}">${headerName}</label>
            `;
            panel.appendChild(div);
            
            const checkbox = div.querySelector('input');
            checkbox.addEventListener('change', (e) => {
                if (monitorGridApi) {
                    monitorGridApi.setColumnsVisible([field], e.target.checked);
                    monitorGridApi.sizeColumnsToFit();
                }
            });
        });
    }

    function setupMonitorQuickFilter() {
        const searchInput = document.getElementById('monitorSearchInput');
        if (!searchInput) return;
        
        searchInput.addEventListener('input', (e) => {
            if (monitorGridApi) {
                monitorGridApi.setGridOption('quickFilterText', e.target.value);
            }
        });
    }

    function removeOldMonitorAggiornamento(monitorId, oldDataISO, callback) {
        console.log('Rimozione vecchio aggiornamento:', { monitorId, oldDataISO });
        
        if (!personaData.monitor[monitorId]) {
            if (callback) callback();
            return;
        }
        
        // Rimuovi il vecchio aggiornamento dai dati locali
        personaData.monitor[monitorId] = personaData.monitor[monitorId].filter(
            agg => new Date(agg.data).getTime() !== new Date(oldDataISO).getTime()
        );
        
        // Rimuovi anche dal database
        const payload = {
            persona_id: personaData._id,
            tipo: 'monitor',
            item_id: monitorId,
            data: oldDataISO
        };
        
        console.log('Payload rimozione:', payload);
        
        fetch('/remove-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Vecchio aggiornamento rimosso dal DB:', data);
                if (callback) callback();
            })
            .catch(error => {
                console.error('Errore nella rimozione:', error);
                if (callback) callback();
            });
    }

    function updateMonitorAggiornamento(monitorId, oldDataISO, newDataISO, newNote) {
        console.log('Update atomico aggiornamento:', { monitorId, oldDataISO, newDataISO, newNote });
        
        if (!personaData.monitor[monitorId]) {
            console.error('Monitor non trovato:', monitorId);
            return;
        }
        
        const payload = {
            persona_id: personaData._id,
            tipo: 'monitor',
            item_id: monitorId,
            old_data: oldDataISO,
            new_data: newDataISO,
            new_note: newNote
        };
        
        console.log('Payload update:', payload);
        
        fetch('/update-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Aggiornamento modificato nel DB:', data);
                
                if (data.success) {
                    // Aggiorna i dati locali
                    // Rimuovi il vecchio
                    personaData.monitor[monitorId] = personaData.monitor[monitorId].filter(
                        agg => new Date(agg.data).getTime() !== new Date(oldDataISO).getTime()
                    );
                    
                    // Aggiungi il nuovo
                    personaData.monitor[monitorId].push({
                        data: newDataISO,
                        note: newNote
                    });
                    
                    // Riordina per data
                    personaData.monitor[monitorId].sort((a, b) => 
                        new Date(a.data) - new Date(b.data)
                    );
                    
                    renderMonitorGrid();
                } else {
                    alert('Errore nell\'aggiornamento: ' + (data.error || 'Unknown error'));
                }
            })
            .catch(error => {
                console.error('Errore nell\'update:', error);
                alert('Errore nell\'aggiornamento');
            });
    }

    // Timestamp per un nuovo aggiornamento: se la situazione ha già un aggiornamento a quell'orario, avanza di un secondo
    function uniqueMonitorTimestamp(monitorId, timestampISO) {
        const esistenti = new Set((personaData.monitor[monitorId] || []).map(agg => new Date(agg.data).getTime()));
        let time = new Date(timestampISO).getTime();
        while (esistenti.has(time)) {
            time += 1000;
        }
        return new Date(time).toISOString();
    }

    // Inserisce un nuovo aggiornamento senza toccare quelli esistenti (push, non replace)
    function addMonitorAggiornamento(monitorId, timestampISO, note) {
        const payload = {
            persona_id: personaData._id,
            tipo: 'monitor',
            item_id: monitorId,
            note: note,
            data: uniqueMonitorTimestamp(monitorId, timestampISO)
        };

        fetch('/add-aggiornamento', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    if (!personaData.monitor[monitorId]) {
                        personaData.monitor[monitorId] = [];
                    }
                    personaData.monitor[monitorId].push({ data: payload.data, note: note });
                    renderMonitorGrid();
                } else {
                    alert('Errore nel salvataggio: ' + (data.error || 'Unknown error'));
                }
            })
            .catch(error => {
                console.error('Errore nel salvataggio dell\'aggiornamento:', error);
                alert('Errore nel salvataggio dell\'aggiornamento');
            });
    }

    function showEditMonitorNoteModal(monitorId, monitorNome, data, currentNote, isNuovo) {
        const dataFormatted = new Date(data).toLocaleDateString('it-IT', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        
        // Formato data per input type="date" (YYYY-MM-DD)
        const dataObj = new Date(data);
        const dataInputValue = dataObj.toISOString().split('T')[0];

        const modalHtml = `
            <div class="modal fade" id="editMonitorNoteModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Modifica Nota - ${monitorNome}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label for="dateInput" class="form-label">Data</label>
                                <input type="date" id="dateInput" class="form-control" value="${dataInputValue}">
                            </div>
                            <label for="noteTextarea" class="form-label">Nota</label>
                            <textarea id="noteTextarea" class="form-control" rows="5" placeholder="Inserisci la nota...">${currentNote}</textarea>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveNote">Salva</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('editMonitorNoteModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('editMonitorNoteModal'));
        modal.show();

        const textarea = document.getElementById('noteTextarea');
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);

        document.getElementById('btnSaveNote').addEventListener('click', () => {
            const newNote = textarea.value.trim();
            const newDate = document.getElementById('dateInput').value;
            
            if (!newNote) {
                alert('La nota non può essere vuota');
                return;
            }
            
            if (!newDate) {
                alert('Seleziona una data');
                return;
            }
            
            // Mantiene l'orario originale se il giorno non cambia, così modificare solo la nota non sposta l'aggiornamento
            const oldDataISO = typeof data === 'string' ? data : new Date(data).toISOString();
            const newDateISO = newDate === dataInputValue
                ? oldDataISO
                : new Date(`${newDate}T${dataObj.toISOString().slice(11)}`).toISOString();

            if (isNuovo) {
                addMonitorAggiornamento(monitorId, newDateISO, newNote);
            } else {
                // Update per timestamp esatto: l'aggiornamento toccato è solo quello della cella
                updateMonitorAggiornamento(monitorId, oldDataISO, newDateISO, newNote);
            }
            modal.hide();
        });

        document.getElementById('editMonitorNoteModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });
    }

    function showAddMonitorRowModal() {
        const modalHtml = `
            <div class="modal fade" id="addMonitorRowModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Aggiungi Riga di Aggiornamento</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <label for="rowDate" class="form-label">Data</label>
                            <input type="date" id="rowDate" class="form-control" value="${new Date().toISOString().split('T')[0]}">
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveRow">Aggiungi</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('addMonitorRowModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('addMonitorRowModal'));
        modal.show();

        document.getElementById('btnSaveRow').addEventListener('click', () => {
            const dateValue = document.getElementById('rowDate').value;
            if (!dateValue) {
                alert('Seleziona una data');
                return;
            }
            
            // Aggiungi una riga vuota con la data
            const newRow = { data: new Date(dateValue).toISOString() };
            
            // Aggiungi la riga alla griglia
            if (monitorGridApi) {
                monitorGridApi.applyTransaction({ add: [newRow] });
                monitorGridApi.sizeColumnsToFit();
            }
            
            modal.hide();
        });

        document.getElementById('addMonitorRowModal').addEventListener('hidden.bs.modal', function () {
            this.remove();
        });
    }

    function showAddMonitorModal() {
        const options = monitorList.map(item => {
            const nome = item.nome_monitor || item.descrizione_monitor;
            return `<option value="${item._id}">${nome}</option>`;
        }).join('');

        const modalHtml = `
            <div class="modal fade" id="addMonitorModal" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Aggiungi Situazione da Monitorare</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <label for="monitorSelect" class="form-label">Seleziona situazione</label>
                            <select id="monitorSelect" class="form-select">
                                <option value="">-- Seleziona --</option>
                                ${options}
                            </select>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Annulla</button>
                            <button type="button" class="btn btn-primary" id="btnSaveMonitor">Aggiungi</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('addMonitorModal');
        if (existingModal) existingModal.remove();

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modal = new bootstrap.Modal(document.getElementById('addMonitorModal'));
        modal.show();

        const selectElement = document.getElementById('monitorSelect');
        const tomSelect = new TomSelect(selectElement, {
            create: true,
            createOnBlur: true,
            sortField: 'text',
            placeholder: 'Cerca o crea nuova situazione...',
            create: function(input) {
                return {
                    value: 'new:' + input,
                    text: input
                };
            }
        });

        document.getElementById('btnSaveMonitor').addEventListener('click', () => {
            const monitorId = tomSelect.getValue();
            if (!monitorId) {
                alert('Seleziona una situazione da monitorare');
                return;
            }
            saveNewMonitor(monitorId);
            modal.hide();
        });

        document.getElementById('addMonitorModal').addEventListener('hidden.bs.modal', function () {
            tomSelect.destroy();
            this.remove();
        });
    }

    function saveNewMonitor(monitorIdOrValue) {
        console.log('saveNewMonitor chiamato con:', monitorIdOrValue);
        
        // Controlla se è una nuova situazione da creare
        if (monitorIdOrValue.startsWith('new:')) {
            const nuovaSituazione = monitorIdOrValue.substring(4);
            console.log('Creazione nuova situazione:', nuovaSituazione);
            
            // Prima crea il monitor nella collection
            const createPayload = {
                nome_monitor: nuovaSituazione.toLowerCase().replace(/\s+/g, '_'),
                descrizione_monitor: nuovaSituazione
            };
            
            fetch('/create-monitor', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(createPayload)
            })
                .then(response => response.json())
                .then(data => {
                    console.log('Monitor creato:', data);
                    if (data.success && data.monitor_id) {
                        // Aggiorna monitorList e monitorMap
                        const newMonitor = {
                            _id: data.monitor_id,
                            nome_monitor: createPayload.nome_monitor,
                            descrizione_monitor: createPayload.descrizione_monitor
                        };
                        monitorList.push(newMonitor);
                        monitorMap[data.monitor_id] = createPayload.descrizione_monitor;
                        
                        // Ora aggiungi alla persona
                        addMonitorToPersona(data.monitor_id);
                    } else {
                        alert('Errore nella creazione della situazione: ' + (data.error || 'Unknown error'));
                    }
                })
                .catch(error => {
                    console.error('Errore nella creazione del monitor:', error);
                    alert('Errore nella creazione della situazione');
                });
        } else {
            // Situazione esistente
            addMonitorToPersona(monitorIdOrValue);
        }
    }
    
    function addMonitorToPersona(monitorId) {
        const payload = {
            persona_id: personaData._id,
            item_id: monitorId
        };

        console.log('Aggiunta monitor alla persona:', payload);

        fetch('/add-monitor', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
            .then(response => {
                console.log('Risposta raw:', response);
                return response.json();
            })
            .then(data => {
                console.log('=== RISPOSTA ADD MONITOR ===');
                console.log('Monitor aggiunto - Risposta completa:', data);
                console.log('data.success:', data.success);
                
                if (data.success) {
                    // Aggiorna i dati locali
                    if (!personaData.monitor) {
                        personaData.monitor = {};
                    }
                    personaData.monitor[monitorId] = [];
                    
                    renderMonitorGrid();
                    
                    console.log('renderMonitorGrid completato');
                } else {
                    console.error('Errore nella risposta:', data);
                    alert('Errore nell\'aggiunta del monitor: ' + (data.error || 'Unknown error'));
                }
            })
            .catch(error => {
                console.error('Errore nell\'aggiunta del monitor:', error);
                alert('Errore nell\'aggiunta del monitor');
            });
    }

    function toggleMonitorGridHeight() {
        const grid = document.getElementById('monitor-grid');
        const btn = document.getElementById('btnToggleMonitorHeight');
        
        if (grid.classList.contains('monitor-grid-normal')) {
            grid.classList.remove('monitor-grid-normal');
            grid.classList.add('monitor-grid-expanded');
            btn.innerHTML = '<i class="bi bi-arrows-collapse"></i> Riduci';
        } else {
            grid.classList.remove('monitor-grid-expanded');
            grid.classList.add('monitor-grid-normal');
            btn.innerHTML = '<i class="bi bi-arrows-expand"></i> Espandi';
        }
    }

    // === Inline Editing Functions ===
    
    async function fetchUniqueValues(fieldName) {
        try {
            const response = await fetch(`/unique-values/${fieldName}`);
            const data = await response.json();
            return data.values || [];
        } catch (error) {
            console.error('Errore caricamento valori unici:', error);
            return [];
        }
    }

    async function editField(fieldName) {
        const fieldElement = document.querySelector(`[data-field="${fieldName}"]`);
        if (!fieldElement) return;

        const fieldType = fieldElement.dataset.type;
        const valueSpan = fieldElement.querySelector('.field-value');
        const editBtn = fieldElement.querySelector('.edit-btn');
        const currentValue = valueSpan.textContent.trim();

        // Nascondi valore e pulsante edit
        valueSpan.style.display = 'none';
        editBtn.style.display = 'none';

        // Crea il controllo appropriato
        let editControl;
        if (fieldType === 'date') {
            editControl = document.createElement('input');
            editControl.type = 'date';
            editControl.className = 'form-control form-control-sm d-inline-block';
            editControl.style.width = '180px';
            // Converti da formato italiano a YYYY-MM-DD se necessario
            if (currentValue && currentValue.includes('/')) {
                const parts = currentValue.split('/');
                if (parts.length === 3) {
                    editControl.value = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
            } else {
                editControl.value = currentValue;
            }
        } else if (fieldType === 'select') {
            editControl = document.createElement('select');
            editControl.className = 'form-select form-select-sm d-inline-block';
            editControl.style.width = '180px';
            
            const options = JSON.parse(fieldElement.dataset.options || '[]');
            options.forEach(opt => {
                const option = document.createElement('option');
                option.value = opt;
                option.textContent = opt;
                if (opt === currentValue) option.selected = true;
                editControl.appendChild(option);
            });
        } else if (fieldType === 'tom-select') {
            editControl = document.createElement('select');
            editControl.className = 'form-select form-select-sm d-inline-block tom-select-inline';
            editControl.style.width = '250px';
            editControl.id = `edit-${fieldName}`;
            
            // Carica valori unici e inizializza tom-select
            const uniqueValues = await fetchUniqueValues(fieldName);
            uniqueValues.forEach(val => {
                const option = document.createElement('option');
                option.value = val;
                option.textContent = val;
                if (val === currentValue) option.selected = true;
                editControl.appendChild(option);
            });
            
            // Aggiungi option per valore corrente se non è nella lista
            if (currentValue && !uniqueValues.includes(currentValue)) {
                const option = document.createElement('option');
                option.value = currentValue;
                option.textContent = currentValue;
                option.selected = true;
                editControl.prepend(option);
            }
        } else {
            // text
            editControl = document.createElement('input');
            editControl.type = 'text';
            editControl.className = 'form-control form-control-sm d-inline-block';
            editControl.style.width = '250px';
            editControl.value = currentValue;
        }

        // Crea pulsanti conferma/annulla
        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn btn-sm btn-success ms-2';
        saveBtn.innerHTML = '✓';
        saveBtn.onclick = () => saveFieldUpdate(fieldName);

        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'btn btn-sm btn-secondary ms-1';
        cancelBtn.innerHTML = '✕';
        cancelBtn.onclick = () => cancelFieldEdit(fieldName);

        // Inserisci i controlli
        valueSpan.after(editControl, saveBtn, cancelBtn);

        // Inizializza tom-select se necessario
        if (fieldType === 'tom-select') {
            const tomSelectInstance = new TomSelect(`#edit-${fieldName}`, {
                create: true,
                sortField: {
                    field: "text",
                    direction: "asc"
                }
            });
            editControl.tomSelectInstance = tomSelectInstance;
        }

        // Focus sul controllo
        if (fieldType === 'tom-select') {
            setTimeout(() => editControl.tomSelectInstance.focus(), 100);
        } else {
            editControl.focus();
        }

        // Salva con Enter (solo per input di testo e date)
        if (fieldType === 'text' || fieldType === 'date') {
            editControl.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    saveFieldUpdate(fieldName);
                }
            });
        }
    }

    async function saveFieldUpdate(fieldName) {
        const fieldElement = document.querySelector(`[data-field="${fieldName}"]`);
        if (!fieldElement) return;

        const fieldType = fieldElement.dataset.type;
        let editControl;

        if (fieldType === 'tom-select') {
            editControl = document.getElementById(`edit-${fieldName}`);
            var newValue = editControl.tomSelectInstance.getValue();
        } else {
            editControl = fieldElement.querySelector('input, select');
            var newValue = editControl.value;
        }

        if (!newValue) {
            alert('Il campo non può essere vuoto');
            return;
        }

        try {
            const response = await fetch('/update-persona', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    persona_id: personaData._id,
                    field_name: fieldName,
                    field_value: newValue
                })
            });

            const result = await response.json();

            if (result.success) {
                // Aggiorna il valore visualizzato
                const valueSpan = fieldElement.querySelector('.field-value');
                
                // Formatta la data se necessario
                if (fieldType === 'date' && newValue) {
                    const dateParts = newValue.split('-');
                    if (dateParts.length === 3) {
                        valueSpan.textContent = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`;
                    } else {
                        valueSpan.textContent = newValue;
                    }
                    
                    // Se è data_nascita, aggiorna anche l'età
                    if (fieldName === 'data_nascita') {
                        // Ricarica la pagina per aggiornare l'età
                        location.reload();
                        return;
                    }
                } else {
                    valueSpan.textContent = newValue;
                }

                // Aggiorna i dati locali
                personaData[fieldName] = newValue;

                // Rimuovi i controlli di edit e ripristina la visualizzazione
                cancelFieldEdit(fieldName, false);

                // Mostra messaggio di successo
                console.log('Campo aggiornato con successo');
            } else {
                alert('Errore nell\'aggiornamento: ' + (result.error || 'Errore sconosciuto'));
            }
        } catch (error) {
            console.error('Errore nell\'aggiornamento del campo:', error);
            alert('Errore nella comunicazione con il server');
        }
    }

    function cancelFieldEdit(fieldName, restoreValue = true) {
        const fieldElement = document.querySelector(`[data-field="${fieldName}"]`);
        if (!fieldElement) return;

        const fieldType = fieldElement.dataset.type;
        const valueSpan = fieldElement.querySelector('.field-value');
        const editBtn = fieldElement.querySelector('.edit-btn');

        // Rimuovi i controlli di edit
        if (fieldType === 'tom-select') {
            const editControl = document.getElementById(`edit-${fieldName}`);
            if (editControl && editControl.tomSelectInstance) {
                editControl.tomSelectInstance.destroy();
            }
        }

        const controls = fieldElement.querySelectorAll('input, select, button:not(.edit-btn)');
        controls.forEach(control => control.remove());

        // Ripristina la visualizzazione
        valueSpan.style.display = 'inline';
        editBtn.style.display = 'inline';
    }

    function deletePersona() {
        const nome = `${personaData.cognome} ${personaData.nome}`;
        if (!confirm(`Sei sicurə di voler eliminare definitivamente la scheda di "${nome}"?\nQuesta operazione non può essere annullata.`)) {
            return;
        }

        fetch('/delete-persona', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ persona_id: personaData._id })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    const modalHtml = `
                        <div class="modal fade" id="deleteSuccessModal" tabindex="-1">
                            <div class="modal-dialog modal-dialog-centered">
                                <div class="modal-content">
                                    <div class="modal-header">
                                        <h5 class="modal-title">Scheda eliminata</h5>
                                    </div>
                                    <div class="modal-body">
                                        La scheda di <strong>${nome}</strong> è stata eliminata con successo.
                                    </div>
                                    <div class="modal-footer">
                                        <button type="button" class="btn btn-primary" id="btnDeleteSuccessOk">OK</button>
                                    </div>
                                </div>
                            </div>
                        </div>`;
                    document.body.insertAdjacentHTML('beforeend', modalHtml);
                    const modal = new bootstrap.Modal(document.getElementById('deleteSuccessModal'), { backdrop: 'static', keyboard: false });
                    modal.show();
                    document.getElementById('btnDeleteSuccessOk').addEventListener('click', () => {
                        window.location.href = '/persone';
                    });
                } else {
                    alert('Errore durante l\'eliminazione della scheda.');
                    console.error('Errore eliminazione persona:', data);
                }
            })
            .catch(error => {
                alert('Errore durante l\'eliminazione della scheda.');
                console.error('Errore eliminazione persona:', error);
            });
    }

    function removeServizio(servizioId, servizioNome) {
        if (!confirm(`Sei sicurə di voler disiscrivere ${personaData.cognome} ${personaData.nome} dal servizio "${servizioNome}"?\nVerranno eliminati anche tutti gli aggiornamenti associati.`)) {
            return;
        }

        fetch('/remove-servizio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ persona_id: personaData._id, servizio_id: servizioId })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    // Aggiorna i dati locali
                    delete personaData.servizi[servizioId];

                    const modalHtml = `
                        <div class="modal fade" id="removeServizioSuccessModal" tabindex="-1">
                            <div class="modal-dialog modal-dialog-centered">
                                <div class="modal-content">
                                    <div class="modal-header">
                                        <h5 class="modal-title">Disiscrizione completata</h5>
                                    </div>
                                    <div class="modal-body">
                                        La disiscrizione dal servizio <strong>${servizioNome}</strong> è avvenuta con successo.
                                    </div>
                                    <div class="modal-footer">
                                        <button type="button" class="btn btn-primary" id="btnRemoveServizioOk">OK</button>
                                    </div>
                                </div>
                            </div>
                        </div>`;

                    let existingModal = document.getElementById('removeServizioSuccessModal');
                    if (existingModal) existingModal.remove();

                    document.body.insertAdjacentHTML('beforeend', modalHtml);
                    const modal = new bootstrap.Modal(document.getElementById('removeServizioSuccessModal'), { backdrop: 'static', keyboard: false });
                    modal.show();

                    document.getElementById('btnRemoveServizioOk').addEventListener('click', () => {
                        modal.hide();
                        renderServizi();
                    });

                    document.getElementById('removeServizioSuccessModal').addEventListener('hidden.bs.modal', function () {
                        this.remove();
                    });
                } else {
                    alert('Errore durante la disiscrizione dal servizio.');
                    console.error('Errore disiscrizione servizio:', data);
                }
            })
            .catch(error => {
                alert('Errore durante la disiscrizione dal servizio.');
                console.error('Errore disiscrizione servizio:', error);
            });
    }

    function removeBisogno(bisognoId, bisognoNome) {
        if (!confirm(`Sei sicurə di voler disiscrivere ${personaData.cognome} ${personaData.nome} dal bisogno "${bisognoNome}"?\nVerranno eliminati anche tutti gli aggiornamenti associati.`)) {
            return;
        }

        fetch('/remove-bisogno', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ persona_id: personaData._id, bisogno_id: bisognoId })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    delete personaData.bisogni[bisognoId];

                    const modalHtml = `
                        <div class="modal fade" id="removeBisognoSuccessModal" tabindex="-1">
                            <div class="modal-dialog modal-dialog-centered">
                                <div class="modal-content">
                                    <div class="modal-header">
                                        <h5 class="modal-title">Disiscrizione completata</h5>
                                    </div>
                                    <div class="modal-body">
                                        La disiscrizione dal bisogno <strong>${bisognoNome}</strong> è avvenuta con successo.
                                    </div>
                                    <div class="modal-footer">
                                        <button type="button" class="btn btn-primary" id="btnRemoveBisognoOk">OK</button>
                                    </div>
                                </div>
                            </div>
                        </div>`;

                    let existingModal = document.getElementById('removeBisognoSuccessModal');
                    if (existingModal) existingModal.remove();

                    document.body.insertAdjacentHTML('beforeend', modalHtml);
                    const modal = new bootstrap.Modal(document.getElementById('removeBisognoSuccessModal'), { backdrop: 'static', keyboard: false });
                    modal.show();

                    document.getElementById('btnRemoveBisognoOk').addEventListener('click', () => {
                        modal.hide();
                        renderBisogni();
                    });

                    document.getElementById('removeBisognoSuccessModal').addEventListener('hidden.bs.modal', function () {
                        this.remove();
                    });
                } else {
                    alert('Errore durante la disiscrizione dal bisogno.');
                    console.error('Errore disiscrizione bisogno:', data);
                }
            })
            .catch(error => {
                alert('Errore durante la disiscrizione dal bisogno.');
                console.error('Errore disiscrizione bisogno:', error);
            });
    }

    return { init, toggleAggiornamenti, showAddAggModal, showEditAggModal, showAddItemModal, showAddMonitorModal, showAddMonitorRowModal, deleteAggiornamento, checkUrlParams, toggleMonitorGridHeight, editField, deletePersona, removeServizio, removeBisogno };
})();

document.addEventListener('DOMContentLoaded', () => {
    PersonaDetail.init();
});
