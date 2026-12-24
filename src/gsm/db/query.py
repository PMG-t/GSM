import json
from collections import Counter
from datetime import datetime, timedelta
from itertools import combinations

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
TIME_FILTERS = {'periodo', 'servizi', 'bisogni'}  # gestiti da _report_context/_applica_selezione, non come clausola Mongo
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

def _selezione_catalogo(filters, nome, nomi):
    """Selezione di servizi o bisogni: (id ammessi, tutti) o None. Formato: {'ids': [...], 'tutti': bool}."""
    valore = (filters or {}).get(nome)
    if not valore or not valore.get('ids'):
        return None
    ids = [str(i) for i in valore['ids']]
    sconosciuti = [i for i in ids if i not in nomi]
    if sconosciuti:
        raise ValueError(f'Filtro report "{nome}": voce non trovata ({", ".join(sconosciuti)})')
    return ids, bool(valore.get('tutti'))

def _applica_selezione(ctx):
    """Tiene le persone con i servizi/bisogni selezionati nel periodo di ctx (almeno uno, o tutti).
    I due filtri si combinano in AND. Vale anche per i periodi di confronto."""
    selezioni = [(campo, sel) for campo, sel in (('servizi', ctx.get('sel_servizi')), ('bisogni', ctx.get('sel_bisogni'))) if sel]
    if not selezioni:
        return ctx
    def soddisfa(p, campo, ids, tutti):
        presenti = [any(_in_periodo(d, ctx) for d in p[campo].get(i, [])) for i in ids]
        return all(presenti) if tutti else any(presenti)
    return {**ctx, 'persons': [p for p in ctx['persons']
                               if all(soddisfa(p, campo, ids, tutti) for campo, (ids, tutti) in selezioni)]}

def _report_context(filters):
    """Carica una sola volta le persone filtrate (per genere) con le date utili a tutte le voci."""
    da, a = _periodo_bounds((filters or {}).get('periodo'))
    mongo_filter = _build_report_filter(filters)
    nomi_servizi = {str(s['_id']): s.get('descrizione_servizio') or s.get('nome_servizio') or str(s['_id'])
                    for s in DBI.db['servizi'].find({}, {'nome_servizio': 1, 'descrizione_servizio': 1})}
    nomi_bisogni = {str(b['_id']): b.get('descrizione_bisogno') or b.get('nome_bisogno') or str(b['_id'])
                    for b in DBI.db['bisogni'].find({}, {'nome_bisogno': 1, 'descrizione_bisogno': 1})}
    sel_servizi = _selezione_catalogo(filters, 'servizi', nomi_servizi)
    sel_bisogni = _selezione_catalogo(filters, 'bisogni', nomi_bisogni)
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
            'nomi_servizi': nomi_servizi, 'nomi_bisogni': nomi_bisogni,
            'sel_servizi': sel_servizi, 'sel_bisogni': sel_bisogni}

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
    ctx_corrente = _applica_selezione(ctx)
    items = []
    for item in REPORT_ITEMS:
        res = item['func'](ctx_corrente)
        confronti = None
        if periodi:
            confronti = {nome: item['func'](_applica_selezione({**ctx, 'da': da, 'a': a, 'periodo': True}))
                         for nome, (da, a) in periodi.items()}
        items.append({'key': item['key'], 'label': item['label'], 'split_by': item['split_by'], 'section': item['section'], **res, 'confronti': confronti})
    return {'items': items, 'filters': filters}

# ---------------------------------------------------------------------------
# Dashboard "Abitare in emergenza"
# Solo aggregati: nessun dato individuale. Un conteggio tra 0 e SOGLIA_CELLA viene
# inviato come None (in UI "< 5"). Il filtro di gruppo (condizione, genere, età)
# vale solo per la sezione 02, come nel mockup docs/__legacy-mockup__/abitare.html.
# ---------------------------------------------------------------------------

SOGLIA_CELLA = 5
CATEGORIA_BISOGNO_ABITATIVO = 'Abitativi'
MONITOR_ABITATIVO = 'cond_abitativa'
VOCE_STRADA = 'STRADA'
ALTRI_LAVORI = 'Altri lavori'

# Condizione abitativa: valori normalizzati (maiuscolo, spazi singoli) -> classe. Il resto è 'altra'.
CONDIZIONE_CLASSI = [
    ('strada', 'Strada o sistemazione di fortuna',
     ['STRADA', 'IN STRADA', 'STAZIONE', 'CAPANNA', 'PARCO', 'MACCHINA', 'CAMPER', 'CASA ABBANDONATA',
      'AREA FORLANI', 'AREA FORLANI/CASA GALLO']),
    ('accoglienza', 'Accoglienza temporanea',
     ['ALBERGO', 'ALBERGO SOCIALE', 'HOTEL', 'DORMITORIO', 'RESIDENCE', 'PROGETTO', 'PROGETTO IL SORRISO']),
    ('ospitalita', 'Ospitalità informale',
     ['DA AMICI', 'DA AMICO', 'OSPITE DA AMICI', 'OSPITE DA AMICO', 'PARENTI', 'FAMIGLIA', 'CON AMICI', 'CASA DI ALTRI']),
    ('casa', 'Casa relativamente stabile',
     ['AFFITTO', 'AFFITTO IN NERO', 'CASA', 'CASA POPOLARE', 'CASA CONDIVISA']),
]
CONDIZIONE_ALTRA = ('altra', 'Non classificato')
_CONDIZIONE_PER_VALORE = {valore: classe for classe, _, valori in CONDIZIONE_CLASSI for valore in valori}

# ETHOS: valori (minuscoli, spazi singoli) -> gruppo. Vuoto -> non_compilato; valore non mappato -> altre.
ETHOS_GRUPPI = [
    ('strada', 'Strada o sistemazioni di fortuna', ['strada o sistemazione di fortuna']),
    ('accoglienza', 'Alloggi temporanei e accoglienza', [
        'alloggi temporanei', 'dormitori o strutture di accoglienza notturna',
        'alloggi temporanei / centri di accoglienza', 'centri di accoglienza per persone senza dimora',
        'alloggi o sistemazioni transitorie con accompagnamento sociale (per persone precedentemente senza dimora)',
        'alloggi temporanei con servizio di assistenza', 'dormitori o centri di accoglienza per donne',
        'alloggi per lavoratori immigrati']),
    ('coabitazione', 'Coabitazione temporanea', ['coabitazione temporanea con famiglia o amici']),
    ('altre', 'Altre categorie ETHOS / fuori ETHOS', [
        "mancanza di un contratto d'affitto", 'fuori ethos', "rischio di perdita dell'alloggio",
        'occupazione illegale', 'edifici non rispondenti', 'sotto sfratto']),
]
ETHOS_ETICHETTE = [(key, label) for key, label, _ in ETHOS_GRUPPI] + [('non_compilato', 'Non compilato')]
_ETHOS_PER_VALORE = {valore: key for key, _, valori in ETHOS_GRUPPI for valore in valori}

