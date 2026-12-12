import json
import pandas as pd

from . import DBI


QUERY_NAMES_MAP = dict()
def q(func):
    """Decorator to register query functions."""
    QUERY_NAMES_MAP[func.__name__] = func
    return func


@q
def get(collection, filters=dict(), projection=dict()):
    """
    Returns all documents from the specified collection.
    """
    return list(DBI.db[collection].find(filters, projection))

@q
def persone(filters=dict(), projection=dict()):
    """
    Returns all documents from the 'persone' collection.
    """
    persone = list(DBI.db['persone'].find(filters, projection))
    df = pd.DataFrame(persone)
    df = df.where(pd.notnull(df), '')
    result = {
        'data': df.to_dict(orient='records',),
        'columns': list(df.columns),
    }
    return result

@q
def servizi(filters=dict(), projection=dict()):
    """
    Returns all documents from the 'servizi' collection.
    """
    servizi = list(DBI.db['servizi'].find(filters, projection))
    
    # Conta quante persone hanno ogni servizio
    persone = list(DBI.db['persone'].find())
    servizi_count = {}
    
    for persona in persone:
        if 'servizi' in persona:
            for servizio_id in persona['servizi'].keys():
                servizi_count[servizio_id] = servizi_count.get(servizio_id, 0) + 1
    
    # Aggiungi il conteggio a ogni servizio
    for servizio in servizi:
        servizio_id = str(servizio['_id'])
        servizio['num_persone'] = servizi_count.get(servizio_id, 0)
    
    df = pd.DataFrame(servizi)
    df = df.where(pd.notnull(df), '')
    result = {
        'data': df.to_dict(orient='records',),
        'columns': list(df.columns),
    }
    return result

@q
def bisogni(filters=dict(), projection=dict()):
    """
    Returns all documents from the 'bisogni' collection, with num_persone count.
    """
    bisogni = list(DBI.db['bisogni'].find(filters, projection))

    # Conta quante persone hanno ogni bisogno
    persone = list(DBI.db['persone'].find())
    bisogni_count = {}
    for persona in persone:
        if 'bisogni' in persona:
            for bisogno_id, aggiornamenti in persona['bisogni'].items():
                bisogni_count[bisogno_id] = bisogni_count.get(bisogno_id, 0) + 1

    for bisogno in bisogni:
        bisogno_id = str(bisogno['_id'])
        bisogno['num_persone'] = bisogni_count.get(bisogno_id, 0)

    df = pd.DataFrame(bisogni)
    df = df.where(pd.notnull(df), '')
    result = {
        'data': df.to_dict(orient='records',),
        'columns': list(df.columns),
    }
    return result

@q
def monitor(filters=dict(), projection=dict()):
    """
    Returns all documents from the 'monitor' collection.
    """
    monitor = list(DBI.db['monitor'].find(filters, projection))
    df = pd.DataFrame(monitor)
    df = df.where(pd.notnull(df), '')
    result = {
        'data': df.to_dict(orient='records',),
        'columns': list(df.columns),
    }
    return result

@q
def persona(persona_id):
    """
    Returns a single document from the 'persone' collection by ID.
    """
    from bson import ObjectId
    persona = DBI.db['persone'].find_one({'_id': ObjectId(persona_id)})
    if persona:
        persona['_id'] = str(persona['_id'])
    return persona

@q
def servizio(servizio_id):
    """
    Returns a single document from the 'servizi' collection by ID.
    """
    from bson import ObjectId
    servizio = DBI.db['servizi'].find_one({'_id': ObjectId(servizio_id)})
    if servizio:
        servizio['_id'] = str(servizio['_id'])
        
        # Conta quante persone hanno questo servizio
        persone = list(DBI.db['persone'].find())
        count = 0
        for persona in persone:
            if 'servizi' in persona and servizio_id in persona['servizi']:
                count += 1
        servizio['num_persone'] = count
    
    return servizio

@q
def bisogno(bisogno_id):
    """
    Returns a single document from the 'bisogni' collection by ID.
    """
    from bson import ObjectId
    bisogno = DBI.db['bisogni'].find_one({'_id': ObjectId(bisogno_id)})
    if bisogno:
        bisogno['_id'] = str(bisogno['_id'])
        
        # Conta quante persone hanno questo bisogni
        persone = list(DBI.db['persone'].find())
        count = 0
        for persona in persone:
            if 'bisogni' in persona and bisogno_id in persona['bisogni']:
                count += 1
        bisogno['num_persone'] = count
    
    return bisogno

@q
def persone_con_servizio(servizio_id):
    """
    Returns all persone that have a specific servizio.
    """
    persone = list(DBI.db['persone'].find())
    persone_con = []
    
    for persona in persone:
        if 'servizi' in persona and servizio_id in persona['servizi']:
            # Copia tutti i campi della persona tranne servizi e bisogni
            persona_data = {k: v for k, v in persona.items() if k not in ['servizi', 'bisogni']}
            persona_data['_id'] = str(persona_data['_id'])
            # Aggiungi il conteggio degli aggiornamenti
            persona_data['num_aggiornamenti'] = len(persona['servizi'][servizio_id])
            persone_con.append(persona_data)
            
    df_persone = pd.DataFrame(persone_con)
    df_persone = df_persone.where(pd.notnull(df_persone), '')
    persone_con = df_persone.to_dict(orient='records')
    
    return persone_con

@q
def persone_con_bisogno(bisogno_id):
    """
    Returns all persone that have a specific bisogno.
    """
    persone = list(DBI.db['persone'].find())
    persone_con = []
    
    for persona in persone:
        if 'bisogni' in persona and bisogno_id in persona['bisogni']:
            # Copia tutti i campi della persona tranne bisogni e bisogni
            persona_data = {k: v for k, v in persona.items() if k not in ['bisogni', 'bisogni']}
            persona_data['_id'] = str(persona_data['_id'])
            # Aggiungi il conteggio degli aggiornamenti
            persona_data['num_aggiornamenti'] = len(persona['bisogni'][bisogno_id])
            persone_con.append(persona_data)
            
    df_persone = pd.DataFrame(persone_con)
    df_persone = df_persone.where(pd.notnull(df_persone), '')
    persone_con = df_persone.to_dict(orient='records')
    
    return persone_con

