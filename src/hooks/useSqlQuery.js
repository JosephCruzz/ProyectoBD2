import { useState } from 'react';

export function useSqlQuery() {
    const [result, setResult] = useState({ columns: [], rows: [], rowCount: 0, elapsedMs: 0 });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function exec(sql, params = [], connHeaders = {}) {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/sql', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...connHeaders,
                },
                body: JSON.stringify({ sql, params }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || 'SQL error');
            // Asegurar estructura
            setResult({
                columns: Array.isArray(data.columns) ? data.columns : [],
                rows: Array.isArray(data.rows) ? data.rows : [],
                rowCount: Number.isFinite(data.rowCount) ? data.rowCount : (Array.isArray(data.rows) ? data.rows.length : 0),
                elapsedMs: Number.isFinite(data.elapsedMs) ? data.elapsedMs : 0,
            });
        } catch (e) {
            setError(String(e.message || e));
            setResult({ columns: [], rows: [], rowCount: 0, elapsedMs: 0 });
        } finally {
            setLoading(false);
        }
    }

    return { result, error, loading, exec };
}