# Famiglie di mestiere: parole chiave contenute nel mestiere (senza prefisso PRIMA). Primo match vince.
FAMIGLIE_LAVORO = [
    ('Cura e assistenza', ['BADANT', 'COLF', 'ASSISTEN', 'BABYSITTER']),
    ('Edilizia e manutenzione', ['MURATOR', 'IMBIANCHIN', 'EDIL', 'MANOVAL', 'ELETTRIC', 'IDRAUL', 'FALEGNAM',
                                 'PITTOR', 'CARPENT', 'MANUTENZ']),
    ('Ristorazione e turismo', ['CAMERIER', 'CUOC', 'RISTORAZ', 'PIZZAIOL', 'BARISTA', 'PORTIER', 'LAVAPIAT',
                                'ALBERGH', 'HOTEL']),
    ('Logistica e magazzino', ['MAGAZZIN', 'FACCHIN', 'LOGISTIC', 'AUTISTA', 'CORRIER']),
    ('Pulizie', ['PULIZI', 'PULITOR', 'LAVAN']),
    ('Agricoltura', ['AGRICOL', 'BRACCIANT', 'CAMPAGN']),
]

ETA_CLASSI = [('under35', 'Meno di 35'), ('35_54', '35–54'), ('over55', '55 e oltre')]
FILTRI_DASHBOARD = {
    'condizione': {classe for classe, _, _ in CONDIZIONE_CLASSI} | {CONDIZIONE_ALTRA[0]},
    'genere': {'M', 'F', 'ALTRO'},
    'eta': {classe for classe, _ in ETA_CLASSI},
}

PROIEZIONE_DASHBOARD = {'genere': 1, 'condizione_abitativa': 1, 'categoria_ethos': 1, 'tipo_di_lavoro': 1,
                        'eta': 1, 'data_nascita': 1, 'data_inserimento': 1, 'servizi': 1, 'bisogni': 1, 'monitor': 1}

def _testo_normalizzato(value):
    """Testo con spazi singoli ai bordi e interni, maiuscolo; None/vuoto -> stringa vuota."""
    return ' '.join(str(value or '').split()).upper()

def _classe_condizione(value):
    return _CONDIZIONE_PER_VALORE.get(_testo_normalizzato(value), CONDIZIONE_ALTRA[0])

def _classe_ethos(value):
    testo = ' '.join(str(value or '').split()).lower()
    if not testo:
        return 'non_compilato'
    return _ETHOS_PER_VALORE.get(testo, 'altre')

def _classe_genere(value):
    genere = _testo_normalizzato(value)
    return genere if genere in ('M', 'F') else 'ALTRO'

def _eta_anni(persona, oggi):
    """Età in anni: campo eta se numerico, altrimenti calcolata da data_nascita; None se assente."""
    try:
        anni = float(persona.get('eta'))
        if anni == anni:  # esclude NaN
            return anni
    except (TypeError, ValueError):
        pass
    nascita = _as_naive_datetime(persona.get('data_nascita'))
    if nascita is None:
        return None
    return oggi.year - nascita.year - ((oggi.month, oggi.day) < (nascita.month, nascita.day))

def _classe_eta(anni):
    if anni is None:
        return None
    if anni < 35:
        return 'under35'
    if anni < 55:
        return '35_54'
    return 'over55'

def _lavoro(value):
    """(famiglia, 'attuale' | 'precedente') da tipo_di_lavoro; None se non compilato.
    Il prefisso 'PRIMA ' indica il lavoro precedente."""
    testo = _testo_normalizzato(value)
    if not testo:
        return None
    precedente = testo.startswith('PRIMA ')
    mestiere = testo[len('PRIMA '):] if precedente else testo
    famiglia = next((nome for nome, parole in FAMIGLIE_LAVORO if any(p in mestiere for p in parole)), ALTRI_LAVORI)
    return famiglia, 'precedente' if precedente else 'attuale'

def _cella(n):
    """Conteggio da inviare: None se 0 < n < SOGLIA_CELLA."""
    return n if n == 0 or n >= SOGLIA_CELLA else None

def _conteggio_mesi(date):
    """Conteggi per mese 'YYYY-MM' con celle sotto soglia a None; le date fuori dal 2000-2100 sono scartate (dati non validi)."""
    mesi = Counter(f'{d.year:04d}-{d.month:02d}' for d in date if 2000 <= d.year <= 2100)
    return {mese: _cella(n) for mese, n in sorted(mesi.items())}

def _valida_filtri_dashboard(filtri):
    valid = {}
    for nome, ammessi in FILTRI_DASHBOARD.items():
        valore = (filtri or {}).get(nome)
        if valore in (None, '', 'all'):
            valid[nome] = None
            continue
        if not isinstance(valore, str) or valore not in ammessi:
            raise ValueError(f'Filtro "{nome}" non supportato: {valore}')
        valid[nome] = valore
    return valid

def _persone_dashboard(oggi):
    """Una voce per persona con i soli campi usati dalla dashboard, già classificati."""
    catalogo_bisogni = {str(b['_id']): (b.get('nome_bisogno') or 'NON CLASSIFICATO').strip()
                        for b in DBI.db['bisogni'].find({}, {'nome_bisogno': 1})}
    catalogo_servizi = {}
    for s in DBI.db['servizi'].find({}, {'nome_servizio': 1, 'descrizione_servizio': 1}):
        chiave = s.get('nome_servizio') or str(s['_id'])
        catalogo_servizi[str(s['_id'])] = (chiave, s.get('descrizione_servizio') or chiave)
    catalogo_monitor = {}
    for m in DBI.db['monitor'].find({}, {'nome_monitor': 1, 'descrizione_monitor': 1}):
        nome = m.get('nome_monitor') or str(m['_id'])
        catalogo_monitor[str(m['_id'])] = (nome, m.get('descrizione_monitor') or nome)
    persone = []
    for p in DBI.db['persone'].find({}, PROIEZIONE_DASHBOARD):
        servizi = p.get('servizi') or {}
        bisogni = p.get('bisogni') or {}
        monitor = p.get('monitor') or {}
        date_servizi = [d for aggs in servizi.values() for d in _date_aggiornamenti(aggs)]
        date_monitor = [d for aggs in monitor.values() for d in _date_aggiornamenti(aggs)]
        lavoro = _lavoro(p.get('tipo_di_lavoro'))
        bisogni_persona = {catalogo_bisogni[bid] for bid in bisogni if bid in catalogo_bisogni}
        monitor_persona = {catalogo_monitor[mid][0] for mid in monitor if mid in catalogo_monitor}
        interazioni = len(date_servizi) + len(date_monitor)
        persone.append({
            'condizione': _classe_condizione(p.get('condizione_abitativa')),
            'condizione_grezza_strada': p.get('condizione_abitativa') == VOCE_STRADA,
            'ethos': _classe_ethos(p.get('categoria_ethos')),
            'genere': _classe_genere(p.get('genere')),
            'eta': _classe_eta(_eta_anni(p, oggi)),
            'lavoro': lavoro,
            'bisogni': bisogni_persona,
            'servizi': {catalogo_servizi[sid][0] for sid in servizi if sid in catalogo_servizi},
            'monitor': monitor_persona,
            'monitor_abitativo': MONITOR_ABITATIVO in monitor_persona,
            'registrazione': _as_naive_datetime(p.get('data_inserimento')),
            'date_servizi': date_servizi,
            'date_monitor': date_monitor,
            'interazioni': interazioni,
            'esiti': _esiti(lavoro, bisogni_persona, interazioni),
        })
    etichette = {'servizi': dict(catalogo_servizi.values()), 'monitor': dict(catalogo_monitor.values())}
    return persone, etichette

