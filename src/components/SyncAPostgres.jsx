import React, { useState } from 'react';
import { syncToPostgres } from '../api';

export default function SyncToPostgresDialog({ open, onClose, firebirdConnHeaders }) {
    const [form, setForm] = useState({
        host: '',
        port: 5432,
        database: '',
        user: '',
        password: '',
        ssl: false
    });
    const [includeData, setIncludeData] = useState(true);
    const [confirmNewDb, setConfirmNewDb] = useState(false);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    if (!open) return null;

    const disabled = loading || !confirmNewDb || !form.host || !form.database || !form.user;

    const onChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((p) => ({ ...p, [name]: type === 'checkbox' ? checked : (name === 'port' ? Number(value) : value) }));
    };

    const runSync = async () => {
        setLoading(true);
        setError('');
        setResult(null);
        try {
            const res = await syncToPostgres(firebirdConnHeaders, form, { includeData });
            setResult(res);
        } catch (e) {
            setError(e.message || 'Fallo en la sincronización');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
            <div style={{ background: '#fff', borderRadius: 8, width: 520, maxWidth: '92vw', padding: 16 }}>
                <h3 style={{ margin: '0 0 8px' }}>Sincronizar a PostgreSQL</h3>
                <p style={{ margin: '0 0 12px', color: '#b45309', background: '#fffbeb', padding: 8, borderRadius: 6 }}>
                    Importante: la base de datos de destino debe ser NUEVA y estar vacía (recién creada).
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label>
                        Host
                        <input name="host" value={form.host} onChange={onChange} style={{ width: '100%' }} />
                    </label>
                    <label>
                        Puerto
                        <input name="port" type="number" value={form.port} onChange={onChange} style={{ width: '100%' }} />
                    </label>
                    <label>
                        Base de datos
                        <input name="database" value={form.database} onChange={onChange} style={{ width: '100%' }} />
                    </label>
                    <label>
                        Usuario
                        <input name="user" value={form.user} onChange={onChange} style={{ width: '100%' }} />
                    </label>
                    <label>
                        Password
                        <input name="password" type="password" value={form.password} onChange={onChange} style={{ width: '100%' }} />
                    </label>
                    <label style={{ alignSelf: 'end' }}>
                        <input name="ssl" type="checkbox" checked={form.ssl} onChange={onChange} /> SSL
                    </label>
                </div>

                <div style={{ marginTop: 10 }}>
                    <label>
                        <input type="checkbox" checked={includeData} onChange={(e) => setIncludeData(e.target.checked)} /> Incluir datos (INSERT)
                    </label>
                </div>

                <div style={{ marginTop: 10 }}>
                    <label>
                        <input type="checkbox" checked={confirmNewDb} onChange={(e) => setConfirmNewDb(e.target.checked)} />
                        Confirmo que la BD de destino es nueva y está vacía
                    </label>
                </div>

                {error && <div style={{ color: '#b91c1c', marginTop: 10 }}>Error: {error}</div>}
                {result && (
                    <div style={{ marginTop: 10, color: '#065f46', background: '#ecfdf5', padding: 8, borderRadius: 6 }}>
                        Sincronización completada
                        {result?.details?.tables ? ` • Tablas: ${result.details.tables}` : ''}
                        {result?.details?.rows ? ` • Filas: ${result.details.rows}` : ''}
                        {result?.details?.elapsedMs ? ` • ${result.details.elapsedMs} ms` : ''}
                    </div>
                )}

                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
                    <button onClick={onClose} disabled={loading}>Cerrar</button>
                    <button onClick={runSync} disabled={disabled}>{loading ? 'Sincronizando…' : 'Sincronizar'}</button>
                </div>
            </div>
        </div>
    );
}