@q
def aggiornamenti_servizio(servizio_id):
    """
    Returns all aggiornamenti for a specific servizio from all persone.
    """
    persone = list(DBI.db['persone'].find())
    aggiornamenti_list = []
    
    for persona in persone:
        if 'servizi' in persona and servizio_id in persona['servizi']:
            persona_id = str(persona['_id'])
            cognome = persona.get('cognome', '')
            nome = persona.get('nome', '')
            
            for agg in persona['servizi'][servizio_id]:
                aggiornamenti_list.append({
                    'persona_id': persona_id,
                    'cognome': cognome,
                    'nome': nome,
                    'data': agg['data'],
                    'note': agg.get('note', '')
                })
    
    # Ordina dal più recente al più vecchio
    aggiornamenti_list.sort(key=lambda x: x['data'], reverse=True)
    
    return aggiornamenti_list

@q
def aggiornamenti_bisogno(bisogno_id):
    """
    Returns all aggiornamenti for a specific bisogno from all persone.
    """
    persone = list(DBI.db['persone'].find())
    aggiornamenti_list = []
    
    for persona in persone:
        if 'bisogni' in persona and bisogno_id in persona['bisogni']:
            persona_id = str(persona['_id'])
            cognome = persona.get('cognome', '')
            nome = persona.get('nome', '')
            
            for agg in persona['bisogni'][bisogno_id]:
                aggiornamenti_list.append({
                    'persona_id': persona_id,
                    'cognome': cognome,
                    'nome': nome,
                    'data': agg['data'],
                    'note': agg.get('note', '')
                })
    
    # Ordina dal più recente al più vecchio
    aggiornamenti_list.sort(key=lambda x: x['data'], reverse=True)
    
    return aggiornamenti_list


@q
def add_aggiornamento(persona_id, tipo, item_id, note, data):
    """
    Adds an aggiornamento to a servizio, bisogno or monitor for a persona.
    """
    from bson import ObjectId
    from datetime import datetime
    
    # Determina il campo da aggiornare
    if tipo == 'servizio':
        field = 'servizi'
    elif tipo == 'bisogno':
        field = 'bisogni'
    elif tipo == 'monitor':
        field = 'monitor'
    else:
        return {'success': False, 'error': 'Invalid tipo'}
    
    # Crea l'oggetto aggiornamento con data naive
    data_dt = datetime.fromisoformat(data.replace('Z', '+00:00'))
    data_dt = data_dt.replace(tzinfo=None)  # Rimuovi timezone info
    
    aggiornamento = {
        'data': data_dt,
        'note': note
    }
    
    # Update: push aggiornamento nell'array del servizio/bisogno/monitor specifico
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$push': {f'{field}.{item_id}': aggiornamento}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def remove_aggiornamento(persona_id, tipo, item_id, data):
    """
    Removes an aggiornamento from a servizio, bisogno or monitor for a persona.
    """
    from bson import ObjectId
    from datetime import datetime
    
    # Determina il campo da aggiornare
    if tipo == 'servizio':
        field = 'servizi'
    elif tipo == 'bisogno':
        field = 'bisogni'
    elif tipo == 'monitor':
        field = 'monitor'
    else:
        return {'success': False, 'error': 'Invalid tipo'}
    
    # Converti la data in naive datetime
    data_dt = datetime.fromisoformat(data.replace('Z', '+00:00'))
    data_dt = data_dt.replace(tzinfo=None)
    
    # Remove: pull aggiornamento dall'array
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$pull': {f'{field}.{item_id}': {'data': data_dt}}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def update_aggiornamento(persona_id, tipo, item_id, old_data, new_data, new_note):
    """
    Updates an aggiornamento by replacing the entire array.
    This is more robust than pull+push as it's a single atomic operation.
    """
    from bson import ObjectId
    from datetime import datetime
    from email.utils import parsedate_to_datetime
    
    # Determina il campo da aggiornare
    if tipo == 'servizio':
        field = 'servizi'
    elif tipo == 'bisogno':
        field = 'bisogni'
    elif tipo == 'monitor':
        field = 'monitor'
    else:
        return {'success': False, 'error': 'Invalid tipo'}
    
    # Helper per convertire vari formati di data in naive datetime
    def parse_date(date_str):
        try:
            # Prova formato ISO
            dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
            return dt.replace(tzinfo=None)
        except:
            try:
                # Prova formato GMT/HTTP
                dt = parsedate_to_datetime(date_str)
                return dt.replace(tzinfo=None)
            except:
                raise ValueError(f"Invalid date format: {date_str}")
    
    # Converti le date in naive datetime
    old_data_dt = parse_date(old_data)
    new_data_dt = parse_date(new_data)
    
    # Leggi il documento persona
    persona = DBI.db['persone'].find_one({'_id': ObjectId(persona_id)})
    if not persona:
        return {'success': False, 'error': 'Persona not found'}
    
    # Ottieni l'array corrente
    if field not in persona or item_id not in persona[field]:
        return {'success': False, 'error': f'{field}.{item_id} not found'}
    
    current_array = persona[field][item_id]
    
    # Filtra per rimuovere l'elemento con la vecchia data
    filtered_array = [agg for agg in current_array if agg['data'] != old_data_dt]
    
    # Aggiungi il nuovo elemento
    filtered_array.append({
        'data': new_data_dt,
        'note': new_note
    })
    
    # Ordina per data (opzionale, ma utile)
    filtered_array.sort(key=lambda x: x['data'])
    
    # Riscrive l'array completo con $set
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'{field}.{item_id}': filtered_array}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def add_servizio_to_persona(persona_id, servizio_id):
    """
    Adds a new servizio to a persona with empty array.
    """
    from bson import ObjectId
    
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'servizi.{servizio_id}': []}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def add_bisogno_to_persona(persona_id, bisogno_id):
    """
    Adds a new bisogno to a persona with empty array.
    """
    from bson import ObjectId
    
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'bisogni.{bisogno_id}': []}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def add_monitor_to_persona(persona_id, monitor_id):
    """
    Adds a new monitor to a persona with empty array.
    """
    from bson import ObjectId
    
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'monitor.{monitor_id}': []}},
        upsert=False
    )
    
    return {
        'success': result.modified_count > 0 or result.matched_count > 0,
        'modified_count': result.modified_count,
        'matched_count': result.matched_count
    }