def _righe_conteggio(conteggi, etichette):
    """[{key, label, n}] nell'ordine di etichette [(key, label)], con celle piccole soppresse."""
    return [{'key': key, 'label': label, 'n': _cella(conteggi.get(key, 0))} for key, label in etichette]

BISOGNI_SINTESI = ['Economici', 'Documentali', 'Lavorativi', 'Sanitari', 'Psicosociali', 'Residenza']
ESITI_CONFRONTO = ['Senza lavoro attuale', 'Bisogni economici', 'Bisogni documentali', 'Bisogni lavorativi',
                   'Bisogni sanitari', 'Bisogni psicosociali', 'Bisogni di residenza',
                   'Tre o più bisogni', 'Interazioni ripetute']
CLASSI_PRECARIETA = ('strada', 'accoglienza', 'ospitalita')
ETICHETTE_CONDIZIONE = {classe: etichetta for classe, etichetta, _ in CONDIZIONE_CLASSI}
ETICHETTE_CONDIZIONE[CONDIZIONE_ALTRA[0]] = CONDIZIONE_ALTRA[1]
ETICHETTE_RIFERIMENTO = {'media': 'Media complessiva del centro', 'stabile': 'Casa relativamente stabile'}
SERVIZI_INCROCIO = [('guardaroba', 'Guardaroba'), ('kit_beni_igiene', 'Kit igiene'), ('sportello', 'Sportello'),
                    ('accoglienza_notturna', 'Accoglienza notturna'), ('doccia', 'Doccia')]

def _stato_lavoro(p):
    return p['lavoro'][1] if p['lavoro'] else None

def _esiti(lavoro, bisogni, interazioni):
    """(applicabile, esito) per ciascuna voce di ESITI_CONFRONTO, nello stesso ordine.
    Senza lavoro attuale: lavoro precedente tra le situazioni compilate."""
    sintesi = len(bisogni & set(BISOGNI_SINTESI))
    return [
        (lavoro is not None, lavoro is not None and lavoro[1] == 'precedente'),
        *[(True, nome in bisogni) for nome in BISOGNI_SINTESI],
        (True, sintesi >= 3),
        (True, interazioni >= 2),
    ]

def _quota(membri, esito, eleggibile=None):
    """Quota {c, n, p} delle persone con esito, sul denominatore delle eleggibili.
    n è None sotto SOGLIA_CELLA; c e p sono None se 0 < c < SOGLIA_CELLA."""
    base = [p for p in membri if eleggibile is None or eleggibile(p)]
    n = len(base)
    if n < SOGLIA_CELLA:
        return {'c': None, 'n': None, 'p': None}
    c = sum(1 for p in base if esito(p))
    if 0 < c < SOGLIA_CELLA:
        return {'c': None, 'n': n, 'p': None}
    return {'c': c, 'n': n, 'p': 100 * c / n}

def _quota_esito(membri, i):
    return _quota(membri, lambda p: p['esiti'][i][1], lambda p: p['esiti'][i][0])

def _filtra(persone, filtri, chiavi):
    return [p for p in persone if all(filtri[k] is None or p[k] == filtri[k] for k in chiavi)]

def _confronto(persone, filtri):
    """Classi abitative confrontate sugli esiti, con i soli filtri di genere ed età.
    Il riferimento è la media del centro, come nel mockup."""
    base = _filtra(persone, filtri, ('genere', 'eta'))
    classi = []
    for classe, etichetta in ETICHETTE_CONDIZIONE.items():
        membri = [p for p in base if p['condizione'] == classe]
        classi.append({'key': classe, 'label': etichetta, 'n': _cella(len(membri)),
                       'esiti': [_quota_esito(membri, i) for i in range(len(ESITI_CONFRONTO))]})
    return {'esiti': ESITI_CONFRONTO, 'n': _cella(len(base)),
            'riferimento': [_quota_esito(base, i) for i in range(len(ESITI_CONFRONTO))],
            'classi': classi}

def _blocchi_gruppo(osservato, riferimento):
    """Blocchi della sezione 02: stesse quote calcolate sul gruppo osservato e sul riferimento."""
    def riga(etichetta, esito, eleggibile=None):
        return {'label': etichetta,
                'osservato': _quota(osservato, esito, eleggibile),
                'riferimento': _quota(riferimento, esito, eleggibile)}

    def con_bisogni(*nomi):
        return lambda p: all(nome in p['bisogni'] for nome in nomi)

    def numero_bisogni_sintesi(p):
        return len(p['bisogni'] & set(BISOGNI_SINTESI))

    lavoro_compilato = lambda p: p['lavoro'] is not None
    return {
        'lavoro': [riga('Lavoro attuale', lambda p: _stato_lavoro(p) == 'attuale'),
                   riga('Lavoro precedente', lambda p: _stato_lavoro(p) == 'precedente'),
                   riga('Non compilato', lambda p: p['lavoro'] is None)],
        'lavoro_inverso': [riga('Ha un lavoro attuale', lambda p: _stato_lavoro(p) == 'attuale', lavoro_compilato),
                           riga('Solo lavoro precedente', lambda p: _stato_lavoro(p) == 'precedente', lavoro_compilato)],
        'bisogni': [riga(nome, con_bisogni(nome)) for nome in BISOGNI_SINTESI],
        'diritti': [riga('Bisogni documentali', con_bisogni('Documentali')),
                    riga('Bisogni di residenza', con_bisogni('Residenza')),
                    riga('Entrambi', con_bisogni('Documentali', 'Residenza'))],
        'salute': [riga('Bisogni sanitari', con_bisogni('Sanitari')),
                   riga('Bisogni psicosociali', con_bisogni('Psicosociali')),
                   riga('Entrambi', con_bisogni('Sanitari', 'Psicosociali'))],
        'carico': [riga(etichetta, lambda p, j=j: min(3, numero_bisogni_sintesi(p)) == j)
                   for j, etichetta in enumerate(['Nessuno registrato', 'Un bisogno', 'Due bisogni', 'Tre o più'])],
        'ripetute': [riga('Nessuna voce datata', lambda p: p['interazioni'] == 0),
                     riga('Una voce', lambda p: p['interazioni'] == 1),
                     riga('2–4 voci', lambda p: 2 <= p['interazioni'] <= 4),
                     riga('5 o più voci', lambda p: p['interazioni'] >= 5)],
        'servizi': [riga(etichetta, lambda p, k=chiave: k in p['servizi']) for chiave, etichetta in SERVIZI_INCROCIO],
    }

