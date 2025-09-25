import { useEffect, useState } from 'react';
import { listTables, listViews, listProcedures, listFunctions, listTriggers, listSequences, listIndexes, listPackages } from '../api';

const groups = [
    { key: 'tables', label: 'Tablas' },
    { key: 'views', label: 'Vistas' },
    { key: 'packages', label: 'Paquetes' },
    { key: 'procedures', label: 'Procedimientos' },
    { key: 'functions', label: 'Funciones' },
    { key: 'triggers', label: 'Disparadores' },
    { key: 'sequences', label: 'Secuencias' },
    { key: 'indexes', label: 'Índices' },
    { key: 'er', label: 'Diagrama ER' },
    { key: 'sync', label: 'Sincronizacion'},
];


export default function ObjectBrowser({ conn, onSelect }) {
    const [items, setItems] = useState([]);
    const [active, setActive] = useState('tables');

    useEffect(() => {
        if (!conn) return;
        load(active);
    }, [conn, active]);

    async function load(kind) {
        setActive(kind);
        let data = [];
        try {
            if (kind === 'tables') data = await listTables(conn);
            if (kind === 'views') data = await listViews(conn);
            if (kind === 'packages') data = await listPackages(conn);
            if (kind === 'procedures') data = await listProcedures(conn);
            if (kind === 'functions') data = await listFunctions(conn);
            if (kind === 'triggers') data = await listTriggers(conn);
            if (kind === 'sequences') data = await listSequences(conn);
            if (kind === 'indexes') data = await listIndexes(conn);
                        if (kind === 'er') {
                                data = [{ name: 'Abrir Diagrama…' }];
                                    if (typeof onSelect === 'function') {
                                        onSelect({ kind: 'er', name: null });
                                    }
                            }
                        if (kind === 'sync') {
                            data = [{name: 'Sincronizar a PostgrSQL' }]
                        }
        } catch (e) {
            console.error(e);
            data = [];
        }
        setItems(data);
    }


    return (
        <div style={{ width: 280, borderRight: '1px solid #ddd', padding: 8, overflow: 'auto' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {groups.map(g => (
                    <button key={g.key} onClick={() => load(g.key)} style={{ background: active === g.key ? '#e6f0ff' : 'white' }}>
                        {g.label}
                    </button>
                ))}
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {items.map((it, i) => {
                    const name = it?.name || it?.relation_name || it?.index_name;
                    return (
                        <li
                            key={name || `${active}-${i}`}
                            style={{ padding: '4px 6px', cursor: 'pointer' }}
                            onClick={() => {
                                if (typeof onSelect === 'function') {
                                    onSelect({ kind: active, name: name ?? null });
                                }
                            }}
                        >
                            {name ?? '(sin nombre)'}
                        </li>
                    );
                })}
            </ul>

        </div>
    );
}