@q
def create_monitor(nome_monitor, descrizione_monitor):
    """
    Creates a new monitor situation in the monitor collection.
    """
    new_monitor = {
        'nome_monitor': nome_monitor,
        'descrizione_monitor': descrizione_monitor
    }
    
    result = DBI.db['monitor'].insert_one(new_monitor)
    
    return {
        'success': result.inserted_id is not None,
        'monitor_id': str(result.inserted_id) if result.inserted_id else None
    }

@q
def create_servizio(nome_servizio, descrizione_servizio):
    """
    Creates a new servizio in the servizi collection.
    """
    new_servizio = {
        'nome_servizio': nome_servizio,
        'descrizione_servizio': descrizione_servizio
    }
    result = DBI.db['servizi'].insert_one(new_servizio)
    return {
        'success': result.inserted_id is not None,
        'servizio_id': str(result.inserted_id) if result.inserted_id else None
    }

@q
def create_bisogno(nome_bisogno, descrizione_bisogno):
    """
    Creates a new bisogno in the bisogni collection.
    """
    new_bisogno = {
        'nome_bisogno': nome_bisogno,
        'descrizione_bisogno': descrizione_bisogno
    }
    result = DBI.db['bisogni'].insert_one(new_bisogno)
    return {
        'success': result.inserted_id is not None,
        'bisogno_id': str(result.inserted_id) if result.inserted_id else None
    }

@q
def update_servizio(servizio_id, nome_servizio, descrizione_servizio):
    """
    Updates nome_servizio and descrizione_servizio for a given servizio.
    """
    from bson import ObjectId
    result = DBI.db['servizi'].update_one(
        {'_id': ObjectId(servizio_id)},
        {'$set': {'nome_servizio': nome_servizio, 'descrizione_servizio': descrizione_servizio}}
    )
    return {'success': result.modified_count > 0}

@q
def update_bisogno(bisogno_id, nome_bisogno, descrizione_bisogno):
    """
    Updates nome_bisogno and descrizione_bisogno for a given bisogno.
    """
    from bson import ObjectId
    result = DBI.db['bisogni'].update_one(
        {'_id': ObjectId(bisogno_id)},
        {'$set': {'nome_bisogno': nome_bisogno, 'descrizione_bisogno': descrizione_bisogno}}
    )
    return {'success': result.modified_count > 0}

@q
def delete_servizio(servizio_id):
    """
    Deletes a servizio and removes it from all persone that reference it.
    """
    from bson import ObjectId
    oid = ObjectId(servizio_id)
    sid_str = str(servizio_id)

    # Remove the key from every persona that has it
    persone = list(DBI.db['persone'].find({f'servizi.{sid_str}': {'$exists': True}}))
    for persona in persone:
        DBI.db['persone'].update_one(
            {'_id': persona['_id']},
            {'$unset': {f'servizi.{sid_str}': ''}}
        )

    result = DBI.db['servizi'].delete_one({'_id': oid})
    return {
        'success': result.deleted_count > 0,
        'persone_aggiornate': len(persone)
    }

@q
def delete_bisogno(bisogno_id):
    """
    Deletes a bisogno and removes it from all persone that reference it.
    """
    from bson import ObjectId
    oid = ObjectId(bisogno_id)
    sid_str = str(bisogno_id)

    # Remove the key from every persona that has it
    persone = list(DBI.db['persone'].find({f'bisogni.{sid_str}': {'$exists': True}}))
    for persona in persone:
        DBI.db['persone'].update_one(
            {'_id': persona['_id']},
            {'$unset': {f'bisogni.{sid_str}': ''}}
        )

    result = DBI.db['bisogni'].delete_one({'_id': oid})
    return {
        'success': result.deleted_count > 0,
        'persone_aggiornate': len(persone)
    }

@q
def create_persona(persona_data):
    """
    Creates a new persona document.
    """
    from datetime import datetime
    
    # Aggiungi data inserimento
    persona_data['data_inserimento'] = datetime.now()
    
    # Converti data_nascita da stringa a datetime se presente
    if persona_data.get('data_nascita'):
        persona_data['data_nascita'] = datetime.fromisoformat(persona_data['data_nascita'])
    
    # Inserisci nel database
    result = DBI.db['persone'].insert_one(persona_data)
    
    return {
        'success': result.inserted_id is not None,
        'persona_id': str(result.inserted_id)
    }