COMBINAZIONI_DIMENSIONI = {'bisogni': 'Bisogni', 'servizi': 'Servizi', 'monitor': 'Monitoraggi'}

def _valida_combinazioni(combinazioni):
    combinazioni = combinazioni or {}
    valida = {}
    for asse in ('prima', 'seconda'):
        valore = combinazioni.get(asse) or 'bisogni'
        if valore not in COMBINAZIONI_DIMENSIONI:
            raise ValueError(f'Dimensione combinazioni "{asse}" non supportata: {valore}')
        valida[asse] = valore
    return valida

def _combinazioni(osservato, riferimento, combinazioni, etichette, massimo=6):
    """Le coppie di voci più frequenti nel gruppo osservato: una voce della prima dimensione con una della seconda.
    Con la stessa dimensione sono coppie di voci distinte. Ogni persona conta una sola volta per coppia."""
    dim_prima, dim_seconda = combinazioni['prima'], combinazioni['seconda']
    nomi_prima, nomi_seconda = etichette.get(dim_prima, {}), etichette.get(dim_seconda, {})
    coppie_persone = []
    for p in osservato:
        a, b = _voci(p, dim_prima), _voci(p, dim_seconda)
        coppie_persone.append({tuple(sorted(c)) for c in combinations(a, 2)} if dim_prima == dim_seconda
                              else {(x, y) for x in a for y in b})
    conteggio = Counter(c for coppie in coppie_persone for c in coppie)

    def etichetta(c):
        return f'{nomi_prima.get(c[0], c[0])} + {nomi_seconda.get(c[1], c[1])}'

    def esito(c):
        return lambda p: c[0] in _voci(p, dim_prima) and c[1] in _voci(p, dim_seconda)

    prime = sorted(conteggio, key=lambda c: (-conteggio[c], etichetta(c)))[:massimo]
    return [{'label': etichetta(c),
             'osservato': _quota(osservato, esito(c)),
             'riferimento': _quota(riferimento, esito(c))} for c in prime]

def _gruppo(persone, filtri, riferimento, combinazioni, etichette):
    """Gruppo osservato (condizione, genere, età) confrontato con il riferimento scelto."""
    base = _filtra(persone, filtri, ('genere', 'eta'))
    if filtri['condizione'] is None:
        osservato = [p for p in base if p['condizione'] in CLASSI_PRECARIETA]
        etichetta_osservato = 'Precarietà abitativa nota'
    else:
        osservato = [p for p in base if p['condizione'] == filtri['condizione']]
        etichetta_osservato = ETICHETTE_CONDIZIONE[filtri['condizione']]
    riferimento_membri = base if riferimento == 'media' else [p for p in base if p['condizione'] == 'casa']
    return {
        'osservato': {'etichetta': etichetta_osservato, 'n': _cella(len(osservato))},
        'riferimento': {'etichetta': ETICHETTE_RIFERIMENTO[riferimento], 'n': _cella(len(riferimento_membri))},
        **_blocchi_gruppo(osservato, riferimento_membri),
        'coppie': _combinazioni(osservato, riferimento_membri, combinazioni, etichette),
    }

DIMENSIONI_MATRICE = {'condizione': 'Condizione abitativa', 'bisogni': 'Bisogni',
                      'servizi': 'Servizi', 'monitor': 'Monitoraggi'}

def _valida_matrice(matrice):
    matrice = matrice or {}
    valida = {}
    for asse, predefinito in (('righe', 'condizione'), ('colonne', 'bisogni')):
        valore = matrice.get(asse) or predefinito
        if valore not in DIMENSIONI_MATRICE:
            raise ValueError(f'Dimensione "{asse}" non supportata: {valore}')
        valida[asse] = valore
    return valida

def _voci(p, dimensione):
    """Voci di una persona per la dimensione: una sola per la condizione, più d'una per le altre."""
    return {p['condizione']} if dimensione == 'condizione' else p[dimensione]

def _elementi_matrice(persone, dimensione, etichette):
    """[(key, label)] della dimensione. Condizione: classi in ordine fisso. Altre: voci presenti in archivio, per frequenza."""
    if dimensione == 'condizione':
        return list(ETICHETTE_CONDIZIONE.items())
    conteggio = Counter(voce for p in persone for voce in p[dimensione])
    nomi = etichette.get(dimensione, {})
    elementi = [(voce, nomi.get(voce, voce)) for voce in conteggio]
    return sorted(elementi, key=lambda e: (-conteggio[e[0]], e[1]))

def _matrice(persone, filtri, etichette, dim_righe, dim_colonne, riferimento):
    """Incrocio righe x colonne: ogni cella è la quota delle persone della riga che hanno la voce di colonna.
    Il riferimento è quello scelto nella dashboard, applicato a ciascuna colonna."""
    base = _filtra(persone, filtri, ('genere', 'eta'))
    membri_riferimento = base if riferimento == 'media' else [p for p in base if p['condizione'] == 'casa']
    colonne_voci = _elementi_matrice(persone, dim_colonne, etichette)
    righe = []
    for chiave, etichetta in _elementi_matrice(persone, dim_righe, etichette):
        membri = [p for p in base if chiave in _voci(p, dim_righe)]
        righe.append({'key': chiave, 'label': etichetta, 'n': _cella(len(membri)),
                      'celle': [_quota(membri, lambda p, c=colonna: c in _voci(p, dim_colonne))
                                for colonna, _ in colonne_voci]})
    return {
        'dimensioni': {'righe': DIMENSIONI_MATRICE[dim_righe], 'colonne': DIMENSIONI_MATRICE[dim_colonne]},
        'riferimentoEtichetta': ETICHETTE_RIFERIMENTO[riferimento],
        'colonne': [{'key': chiave, 'label': etichetta,
                     'riferimento': _quota(membri_riferimento, lambda p, c=chiave: c in _voci(p, dim_colonne))}
                    for chiave, etichetta in colonne_voci],
        'righe': righe,
    }

