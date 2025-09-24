import React, { useState } from 'react';
import { useSqlQuery } from '../hooks/useSqlQuery';
import { DataGrid } from './DataGrid';

export default function QueryRunner({ activeConnectionHeaders }) {
    const [sql, setSql] = useState('select * from employees');
    const { result, error, loading, exec } = useSqlQuery();

    const run = () => exec(sql, [], activeConnectionHeaders || {});

    return (
        <div>
            <div style={{ margin: '8px 0' }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>SQL</div>
                <textarea
                    value={sql}
                    onChange={(e) => setSql(e.target.value)}
                    style={{ width: '100%', minHeight: 100 }}
                    spellCheck={false}
                />
            </div>
            <button onClick={run} disabled={loading}>{loading ? 'Ejecutando...' : 'Ejecutar'}</button>

            {error && <div style={{ color: '#c00', marginTop: 10 }}>Error: {error}</div>}

            <div style={{ marginTop: 12 }}>
                <DataGrid data={result} />
            </div>
        </div>
    );
}