@q
def update_persona(persona_id, field_name, field_value):
    """
    Updates a single field of a persona document.
    """
    from bson import ObjectId
    from datetime import datetime
    
    # Converti data_nascita da stringa a datetime se è questo campo
    if field_name == 'data_nascita' and field_value:
        field_value = datetime.fromisoformat(field_value)
    
    # Se aggiorniamo data_nascita, ricalcola anche l'età
    update_data = {field_name: field_value}
    
    if field_name == 'data_nascita' and field_value:
        birth_date = field_value if isinstance(field_value, datetime) else datetime.fromisoformat(field_value)
        today = datetime.now()
        age = today.year - birth_date.year
        month_diff = today.month - birth_date.month
        if month_diff < 0 or (month_diff == 0 and today.day < birth_date.day):
            age -= 1
        update_data['eta'] = age
    
    # Aggiorna il documento
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': update_data}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def get_unique_values(field_name):
    """
    Returns unique values for a specific field from persone collection.
    """
    # Get distinct values, excluding empty strings and None
    values = DBI.db['persone'].distinct(field_name)
    # Filter out empty and None values, and convert to list of strings
    unique_values = [str(v) for v in values if v and str(v).strip()]
    return sorted(set(unique_values))

@q
def tutti_aggiornamenti():
    """
    Returns all aggiornamenti from all persone, servizi and bisogni.
    """
    # Recupera tutte le persone
    persone = list(DBI.db['persone'].find())
    
    # Recupera servizi e bisogni per i nomi
    servizi_list = list(DBI.db['servizi'].find())
    servizi_map = {str(s['_id']): s.get('descrizione_servizio') or s.get('nome_servizio') for s in servizi_list}
    
    bisogni_list = list(DBI.db['bisogni'].find())
    bisogni_map = {str(b['_id']): b.get('nome_bisogno') or b.get('descrizione_bisogno') for b in bisogni_list}
    
    aggiornamenti_list = []
    
    for persona in persone:
        persona_id = str(persona['_id'])
        cognome = persona.get('cognome', '')
        nome = persona.get('nome', '')
        
        # Processa servizi
        if 'servizi' in persona:
            for servizio_id, aggs in persona['servizi'].items():
                servizio_nome = servizi_map.get(servizio_id, servizio_id)
                for agg in aggs:
                    aggiornamenti_list.append({
                        'persona_id': persona_id,
                        'cognome': cognome,
                        'nome': nome,
                        'tipo': 'servizio',
                        'item_id': servizio_id,
                        'item_nome': servizio_nome,
                        'data': agg['data'],
                        'note': agg.get('note', '')
                    })
        
        # Processa bisogni
        if 'bisogni' in persona:
            for bisogno_id, aggs in persona['bisogni'].items():
                bisogno_nome = bisogni_map.get(bisogno_id, bisogno_id)
                for agg in aggs:
                    aggiornamenti_list.append({
                        'persona_id': persona_id,
                        'cognome': cognome,
                        'nome': nome,
                        'tipo': 'bisogno',
                        'item_id': bisogno_id,
                        'item_nome': bisogno_nome,
                        'data': agg['data'],
                        'note': agg.get('note', '')
                    })
    
    # Ordina dal più recente al più vecchio
    aggiornamenti_list.sort(key=lambda x: x['data'], reverse=True)
    
    # Converti in DataFrame
    df = pd.DataFrame(aggiornamenti_list)
    if df.empty:
        return {'data': [], 'columns': []}
    
    df = df.where(pd.notnull(df), '')
    return {
        'data': df.to_dict(orient='records'),
        'columns': list(df.columns)
    }

@q
def primi_accessi():
    """
    Returns the first (oldest) aggiornamento for each persona.
    """
    result = tutti_aggiornamenti()
    data = result.get('data', [])
    if not data:
        return result

    # Keep the oldest record per persona (data is already sorted desc)
    oldest = {}
    for record in data:
        pid = record['persona_id']
        if pid not in oldest or record['data'] < oldest[pid]['data']:
            oldest[pid] = record

    filtered = sorted(oldest.values(), key=lambda x: x['data'], reverse=True)
    return {
        'data': filtered,
        'columns': result.get('columns', [])
    }

@q
def tutti_aggiornamenti_full():
    """
    Like tutti_aggiornamenti but includes all scalar persona fields
    (excluding 'servizi', 'bisogni', 'monitor').
    """
    EXCLUDED_KEYS = {'_id', 'servizi', 'bisogni', 'monitor'}

    persone = list(DBI.db['persone'].find())

    servizi_list = list(DBI.db['servizi'].find())
    servizi_map = {str(s['_id']): s.get('descrizione_servizio') or s.get('nome_servizio') for s in servizi_list}

    bisogni_list = list(DBI.db['bisogni'].find())
    bisogni_map = {str(b['_id']): b.get('nome_bisogno') or b.get('descrizione_bisogno') for b in bisogni_list}

    aggiornamenti_list = []

    for persona in persone:
        persona_id = str(persona['_id'])
        base = {k: v for k, v in persona.items() if k not in EXCLUDED_KEYS}
        base['persona_id'] = persona_id

        if 'servizi' in persona:
            for servizio_id, aggs in persona['servizi'].items():
                servizio_nome = servizi_map.get(servizio_id, servizio_id)
                for agg in aggs:
                    record = dict(base)
                    record.update({
                        'tipo': 'servizio',
                        # 'item_id': servizio_id,
                        # 'item_nome': servizio_nome,
                        'nome_aggiornamento': servizio_nome,
                        'data': agg['data'].isoformat(),
                        'note': agg.get('note', '')
                    })
                    aggiornamenti_list.append(record)

        if 'bisogni' in persona:
            for bisogno_id, aggs in persona['bisogni'].items():
                bisogno_nome = bisogni_map.get(bisogno_id, bisogno_id)
                for agg in aggs:
                    record = dict(base)
                    record.update({
                        'tipo': 'bisogno',
                        # 'item_id': bisogno_id,
                        # 'item_nome': bisogno_nome,
                        'nome_aggiornamento': bisogno_nome,
                        'data': agg['data'].isoformat(),
                        'note': agg.get('note', '')
                    })
                    aggiornamenti_list.append(record)

    aggiornamenti_list.sort(key=lambda x: x['data'], reverse=True)

    df = pd.DataFrame(aggiornamenti_list)
    if df.empty:
        return {'data': [], 'columns': []}
    
    df = df.where(pd.notnull(df), '')
    return {
        'data': df.to_dict(orient='records'),
        'columns': list(df.columns)
    }