@q
def dashboard_abitare(filtri=None, riferimento='media', matrice=None, combinazioni=None):
    """
    Dati della dashboard "Abitare in emergenza".
    filtri: {'condizione', 'genere', 'eta'} (opzionali, None = tutti). La condizione vale solo per il gruppo osservato.
    riferimento: 'media' (media del centro) oppure 'stabile' (casa relativamente stabile).
    matrice: {'righe', 'colonne'} tra 'condizione', 'bisogni', 'servizi', 'monitor' (predefiniti: condizione, bisogni).
    combinazioni: {'prima', 'seconda'} tra 'bisogni', 'servizi', 'monitor' (predefiniti: bisogni, bisogni).
    """
    filtri = _valida_filtri_dashboard(filtri)
    if riferimento not in ETICHETTE_RIFERIMENTO:
        raise ValueError(f'Riferimento non supportato: {riferimento}')
    assi = _valida_matrice(matrice)
    combinazioni = _valida_combinazioni(combinazioni)
    persone, etichette = _persone_dashboard(datetime.now())

    servizi_persone = Counter(sid for p in persone for sid in p['servizi'])
    return {
        'totale': len(persone),
        'soglia': SOGLIA_CELLA,
        'filtri': filtri,
        'riferimento': riferimento,
        'kpi': {
            'persone': len(persone),
            'strada': _cella(sum(1 for p in persone if p['condizione_grezza_strada'])),
            'monitor_abitativo': _cella(sum(1 for p in persone if p['monitor_abitativo'])),
            'bisogno_abitativo': _cella(sum(1 for p in persone if CATEGORIA_BISOGNO_ABITATIVO in p['bisogni'])),
        },
        'ethos': _righe_conteggio(Counter(p['ethos'] for p in persone), ETHOS_ETICHETTE),
        'andamento': {
            'registrazione': _conteggio_mesi(p['registrazione'] for p in persone if p['registrazione']),
            'servizi': _conteggio_mesi(d for p in persone for d in p['date_servizi']),
            'monitor': _conteggio_mesi(d for p in persone for d in p['date_monitor']),
        },
        'servizi_archivio': [{'key': chiave, 'label': etichette['servizi'][chiave], 'n': _cella(servizi_persone[chiave])}
                             for chiave in sorted(etichette['servizi'], key=lambda s: -servizi_persone[s])],
        'confronto': _confronto(persone, filtri),
        'gruppo': _gruppo(persone, filtri, riferimento, combinazioni, etichette),
        'matrice': _matrice(persone, filtri, etichette, assi['righe'], assi['colonne'], riferimento),
    }

# ---------------------------------------------------------------------------
# Laboratorio dati (esploratore)
# Grafici personalizzati su un registro chiuso di campi. Il server restituisce solo
# aggregati: un gruppo con meno di SOGLIA_CELLA persone distinte è inviato come None
# (in UI "< 5"). Nome, cognome, telefono e data di nascita grezza non sono nel registro.
# ---------------------------------------------------------------------------

ESPLORA_UNITA = {'persone': 'Persone', 'servizi': 'Voci di servizio',
                 'bisogni': 'Voci di bisogno', 'monitor': 'Note di monitoraggio'}
ESPLORA_TIPI = {'bar', 'stack', 'stack100', 'line', 'combo', 'pie', 'heatmap', 'hist', 'box', 'scatter', 'table', 'kpi'}
ESPLORA_HEAT = {'count', 'records', 'pct', 'diff', 'ratio'}
ESPLORA_FASCE = {'eta': 5, 'anno_nascita': 5}
ESPLORA_METRICHE = {'count', 'unique', 'pct', 'sum', 'mean'}
ESPLORA_NUMERICI = {'eta', 'nserv', 'nbis'}
ESPLORA_GRANA = {'month', 'quarter', 'year'}
ESPLORA_CONFRONTI = {'none', 'average', 'previous'}
ESPLORA_OPERATORI = {
    'categorico': {'eq', 'ne', 'contains'},
    'numerico': {'eq', 'ne', 'gte', 'lte'},
    'data': {'gte', 'lte'},
}
ESPLORA_MAX_GRUPPI = 25
ESPLORA_MAX_SERIE = 8
ESPLORA_MAX_VALORI = 200
ESPLORA_MANCANTE = 'Non compilato'
ESPLORA_ALTRI = (None, 'Altri')
ESPLORA_ETICHETTE_GENERE = {'M': 'M', 'F': 'F', 'ALTRO': 'Non binario / altro'}
ESPLORA_ETICHETTE_CONDIZIONE = {classe: etichetta for classe, etichetta, _ in CONDIZIONE_CLASSI}
ESPLORA_ETICHETTE_CONDIZIONE[CONDIZIONE_ALTRA[0]] = CONDIZIONE_ALTRA[1]
ESPLORA_ETICHETTE_ETA = dict(ETA_CLASSI)

# Registro dei campi di persona: chiave -> (etichetta, tipo). Tipo: categorico, numerico, data.
ESPLORA_CAMPI_PERSONA = {
    'condizione_abitativa': ('Condizione abitativa', 'categorico'),
    'condizione_classe': ('Classe condizione abitativa', 'categorico'),
    'categoria_ethos': ('Categoria ETHOS', 'categorico'),
    'genere': ('Genere', 'categorico'),
    'fascia_eta': ('Fascia di età', 'categorico'),
    'eta': ('Età', 'numerico'),
    'anno_nascita': ('Anno di nascita', 'numerico'),
    'luogo_nascita': ('Luogo di nascita', 'categorico'),
    'citta': ('Città', 'categorico'),
    'residenza': ('Residenza', 'categorico'),
    'stato_civile': ('Stato civile', 'categorico'),
    'figli': ('Figli', 'categorico'),
    'istruzione': ('Istruzione', 'categorico'),
    'lavoro': ('Lavoro', 'categorico'),
    'famiglia_lavoro': ('Famiglia di mestiere', 'categorico'),
    'tipo_di_lavoro': ('Tipo di lavoro', 'categorico'),
    'in_carico_presso': ('In carico presso', 'categorico'),
    'servizi_sociali': ('Servizi sociali', 'categorico'),
    'sussidio': ('Sussidio', 'categorico'),
    'documento': ('Documento', 'categorico'),
    'data_inserimento': ('Data di registrazione', 'data'),
    'nserv': ('Numero tipi di servizio', 'numerico'),
    'nbis': ('Numero tipi di bisogno', 'numerico'),
}
# Unità diverse da 'persone': (dizionario di persona, campo del registro, etichetta).
ESPLORA_UNITA_DETTAGLIO = {
    'servizi': ('servizi', 'servizio', 'Servizio'),
    'bisogni': ('bisogni', 'bisogno', 'Bisogno'),
    'monitor': ('monitor', 'monitor', 'Monitoraggio'),
}
PROIEZIONE_ESPLORA = {'_id': 1, 'genere': 1, 'condizione_abitativa': 1, 'categoria_ethos': 1, 'luogo_nascita': 1,
                      'citta': 1, 'residenza': 1, 'stato_civile': 1, 'figli': 1, 'istruzione': 1, 'lavoro': 1,
                      'tipo_di_lavoro': 1, 'in_carico_presso': 1, 'servizi_sociali': 1, 'sussidio': 1,
                      'documento': 1, 'eta': 1, 'data_nascita': 1, 'data_inserimento': 1,
                      'servizi': 1, 'bisogni': 1, 'monitor': 1}

def _campi_unita(unita):
    """Registro dei campi (chiave -> (etichetta, tipo)) disponibili per l'unità di analisi."""
    campi = dict(ESPLORA_CAMPI_PERSONA)
    if unita != 'persone':
        _, campo, etichetta = ESPLORA_UNITA_DETTAGLIO[unita]
        campi[campo] = (etichetta, 'categorico')
        campi['data_aggiornamento'] = ('Data aggiornamento', 'data')
    return campi

