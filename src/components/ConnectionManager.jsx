import { useEffect, useMemo, useState } from 'react';
import { testConnection } from '../api';

const empty = { name: '', host: '127.0.0.1', port: 3050, database: '/var/lib/firebird/data/DatabaseManager.fdb', user: 'sysdba', password: 'masterkey' };

export default function ConnectionManager({ current, onSelect }) {
    const [form, setForm] = useState(empty);
    const [list, setList] = useState([]);
    const [busy, setBusy] = useState(false);

    // Cargar conexiones guardadas una sola vez (no autoaplicar para evitar cambios inesperados)
    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('fb_conns') || '[]');
            if (Array.isArray(saved)) setList(saved);
        } catch {
            setList([]);
        }
    }, []);

    // Sincroniza el formulario con la conexión activa cuando cambia realmente
    const currKey = useMemo(() => current ? `${current.user}@${current.host}:${current.port}|${current.database}` : '', [current]);
    useEffect(() => {
        if (!current) return;
        const newKey = `${current.user}@${current.host}:${current.port}|${current.database}`;
        if (newKey !== currKey) {
            setForm({
                name: current.name || '',
                host: current.host || '127.0.0.1',
                port: current.port || 3050,
                database: current.database || '/var/lib/firebird/data/DatabaseManager.fdb',
                user: current.user || 'sysdba',
                password: current.password || 'masterkey',
            });
        } else {
            // Si name cambió, tambien reflejarlo
            setForm(f => ({ ...f, name: current.name || f.name || '' }));
        }
    }, [currKey]);

    function saveToList(conn) {
        const key = conn.name?.trim() || `${conn.user}@${conn.host}:${conn.port}|${conn.database}`;
        const item = { ...conn, name: key };
        const updated = [...list.filter(c => c.name !== key), item];
        setList(updated);
        localStorage.setItem('fb_conns', JSON.stringify(updated));
    }

    async function test() {
        if (busy) return;
        setBusy(true);
        try {
            const res = await testConnection(form);
            alert(res.ok ? 'OK' : `Error: ${res.error}`);
            if (res.ok) {
                onSelect(form);
                saveToList(form);
            }
        } catch (e) {
            alert(String(e.message || e));
        } finally {
            setBusy(false);
        }
    }

    function applyActive() {
        if (busy) return;
        onSelect(form);
        saveToList(form);
    }

    function useConn(c) {
        if (busy) return;
        onSelect(c);
        setForm(c);
    }

    function removeConn(name) {
        const updated = list.filter(c => c.name !== name);
        setList(updated);
        localStorage.setItem('fb_conns', JSON.stringify(updated));
        if (current?.name === name) {
            setForm(empty);
        }
    }

    return (
        <div style={{ padding: 12, borderBottom: '1px solid #ddd' }}>
            <h3 style={{ margin: 0 }}>Conexiones</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <input placeholder="Nombre (opcional)" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <input placeholder="Host" value={form.host} onChange={e => setForm({ ...form, host: e.target.value })} />
                <input placeholder="Port" type="number" value={form.port} onChange={e => setForm({ ...form, port: Number(e.target.value) })} style={{ width: 90 }} />
                <input placeholder="Database path" value={form.database} onChange={e => setForm({ ...form, database: e.target.value })} style={{ minWidth: 260 }} />
                <input placeholder="User" value={form.user} onChange={e => setForm({ ...form, user: e.target.value })} />
                <input placeholder="Password" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                <button onClick={test} disabled={busy}>{busy ? 'Probando...' : 'Probar'}</button>
                <button onClick={applyActive} disabled={busy}>Aplicar</button>
            </div>

            {list.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {list.map(c => (
                        <div key={c.name} style={{ border: '1px solid #ccc', padding: 6, borderRadius: 4, background: current?.name === c.name ? '#eef5ff' : 'white' }}>
                            <div style={{ fontWeight: 600, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                            <div style={{ fontSize: 12 }}>{c.user}@{c.host}:{c.port}</div>
                            <div style={{ fontSize: 12, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.database}</div>
                            <div style={{ marginTop: 4 }}>
                                <button onClick={() => useConn(c)} disabled={busy}>Usar</button>
                                <button onClick={() => removeConn(c.name)} style={{ marginLeft: 6 }} disabled={busy}>Borrar</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {current && <div style={{ marginTop: 8, fontSize: 12, color: '#555' }}>
                Conexión activa: {current.name || `${current.user}@${current.host}:${current.port}`}
            </div>}
        </div>
    );
}