@q
def primi_accessi_full():
    """
    Like primi_accessi but includes all scalar persona fields.
    """
    result = tutti_aggiornamenti_full()
    data = result.get('data', [])
    if not data:
        return result

    oldest = {}
    for record in data:
        pid = record['persona_id']
        if pid not in oldest or record['data'] < oldest[pid]['data']:
            oldest[pid] = record

    filtered = sorted(oldest.values(), key=lambda x: x['data'], reverse=True)
    return {
        'data': filtered,
        'columns': result.get('columns', [])
    }


@q
def delete_aggiornamento(persona_id, tipo, item_id, data):
    """
    Deletes an aggiornamento from a servizio or bisogno for a persona.
    """
    from bson import ObjectId
    from datetime import datetime
    
    # Determina il campo da aggiornare
    field = 'servizi' if tipo == 'servizio' else 'bisogni'
    
    # Converti la data da stringa a datetime naive (UTC)
    data_dt = datetime.fromisoformat(data.replace('Z', '+00:00'))
    # Rimuovi timezone info per renderla naive
    data_dt = data_dt.replace(tzinfo=None)
    
    # Recupera il documento
    persona = DBI.db['persone'].find_one({'_id': ObjectId(persona_id)})
    if not persona or field not in persona or item_id not in persona[field]:
        return {'success': False, 'modified_count': 0}
    
    # Recupera l'array degli aggiornamenti
    aggiornamenti = persona[field][item_id]
    
    # Filtra rimuovendo l'aggiornamento con la data corrispondente
    # Confronta le date con tolleranza di 1 secondo
    new_aggiornamenti = []
    found = False
    for agg in aggiornamenti:
        # Assicurati che anche la data dal DB sia naive
        agg_data = agg['data']
        if hasattr(agg_data, 'tzinfo') and agg_data.tzinfo is not None:
            agg_data = agg_data.replace(tzinfo=None)
        
        diff = abs((agg_data - data_dt).total_seconds())
        if diff < 1:  # Se la differenza è meno di 1 secondo
            found = True
            continue  # Skip questo aggiornamento
        new_aggiornamenti.append(agg)
    
    if not found:
        return {'success': False, 'modified_count': 0}
    
    # Aggiorna il documento con il nuovo array
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'{field}.{item_id}': new_aggiornamenti}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def edit_aggiornamento(persona_id, tipo, item_id, old_data, new_note, new_data):
    """
    Edits an aggiornamento in a servizio or bisogno for a persona.
    Strategy: fetch array, modify in Python, update entire array
    """
    from bson import ObjectId
    from datetime import datetime
    
    # Determina il campo da aggiornare
    field = 'servizi' if tipo == 'servizio' else 'bisogni'
    
    # Converti le date a naive (senza timezone)
    old_data_dt = datetime.fromisoformat(old_data.replace('Z', '+00:00'))
    old_data_dt = old_data_dt.replace(tzinfo=None)
    
    new_data_dt = datetime.fromisoformat(new_data.replace('Z', '+00:00'))
    new_data_dt = new_data_dt.replace(tzinfo=None)
    
    # Recupera il documento
    persona = DBI.db['persone'].find_one({'_id': ObjectId(persona_id)})
    if not persona or field not in persona or item_id not in persona[field]:
        return {'success': False, 'modified_count': 0}
    
    # Recupera l'array degli aggiornamenti
    aggiornamenti = persona[field][item_id]
    
    # Trova e sostituisci l'aggiornamento con la data corrispondente
    # Confronta le date con tolleranza di 1 secondo
    found = False
    for agg in aggiornamenti:
        # Assicurati che anche la data dal DB sia naive
        agg_data = agg['data']
        if hasattr(agg_data, 'tzinfo') and agg_data.tzinfo is not None:
            agg_data = agg_data.replace(tzinfo=None)
        
        diff = abs((agg_data - old_data_dt).total_seconds())
        if diff < 1:  # Se la differenza è meno di 1 secondo
            agg['data'] = new_data_dt
            agg['note'] = new_note
            found = True
            break
    
    if not found:
        return {'success': False, 'modified_count': 0}
    
    # Aggiorna il documento con l'array modificato
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$set': {f'{field}.{item_id}': aggiornamenti}}
    )
    
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def delete_persona(persona_id):
    """
    Deletes a persona document from the 'persone' collection.
    """
    from bson import ObjectId
    result = DBI.db['persone'].delete_one({'_id': ObjectId(persona_id)})
    return {
        'success': result.deleted_count > 0,
        'deleted_count': result.deleted_count
    }

@q
def remove_servizio_from_persona(persona_id, servizio_id):
    """
    Removes a servizio (and all its aggiornamenti) from a persona.
    """
    from bson import ObjectId
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$unset': {f'servizi.{servizio_id}': ''}}
    )
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def remove_bisogno_from_persona(persona_id, bisogno_id):
    """
    Removes a bisogno (and all its aggiornamenti) from a persona.
    """
    from bson import ObjectId
    result = DBI.db['persone'].update_one(
        {'_id': ObjectId(persona_id)},
        {'$unset': {f'bisogni.{bisogno_id}': ''}}
    )
    return {
        'success': result.modified_count > 0,
        'modified_count': result.modified_count
    }