def _catalogo_esplora():
    """Etichette di servizi, bisogni e monitor per id (solo catalogo, nessun dato personale)."""
    origini = {
        'servizi': ('servizi', ['nome_servizio', 'descrizione_servizio']),
        'bisogni': ('bisogni', ['nome_bisogno', 'descrizione_bisogno']),
        'monitor': ('monitor', ['nome_monitor', 'descrizione_monitor']),
    }
    catalogo = {}
    for unita, (collezione, campi) in origini.items():
        catalogo[unita] = {str(d['_id']): next((str(d[c]).strip() for c in campi if d.get(c)), str(d['_id']))
                           for d in DBI.db[collezione].find({}, {c: 1 for c in campi})}
    return catalogo

def _testo_o_mancante(value):
    """Etichetta leggibile di un valore categorico (prima lettera maiuscola); vuoto -> 'Non compilato'."""
    testo = _testo_normalizzato(value)
    return testo[:1] + testo[1:].lower() if testo else ESPLORA_MANCANTE

def _etichetta_condizione(value):
    if not _testo_normalizzato(value):
        return ESPLORA_MANCANTE
    return ESPLORA_ETICHETTE_CONDIZIONE[_classe_condizione(value)]

def _data_valida(value):
    """Data naive tra 2000 e 2100, None se assente o non valida."""
    dt = _as_naive_datetime(value)
    return dt if dt and 2000 <= dt.year <= 2100 else None

def _anno_valido(value):
    """Anno di una data (1900 - anno corrente), None se assente o non valido."""
    dt = _as_naive_datetime(value)
    return dt.year if dt and 1900 <= dt.year <= datetime.now().year else None

def _persona_esplora(p, oggi, catalogo):
    """Campi del registro per una persona: solo valori già normalizzati o classificati."""
    eta = _eta_anni(p, oggi)
    if eta is not None and not 0 <= eta <= 120:
        eta = None
    lavoro = _lavoro(p.get('tipo_di_lavoro'))
    servizi = p.get('servizi') or {}
    bisogni = p.get('bisogni') or {}
    return {
        'id': str(p['_id']),
        'condizione_abitativa': _testo_o_mancante(p.get('condizione_abitativa')),
        'condizione_classe': _etichetta_condizione(p.get('condizione_abitativa')),
        'categoria_ethos': _testo_o_mancante(p.get('categoria_ethos')),
        'genere': ESPLORA_ETICHETTE_GENERE[_classe_genere(p.get('genere'))] if _testo_normalizzato(p.get('genere')) else ESPLORA_MANCANTE,
        'fascia_eta': ESPLORA_ETICHETTE_ETA.get(_classe_eta(eta), ESPLORA_MANCANTE),
        'eta': eta,
        'anno_nascita': _anno_valido(p.get('data_nascita')),
        'luogo_nascita': _testo_o_mancante(p.get('luogo_nascita')),
        'citta': _testo_o_mancante(p.get('citta')),
        'residenza': _testo_o_mancante(p.get('residenza')),
        'stato_civile': _testo_o_mancante(p.get('stato_civile')),
        'figli': _testo_o_mancante(p.get('figli')),
        'istruzione': _testo_o_mancante(p.get('istruzione')),
        'lavoro': _testo_o_mancante(p.get('lavoro')),
        'famiglia_lavoro': lavoro[0] if lavoro else ESPLORA_MANCANTE,
        'tipo_di_lavoro': _testo_o_mancante(p.get('tipo_di_lavoro')),
        'in_carico_presso': _testo_o_mancante(p.get('in_carico_presso')),
        'servizi_sociali': _testo_o_mancante(p.get('servizi_sociali')),
        'sussidio': _testo_o_mancante(p.get('sussidio')),
        'documento': _testo_o_mancante(p.get('documento')),
        'data_inserimento': _data_valida(p.get('data_inserimento')),
        'nserv': sum(1 for sid in servizi if sid in catalogo['servizi']),
        'nbis': sum(1 for bid in bisogni if bid in catalogo['bisogni']),
    }

def _righe_esplora(unita):
    """Un record per persona ('persone') o per aggiornamento di servizio, bisogno o monitor."""
    oggi = datetime.now()
    catalogo = _catalogo_esplora()
    righe = []
    for p in DBI.db['persone'].find({}, PROIEZIONE_ESPLORA):
        base = _persona_esplora(p, oggi, catalogo)
        if unita == 'persone':
            righe.append(base)
            continue
        dizionario, campo, _ = ESPLORA_UNITA_DETTAGLIO[unita]
        for voce_id, aggiornamenti in (p.get(dizionario) or {}).items():
            if voce_id not in catalogo[unita]:
                continue
            for agg in aggiornamenti or []:
                data = _data_valida(agg.get('data')) if isinstance(agg, dict) else None
                righe.append({**base, campo: catalogo[unita][voce_id], 'data_aggiornamento': data})
    return righe

def _valida_filtri_esplora(filtri, campi):
    """Filtri ammessi: campo nel registro, operatore compatibile con il tipo, valore coerente. Vuoti ignorati."""
    valid = []
    for filtro in filtri or []:
        if not isinstance(filtro, dict):
            raise ValueError('Filtro non valido')
        campo, op = filtro.get('field'), filtro.get('op')
        if campo not in campi:
            raise ValueError(f'Campo "{campo}" non disponibile per questa unità di analisi')
        tipo = campi[campo][1]
        if op not in ESPLORA_OPERATORI[tipo]:
            raise ValueError(f'Operatore "{op}" non valido per il campo "{campo}"')
        valore = str(filtro.get('value') or '').strip()
        if not valore:
            continue
        if tipo == 'numerico':
            try:
                float(valore)
            except ValueError:
                raise ValueError(f'Valore non numerico per "{campo}": {valore}')
        if tipo == 'data':
            try:
                datetime.strptime(valore, '%Y-%m-%d')
            except ValueError:
                raise ValueError(f'Data non valida per "{campo}": {valore}')
        valid.append({'field': campo, 'op': op, 'value': valore})
    return valid

def _chiave_testo(value):
    """Confronto dei testi: spazi normalizzati, senza distinzione di maiuscole."""
    return ' '.join(str(value).split()).casefold()

def _corrisponde(riga, filtro, campi):
    """True se il record soddisfa il filtro. Valore mancante: il record non corrisponde."""
    dato = riga.get(filtro['field'])
    if dato is None:
        return False
    tipo = campi[filtro['field']][1]
    op, valore = filtro['op'], filtro['value']
    if tipo == 'categorico':
        a, b = _chiave_testo(dato), _chiave_testo(valore)
        return {'eq': a == b, 'ne': a != b, 'contains': b in a}[op]
    if tipo == 'numerico':
        a, b = float(dato), float(valore)
        return {'eq': a == b, 'ne': a != b, 'gte': a >= b, 'lte': a <= b}[op]
    inizio = datetime.strptime(valore, '%Y-%m-%d')
    return dato >= inizio if op == 'gte' else dato < inizio + timedelta(days=1)

