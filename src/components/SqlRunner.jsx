import React, { useState } from 'react';
import { runSql } from '../api';
import { DataGrid } from './DataGrid';

export default function SqlRunner({ conn }) {
    const [sql, setSql] = useState('select * from employees');
    const [result, setResult] = useState({ columns: [], rows: [], rowCount: 0, elapsedMs: 0 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function execute() {
        setLoading(true);
        setError('');
        try {
            const sanitized = String(sql).trim().replace(/;+$/, '');
            const data = await runSql(sanitized, conn);
            setResult(data);
        } catch (e) {
            setResult({ columns: [], rows: [], rowCount: 0, elapsedMs: 0 });
            setError(String(e.message || e));
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>SQL</div>
            <textarea
                value={sql}
                onChange={(e) => setSql(e.target.value)}
                style={{ width: '100%', minHeight: 100 }}
                spellCheck={false}
            />
            <div style={{ marginTop: 8 }}>
                <button onClick={execute} disabled={loading || !conn}>
                    {loading ? 'Ejecutando...' : 'Ejecutar'}
                </button>
                {!conn && <span style={{ marginLeft: 8, color: '#c00' }}>Seleccione una conexión</span>}
            </div>

            {error && <div style={{ color: '#c00', marginTop: 10 }}>Error: {error}</div>}

            <div style={{ marginTop: 12 }}>
                <DataGrid data={result} />
            </div>
        </div>
    );
}