@q
def global_search_field_groups():
    """
    Returns field groups for global search:
      - top-level scalar fields of the persone collection
      - distinct names of servizi, bisogni, monitor
    """
    persona_doc = DBI.db['persone'].find_one()
    persona_fields = [k for k in persona_doc.keys() if k != '_id'] if persona_doc else []

    servizi_docs = list(DBI.db['servizi'].find({}, {'descrizione_servizio': 1, 'nome_servizio': 1}))
    servizi_names = sorted(
        {s.get('descrizione_servizio') or s.get('nome_servizio', '') for s in servizi_docs} - {''})

    bisogni_docs = list(DBI.db['bisogni'].find({}, {'nome_bisogno': 1}))
    bisogni_names = sorted(
        {b.get('nome_bisogno', '') for b in bisogni_docs} - {''})

    monitor_docs = list(DBI.db['monitor'].find({}, {'descrizione_monitor': 1, 'nome_monitor': 1}))
    monitor_names = sorted(
        {m.get('descrizione_monitor') or m.get('nome_monitor', '') for m in monitor_docs} - {''})

    return [
        {'id': 'persona', 'label': 'Campi persona', 'fields': persona_fields},
        {'id': 'servizi',  'label': 'Nomi servizi',  'fields': servizi_names},
        {'id': 'bisogni',  'label': 'Nomi bisogni',  'fields': bisogni_names},
        {'id': 'monitor',  'label': 'Nomi monitor',  'fields': monitor_names},
    ]


@q
def global_search(fields_by_group, terms):
    """
    Full-text global search across persona scalar fields and nested
    aggiornamenti notes in servizi, bisogni, monitor.

    fields_by_group: dict with optional keys 'persona', 'servizi', 'bisogni', 'monitor'
                     each mapping to a list of selected field/item names.
    terms: list of lowercase search strings (substring match, case-insensitive).
    """
    terms = [str(t).strip().lower() for t in terms if str(t).strip()]
    if not terms:
        return []

    def matches_any(value):
        if value is None:
            return False
        return any(t in str(value).lower() for t in terms)

    active_persona = fields_by_group.get('persona', [])
    active_servizi = fields_by_group.get('servizi', [])
    active_bisogni = fields_by_group.get('bisogni', [])
    active_monitor = fields_by_group.get('monitor', [])
    nothing_selected = not any([active_persona, active_servizi, active_bisogni, active_monitor])

    NESTED_KEYS = {'servizi', 'bisogni', 'monitor', '_id'}
    persone_all = list(DBI.db['persone'].find())
    results = []

    # ── Persona scalar fields ─────────────────────────────────────────────────
    if active_persona or nothing_selected:
        search_fields = (
            [f for f in active_persona if f not in NESTED_KEYS]
            if active_persona
            else [k for k in (persone_all[0].keys() if persone_all else []) if k not in NESTED_KEYS]
        )
        for persona in persone_all:
            for field in search_fields:
                val = persona.get(field)
                if matches_any(val):
                    results.append({
                        'tipo': 'persona',
                        'persona_id': str(persona['_id']),
                        'nome': persona.get('nome', ''),
                        'cognome': persona.get('cognome', ''),
                        'campo': field,
                        'valore': str(val),
                    })

    # ── Helper: search nested aggiornamenti ───────────────────────────────────
    def search_nested(group_key, collection_name, name_fields, persona_field, active_names):
        all_docs = list(DBI.db[collection_name].find())
        docs = (
            [d for d in all_docs
             if any(d.get(nf) == name for nf in name_fields for name in active_names)]
            if active_names else all_docs
        )
        for doc in docs:
            doc_id = str(doc['_id'])
            label = next((doc.get(nf) for nf in name_fields if doc.get(nf)), doc_id)
            for persona in persone_all:
                for agg in persona.get(persona_field, {}).get(doc_id, []):
                    note = agg.get('note', '') or ''
                    if matches_any(note):
                        results.append({
                            'tipo': group_key,
                            'nome_tipo': label,
                            'persona_id': str(persona['_id']),
                            'nome': persona.get('nome', ''),
                            'cognome': persona.get('cognome', ''),
                            'data': str(agg.get('data', '')),
                            'note': note,
                        })

    if active_servizi or nothing_selected:
        search_nested('servizi', 'servizi',
                      ['descrizione_servizio', 'nome_servizio'], 'servizi', active_servizi)
    if active_bisogni or nothing_selected:
        search_nested('bisogni', 'bisogni',
                      ['nome_bisogno'], 'bisogni', active_bisogni)
    if active_monitor or nothing_selected:
        search_nested('monitor', 'monitor',
                      ['descrizione_monitor', 'nome_monitor'], 'monitor', active_monitor)

    return results

# ---------------------------------------------------------------------------
# Report summary
# Estensione: un filtro di persona (es. genere) si aggiunge con @report_filter('nome')
# e diventa una clausola Mongo. Il periodo è gestito in Python dal contesto (ctx).
# Una voce si aggiunge con @report_item('chiave', 'Etichetta'); riceve ctx con
# 'da', 'a' (estremi del periodo) e 'persons' (persone già filtrate).
# ---------------------------------------------------------------------------

REPORT_FILTERS = dict()
REPORT_ITEMS = []
TIME_FILTERS = {'periodo'}  # gestiti da _report_context, non come clausola Mongo
UPDATE_FIELDS = ('servizi', 'bisogni', 'monitor')

def report_filter(name):
    """Registra un costruttore di clausola Mongo: func(value) -> dict Mongo."""
    def deco(func):
        REPORT_FILTERS[name] = func
        return func
    return deco

def report_item(key, label, split_by=None, section=None):
    """Registra una voce del riepilogo: func(ctx) -> dict con 'value' oppure 'table'.
    split_by: nome del report_filter che suddivide la voce (sezione in UI).
    section: titolo della sezione in UI, per voci che non derivano da un report_filter."""
    def deco(func):
        REPORT_ITEMS.append({'key': key, 'label': label, 'split_by': split_by, 'section': section, 'func': func})
        return func
    return deco

def _norm_expr(field):
    """Espressione Mongo: campo come stringa, senza spazi ai bordi, maiuscolo."""
    return {'$toUpper': {'$trim': {'input': {'$toString': {'$ifNull': [field, '']}}}}}