def _etichetta_periodo(data, grana):
    if grana == 'year':
        return str(data.year)
    if grana == 'quarter':
        return f'{data.year} Q{(data.month - 1) // 3 + 1}'
    return f'{data.year}-{data.month:02d}'

def _chiave_esplora(riga, campo, campi, grana):
    """Chiave di raggruppamento (ordine, etichetta); None se il valore manca. Età in fasce da 5 anni."""
    valore = riga.get(campo)
    if valore is None:
        return None
    tipo = campi[campo][1]
    if tipo == 'data':
        etichetta = _etichetta_periodo(valore, grana)
        return (etichetta, etichetta)
    if campo in ESPLORA_FASCE:
        passo = ESPLORA_FASCE[campo]
        inizio = int(valore // passo) * passo
        return (inizio, f'{inizio}–{inizio + passo - 1}')
    if tipo == 'numerico':
        return (valore, str(valore))
    return (None, valore)

def _limita_categorie(coppie, indice, massimo):
    """Tiene le prime `massimo` categorie con almeno SOGLIA_CELLA persone; le altre diventano 'Altri'.
    Così le etichette di valori rari (es. una singola città) non compaiono nelle risposte."""
    persone = {}
    for coppia in coppie:
        persone.setdefault(coppia[indice], set()).add(coppia[0]['id'])
    ordinate = sorted(persone, key=lambda k: (-len(persone[k]), k[1]))
    tenute = {k for k in ordinate[:massimo] if len(persone[k]) >= SOGLIA_CELLA}
    risultato = []
    for coppia in coppie:
        if coppia[indice] in tenute:
            risultato.append(coppia)
        else:
            lista = list(coppia)
            lista[indice] = ESPLORA_ALTRI
            risultato.append(tuple(lista))
    return risultato

def _ordine_chiavi(coppie, indice, categorico):
    """Etichette nell'ordine di visualizzazione: categorie per persone (Altri in fondo), altrimenti cronologico/numerico."""
    persone = {}
    for coppia in coppie:
        persone.setdefault(coppia[indice], set()).add(coppia[0]['id'])
    chiavi = list(persone)
    if categorico:
        chiavi.sort(key=lambda k: (k == ESPLORA_ALTRI, -len(persone[k]), k[1]))
    else:
        chiavi.sort(key=lambda k: k[0])
    return [k[1] for k in chiavi]

def _misura(membri, metrica, num, totale):
    """(valore, persone distinte) di un gruppo. Sotto SOGLIA_CELLA persone: (None, None)."""
    persone = len({r['id'] for r in membri})
    if persone < SOGLIA_CELLA:
        return None, None
    if metrica == 'count':
        valore = len(membri)
    elif metrica == 'unique':
        valore = persone
    elif metrica == 'pct':
        valore = 100 * len(membri) / totale
    else:
        valori = [r[num] for r in membri if r.get(num) is not None]
        if not valori:
            return None, persone
        somma = sum(valori)
        valore = somma if metrica == 'sum' else somma / len(valori)
    return round(valore, 2), persone

def _celle_heat(coppie, modo):
    """Celle della mappa di calore: persone distinte, record, % della riga, scarto o rapporto rispetto
    alla quota complessiva della colonna. Celle sotto SOGLIA_CELLA persone: valore None."""
    tutte = {c[0]['id'] for c in coppie}
    per_x, per_riga, gruppi = {}, {}, {}
    for riga, kx, ks in coppie:
        per_x.setdefault(kx, set()).add(riga['id'])
        per_riga.setdefault(ks, set()).add(riga['id'])
        gruppi.setdefault((kx, ks), []).append(riga)
    celle = []
    for (kx, ks), membri in gruppi.items():
        persone = len({r['id'] for r in membri})
        valore = None
        if persone >= SOGLIA_CELLA:
            quota = 100 * persone / len(per_riga[ks])
            riferimento = 100 * len(per_x[kx]) / len(tutte)
            valore = {'count': persone, 'records': len(membri), 'pct': quota, 'diff': quota - riferimento,
                      'ratio': quota / riferimento}[modo]
            valore = round(valore, 2)
        celle.append({'x': kx[1], 's': ks[1], 'v': valore, 'n': persone if valore is not None else None})
    return celle

def _percentile(ordinati, p):
    posizione = (len(ordinati) - 1) * p
    basso = int(posizione)
    alto = min(basso + 1, len(ordinati) - 1)
    return ordinati[basso] + (ordinati[alto] - ordinati[basso]) * (posizione - basso)

def _box_esplora(righe, campi, x, num, grana):
    """Distribuzione di `num` per gruppo di X (una volta per persona): 10°, 25°, 50°, 75°, 90° percentile.
    I percentili estremi, non minimo e massimo, evitano di esporre il valore di una singola persona."""
    coppie = []
    for riga in righe:
        kx = _chiave_esplora(riga, x, campi, grana)
        if kx is not None and riga.get(num) is not None:
            coppie.append((riga, kx, (None, '')))
    categorico = campi[x][1] == 'categorico'
    if categorico:
        coppie = _limita_categorie(coppie, 1, ESPLORA_MAX_GRUPPI)
    valori = {}
    for riga, kx, _ in coppie:
        valori.setdefault(kx, {})[riga['id']] = riga[num]
    righe_out = []
    for kx, per_persona in valori.items():
        if len(per_persona) < SOGLIA_CELLA:
            righe_out.append({'x': kx[1], 's': '', 'v': None, 'n': None, 'box': None})
            continue
        ordinati = sorted(per_persona.values())
        box = [round(_percentile(ordinati, p), 2) for p in (.1, .25, .5, .75, .9)]
        righe_out.append({'x': kx[1], 's': '', 'v': box[2], 'n': len(ordinati), 'box': box})
    return {'righe': righe_out, 'x_ordine': _ordine_chiavi(coppie, 1, categorico), 's_ordine': []}

def _aggrega_esplora(righe, campi, x, split, grana, metrica, num, heat=None):
    """Gruppi (x, serie) con misura e persone distinte; i gruppi sotto soglia restano con valore None."""
    coppie = []
    for riga in righe:
        kx = _chiave_esplora(riga, x, campi, grana)
        ks = _chiave_esplora(riga, split, campi, grana) if split else (None, '')
        if kx is not None and ks is not None:
            coppie.append((riga, kx, ks))
    if campi[x][1] == 'categorico':
        coppie = _limita_categorie(coppie, 1, ESPLORA_MAX_GRUPPI)
    if split and campi[split][1] == 'categorico':
        coppie = _limita_categorie(coppie, 2, ESPLORA_MAX_SERIE)
    if heat:
        righe_out = _celle_heat(coppie, heat)
    else:
        gruppi = {}
        for riga, kx, ks in coppie:
            gruppi.setdefault((kx, ks), []).append(riga)
        totale = len(coppie)
        righe_out = []
        for (kx, ks), membri in gruppi.items():
            v, n = _misura(membri, metrica, num, totale)
            righe_out.append({'x': kx[1], 's': ks[1], 'v': v, 'n': n})
    return {
        'righe': righe_out,
        'x_ordine': _ordine_chiavi(coppie, 1, campi[x][1] == 'categorico'),
        's_ordine': _ordine_chiavi(coppie, 2, campi[split][1] == 'categorico') if split else [],
    }

def _valida_grafico_esplora(config):
    """Configurazione di un grafico validata: campi nel registro, combinazioni di tipo e confronto coerenti."""
    unita = config.get('unita') or 'persone'
    if unita not in ESPLORA_UNITA:
        raise ValueError(f'Unità di analisi non valida: {unita}')
    campi = _campi_unita(unita)
    tipo = config.get('tipo') or 'bar'
    metrica = config.get('metrica') or 'count'
    num = config.get('num') or 'eta'
    grana = config.get('grana') or 'month'
    confronto = config.get('confronto') or 'none'
    if tipo not in ESPLORA_TIPI:
        raise ValueError(f'Tipo di grafico non valido: {tipo}')
    if metrica not in ESPLORA_METRICHE or num not in ESPLORA_NUMERICI:
        raise ValueError('Misura o campo numerico non valido')
    if grana not in ESPLORA_GRANA or confronto not in ESPLORA_CONFRONTI:
        raise ValueError('Granularità o confronto non valido')

    x = config.get('x') or None
    split = config.get('split') or None
    heat = config.get('heat') or 'count'
    if heat not in ESPLORA_HEAT:
        raise ValueError('Modalità della mappa di calore non valida')
    if tipo == 'kpi':
        x = split = None
    elif tipo in ('pie', 'hist', 'box', 'combo'):
        split = None
    if tipo != 'kpi' and x not in campi:
        raise ValueError('Campo X non disponibile per questa unità di analisi')
    if split is not None and (split not in campi or split == x):
        raise ValueError('Campo di suddivisione non valido')
    if tipo in ('heatmap', 'stack100') and split is None:
        raise ValueError('Questo tipo di grafico richiede una suddivisione')
    if tipo == 'stack100' and metrica not in ('count', 'unique', 'sum'):
        raise ValueError('Le barre al 100% richiedono una misura additiva')
    if tipo in ('hist', 'scatter') and campi[x][1] != 'numerico':
        raise ValueError('Questo tipo di grafico richiede un campo X numerico')
    if tipo == 'hist' and metrica not in ('count', 'unique'):
        raise ValueError('L’istogramma usa il conteggio o le persone distinte')
    if tipo == 'scatter':
        if split is None or campi[split][1] != 'numerico':
            raise ValueError('La dispersione richiede un secondo campo numerico')
        metrica = 'unique'
    if tipo == 'combo' and campi[x][1] != 'data':
        raise ValueError('Barre + linea richiede un campo X di tipo data')
    if confronto == 'previous':
        if tipo not in ('line', 'combo') or split or metrica == 'pct' or campi[x][1] != 'data':
            raise ValueError('Confronto con il periodo dell’anno precedente: solo linea o barre + linea su una data, '
                             'senza suddivisione e con misura non percentuale')

    return {
        'unita': unita, 'tipo': tipo, 'x': x, 'split': split, 'metrica': metrica, 'num': num,
        'grana': grana, 'confronto': confronto, 'heat': heat,
        'filtri_globali': _valida_filtri_esplora(config.get('filtri_globali'), campi),
        'filtri': _valida_filtri_esplora(config.get('filtri'), campi),
    }

def _stesso_periodo_anno_prima(periodo):
    """'2025-03' -> '2024-03'; '2025 Q2' -> '2024 Q2'; '2025' -> '2024'."""
    return f'{int(periodo[:4]) - 1}{periodo[4:]}'

@q
def esplora_campi(unita='persone'):
    """Campi disponibili per l'unità di analisi, con i valori ammessi nei filtri (solo quelli con almeno SOGLIA_CELLA persone)."""
    if unita not in ESPLORA_UNITA:
        raise ValueError(f'Unità di analisi non valida: {unita}')
    campi = _campi_unita(unita)
    persone_per_valore = {c: {} for c, (_, tipo) in campi.items() if tipo == 'categorico'}
    for riga in _righe_esplora(unita):
        for campo, mappa in persone_per_valore.items():
            mappa.setdefault(riga[campo], set()).add(riga['id'])
    def valori_ammessi(mappa):
        ammessi = [v for v in mappa if len(mappa[v]) >= SOGLIA_CELLA]
        return sorted(ammessi, key=lambda v: (-len(mappa[v]), v))[:ESPLORA_MAX_VALORI]
    return {
        'unita': unita,
        'soglia': SOGLIA_CELLA,
        'campi': [{'key': c, 'label': etichetta, 'tipo': tipo,
                   'valori': valori_ammessi(persone_per_valore[c]) if tipo == 'categorico' else None}
                  for c, (etichetta, tipo) in campi.items()],
    }

@q
def esplora_grafico(config=None):
    """Dati aggregati di un grafico: righe (x, serie, valore, persone), ordini, totale, media e confronto."""
    cfg = _valida_grafico_esplora(config or {})
    campi = _campi_unita(cfg['unita'])
    filtri = cfg['filtri_globali'] + cfg['filtri']
    righe = [r for r in _righe_esplora(cfg['unita']) if all(_corrisponde(r, f, campi) for f in filtri)]
    v, n = _misura(righe, cfg['metrica'], cfg['num'], len(righe))
    risposta = {'tipo': cfg['tipo'], 'soglia': SOGLIA_CELLA, 'soppresso': n is None,
                'totale': {'v': v, 'n': n}, 'righe': [], 'x_ordine': [], 's_ordine': [],
                'media': None, 'confronto': None}
    if n is None or cfg['tipo'] == 'kpi':
        return risposta

    agg = (_box_esplora(righe, campi, cfg['x'], cfg['num'], cfg['grana']) if cfg['tipo'] == 'box' else
           _aggrega_esplora(righe, campi, cfg['x'], cfg['split'], cfg['grana'], cfg['metrica'], cfg['num'],
                            cfg['heat'] if cfg['tipo'] == 'heatmap' else None))
    risposta.update(agg)
    valori = [r['v'] for r in agg['righe'] if r['v'] is not None]
    if cfg['confronto'] == 'average' and valori:
        risposta['media'] = round(sum(valori) / len(valori), 2)
    if cfg['confronto'] == 'previous':
        precedenti = _aggrega_esplora(righe, campi, cfg['x'], None, cfg['grana'], cfg['metrica'], cfg['num'])['righe']
        per_periodo = {r['x']: r['v'] for r in precedenti}
        risposta['confronto'] = [{'x': periodo, 'v': per_periodo.get(_stesso_periodo_anno_prima(periodo))}
                                 for periodo in agg['x_ordine']]
    return risposta
