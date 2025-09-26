import { useState } from 'react';

// local safe JSON parser (kept here to avoid coupling)
async function parseJsonSafe(res) {
    try {
        return await res.json();
    } catch {
        const text = await res.text().catch(() => '');
        return { __parseError: true, text };
    }
}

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
            const data = await parseJsonSafe(res);
            if (!res.ok) {
                try {
                    console.error('useSqlQuery /api/sql failed', {
                        status: res.status,
                        statusText: res.statusText,
                        body: data?.__parseError ? data?.text : data
                    });
                } catch {/*ada*/}
                const message = (data && !data.__parseError && data.error) ? data.error
                    : (typeof data?.text === 'string' && data.text) || `SQL error (HTTP ${res.status})`;
                throw new Error(message);
            }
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