def _build_report_filter(filters):
    clauses = []
    for name, value in (filters or {}).items():
        if value in (None, '', [], {}):
            continue
        if name in TIME_FILTERS:
            continue
        if name not in REPORT_FILTERS:
            raise ValueError(f'Filtro report "{name}" non supportato')
        clauses.append(REPORT_FILTERS[name](value))
    return {'$and': clauses} if clauses else {}

@report_filter('genere')
def _rf_genere(value):
    """value: lista di 'M', 'F', 'ALTRO' (ALTRO = tutto il resto: qualsiasi valore diverso da M e F, anche vuoto)."""
    values = value if isinstance(value, list) else [value]
    values = {str(v).strip().upper() for v in values}
    unknown = values - {'M', 'F', 'ALTRO'}
    if unknown:
        raise ValueError(f'Genere non supportato: {", ".join(sorted(unknown))}')
    conditions = []
    codes = [c for c in ('M', 'F') if c in values]
    if codes:
        conditions.append({'$in': [_norm_expr('$genere'), codes]})
    if 'ALTRO' in values:
        conditions.append({'$not': [{'$in': [_norm_expr('$genere'), ['M', 'F']]}]})
    return {'$expr': {'$or': conditions}}

def _parse_periodo(periodo):
    """Converte {'da', 'a'} (YYYY-MM-DD, opzionali) in (inizio, ultimo giorno incluso) come datetime naive.
    Con 'da' valorizzato e 'a' vuoto, la fine è oggi."""
    from datetime import datetime
    periodo = periodo or {}
    da = datetime.strptime(periodo['da'], '%Y-%m-%d') if periodo.get('da') else None
    a = datetime.strptime(periodo['a'], '%Y-%m-%d') if periodo.get('a') else None
    if da is not None and a is None:
        a = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    return da, a

def _periodo_bounds(periodo):
    """(inizio, fine esclusa) come datetime naive, None se assenti."""
    from datetime import timedelta
    da, a = _parse_periodo(periodo)
    return da, (a + timedelta(days=1) if a is not None else None)

def _shift_months(dt, months):
    """Sposta una data di N mesi (negativi = indietro), fermandosi all'ultimo giorno del mese se necessario."""
    import calendar
    year, month = divmod(dt.year * 12 + dt.month - 1 + months, 12)
    month += 1
    return dt.replace(year=year, month=month, day=min(dt.day, calendar.monthrange(year, month)[1]))

def _periodi_confronto(periodo):
    """Periodi di confronto (inizio, fine esclusa) per 'mese_scorso' e 'anno_precedente'; None senza inizio e fine.
    'mese_scorso': con 'a' vuoto (periodo corrente) è lo stesso periodo di un mese fa;
    con 'a' valorizzato è l'intervallo precedente di pari durata (X-delta -> X).
    'anno_precedente': lo stesso periodo di un anno fa."""
    from datetime import timedelta
    periodo = periodo or {}
    da, a = _parse_periodo(periodo)
    if da is None or a is None or a < da:
        return None
    if periodo.get('a'):
        giorni = (a - da).days + 1
        mese = (da - timedelta(days=giorni), da)
    else:
        mese = (_shift_months(da, -1), _shift_months(a, -1) + timedelta(days=1))
    anno = (_shift_months(da, -12), _shift_months(a, -12) + timedelta(days=1))
    return {'mese_scorso': mese, 'anno_precedente': anno}

def _as_naive_datetime(value):
    """Normalizza una data salvata (datetime o stringa RFC 1123/ISO) in datetime naive, None se non valida."""
    from datetime import datetime
    from email.utils import parsedate_to_datetime
    if isinstance(value, datetime):
        return value.replace(tzinfo=None)
    if isinstance(value, str):
        try:
            return parsedate_to_datetime(value).replace(tzinfo=None)
        except (TypeError, ValueError):
            try:
                return datetime.fromisoformat(value).replace(tzinfo=None)
            except ValueError:
                return None
    return None

def _date_aggiornamenti(aggs):
    """Date valide degli aggiornamenti di un campo (servizi, bisogni o monitor) di una persona."""
    return [d for d in (_as_naive_datetime(agg.get('data')) for agg in aggs) if d is not None]

def _report_context(filters):
    """Carica una sola volta le persone filtrate (per genere) con le date utili a tutte le voci."""
    da, a = _periodo_bounds((filters or {}).get('periodo'))
    mongo_filter = _build_report_filter(filters)
    nomi_servizi = {str(s['_id']): s.get('descrizione_servizio') or s.get('nome_servizio') or str(s['_id'])
                    for s in DBI.db['servizi'].find({}, {'nome_servizio': 1, 'descrizione_servizio': 1})}
    nomi_bisogni = {str(b['_id']): b.get('descrizione_bisogno') or b.get('nome_bisogno') or str(b['_id'])
                    for b in DBI.db['bisogni'].find({}, {'nome_bisogno': 1, 'descrizione_bisogno': 1})}
    persons = []
    for p in DBI.db['persone'].find(mongo_filter, {'genere': 1, 'luogo_nascita': 1, 'data_inserimento': 1, 'servizi': 1, 'bisogni': 1, 'monitor': 1}):
        persons.append({
            'genere': _norm_label(p.get('genere')),
            'luogo_nascita': _norm_label(p.get('luogo_nascita')),
            'registrazione': _as_naive_datetime(p.get('data_inserimento')),
            'aggiornamenti': [d for field in UPDATE_FIELDS
                              for aggs in (p.get(field) or {}).values()
                              for d in _date_aggiornamenti(aggs)],
            'servizi': {sid: _date_aggiornamenti(aggs) for sid, aggs in (p.get('servizi') or {}).items()},
            'bisogni': {bid: _date_aggiornamenti(aggs) for bid, aggs in (p.get('bisogni') or {}).items()},
        })
    return {'da': da, 'a': a, 'periodo': da is not None or a is not None, 'persons': persons,
            'nomi_servizi': nomi_servizi, 'nomi_bisogni': nomi_bisogni}

def _norm_label(value):
    """Testo per raggruppare: senza spazi ai bordi, maiuscolo; vuoto -> NON SPECIFICATO."""
    return str(value or '').strip().upper() or 'NON SPECIFICATO'

def _in_periodo(dt, ctx):
    """True se dt (datetime naive) cade nel periodo; senza periodo basta che la data sia valida."""
    return dt is not None and (ctx['da'] is None or dt >= ctx['da']) and (ctx['a'] is None or dt < ctx['a'])

def _persone_attive(ctx):
    """Persone con registrazione o aggiornamento nel periodo (tutte, senza periodo)."""
    if not ctx['periodo']:
        return ctx['persons']
    return [p for p in ctx['persons']
            if _in_periodo(p['registrazione'], ctx) or any(_in_periodo(d, ctx) for d in p['aggiornamenti'])]

@report_item('accessi_totali', 'Accessi totali')
def _ri_accessi_totali(ctx):
    """Totale degli aggiornamenti (servizi, bisogni, monitor) nel periodo."""
    return {'value': sum(1 for p in ctx['persons'] for d in p['aggiornamenti'] if _in_periodo(d, ctx))}

@report_item('numero_persone', 'Numero persone')
def _ri_numero_persone(ctx):
    """Persone uniche con registrazione o aggiornamento nel periodo."""
    return {'value': len(_persone_attive(ctx))}

def _is_nuovo(p, ctx):
    """True se la prima data della persona (registrazione o primo aggiornamento) cade nel periodo."""
    dates = [d for d in [p['registrazione'], *p['aggiornamenti']] if d is not None]
    return bool(dates) and _in_periodo(min(dates), ctx)

@report_item('nuovi_accessi', 'Nuovi accessi')
def _ri_nuovi_accessi(ctx):
    """Una volta per persona: conta se la sua prima data (registrazione o primo aggiornamento) cade nel periodo.
    Senza periodo non ha significato: value è None (in UI mostrato come '-')."""
    if not ctx['periodo']:
        return {'value': None}
    return {'value': sum(1 for p in ctx['persons'] if _is_nuovo(p, ctx))}

def _breakdown_persone(ctx, field):
    """Numero persone (attive nel periodo) suddiviso per il campo normalizzato indicato."""
    counts = {}
    for p in _persone_attive(ctx):
        counts[p[field]] = counts.get(p[field], 0) + 1
    breakdown = [{'key': k, 'value': v} for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]
    return {'value': sum(counts.values()), 'breakdown': breakdown}

@report_item('per_genere', 'Per genere', split_by='genere')
def _ri_per_genere(ctx):
    """Numero persone suddiviso per genere."""
    return _breakdown_persone(ctx, 'genere')

@report_item('per_luogo_nascita', 'Per luogo di nascita', split_by='luogo_nascita')
def _ri_per_luogo_nascita(ctx):
    """Numero persone suddiviso per luogo di nascita."""
    return _breakdown_persone(ctx, 'luogo_nascita')

CATALOGO_COLUMNS = [
    {'key': 'persone', 'label': 'Pers. tot.'},
    {'key': 'nuovi', 'label': 'Nuovi acc.'},
    {'key': 'aggiornamenti', 'label': 'Agg.'},
]

def _tabella_catalogo(ctx, campo, nomi):
    """Tabella con una riga per voce del catalogo (in ordine alfabetico); campo è 'servizi' o 'bisogni'.
    Persone totali: con almeno un aggiornamento della voce nel periodo; aggiornamenti: quelli della voce nel periodo;
    nuovi accessi: persone nuove (prima data nel periodo) con la voce nel periodo. Senza periodo i nuovi sono None."""
    rows = []
    for vid, nome in sorted(nomi.items(), key=lambda kv: kv[1]):
        persone = aggiornamenti = nuovi = 0
        for p in ctx['persons']:
            dates = [d for d in p[campo].get(vid, []) if _in_periodo(d, ctx)]
            if not dates:
                continue
            persone += 1
            aggiornamenti += len(dates)
            if ctx['periodo'] and _is_nuovo(p, ctx):
                nuovi += 1
        rows.append({'key': vid, 'label': nome,
                     'values': {'persone': persone, 'nuovi': nuovi if ctx['periodo'] else None, 'aggiornamenti': aggiornamenti}})
    return {'table': {'columns': CATALOGO_COLUMNS, 'rows': rows}}

@report_item('servizi', 'Servizi', section='Servizi')
def _ri_servizi(ctx):
    """Tabella per servizio (vedi _tabella_catalogo)."""
    return _tabella_catalogo(ctx, 'servizi', ctx['nomi_servizi'])

@report_item('bisogni', 'Bisogni', section='Bisogni')
def _ri_bisogni(ctx):
    """Tabella per bisogno (vedi _tabella_catalogo)."""
    return _tabella_catalogo(ctx, 'bisogni', ctx['nomi_bisogni'])

@q
def report_summary(filters=dict()):
    """
    Riepilogo statistico: esegue tutte le voci registrate con i filtri dati.
    Con un periodo, ogni voce riporta anche i valori dei periodi di confronto (confronti).
    """
    ctx = _report_context(filters)
    periodi = _periodi_confronto((filters or {}).get('periodo'))
    items = []
    for item in REPORT_ITEMS:
        res = item['func'](ctx)
        confronti = None
        if periodi:
            confronti = {nome: item['func']({**ctx, 'da': da, 'a': a, 'periodo': True})
                         for nome, (da, a) in periodi.items()}
        items.append({'key': item['key'], 'label': item['label'], 'split_by': item['split_by'], 'section': item['section'], **res, 'confronti': confronti})
    return {'items': items, 'filters': filters}
