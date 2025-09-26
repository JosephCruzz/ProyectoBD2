import { useEffect, useMemo, useState } from 'react';
import { listTables, getTableColumns } from '../api';

export default function CreateViewForm({ onCancel, onCreate, conn }) {
    const [mode, setMode] = useState('visual'); // 'visual' | 'sql'
    const [viewName, setViewName] = useState('');
    const [columnList, setColumnList] = useState(''); // opcional para el CREATE VIEW (col1, col2)
    const [tables, setTables] = useState([]);
    const [baseTable, setBaseTable] = useState('');
    const [availableCols, setAvailableCols] = useState([]);
    const [selectedCols, setSelectedCols] = useState([]);
    const [whereClause, setWhereClause] = useState('');
    const [sqlText, setSqlText] = useState('SELECT 1 AS sample FROM RDB$DATABASE');

    useEffect(() => {
        let cancelled = false;
        async function load() {
            try {
                const t = await listTables(conn);
                if (!cancelled) setTables(t || []);
            } catch (e) {
                console.error(e);
            }
        }
        load();
        return () => { cancelled = true; };
    }, [conn]);

    useEffect(() => {
        if (!baseTable) {
            setAvailableCols([]);
            setSelectedCols([]);
            return;
        }
        let cancelled = false;
        async function loadCols() {
            try {
                const cols = await getTableColumns(baseTable, conn);
                if (!cancelled) {
                    const safe = Array.isArray(cols) ? cols : [];
                    setAvailableCols(safe);
                    setSelectedCols(safe.map(c => c.name));
                }
            } catch (e) {
                console.error(e);
                if (!cancelled) {
                    setAvailableCols([]);
                    setSelectedCols([]);
                }
            }
        }
        loadCols();
        return () => { cancelled = true; };
    }, [baseTable, conn]);

    function normalizeSelect(text) {
        if (!text) return '';
        let s = text.trim().replace(/;+$/, '');
        const hasFrom = /\bfrom\b/i.test(s);
        if (!hasFrom) s = `${s} FROM RDB$DATABASE`;
        return s;
    }

    // SQL generado en modo visual
    const visualSelect = useMemo(() => {
        if (!baseTable || selectedCols.length === 0) return '';
        const cols = selectedCols.map(c => `"${c}"`).join(', ');
        const where = whereClause.trim() ? `\nWHERE ${whereClause.trim().replace(/;+$/, '')}` : '';
        return `SELECT ${cols}\nFROM "${baseTable}"${where}`;
    }, [baseTable, selectedCols, whereClause]);

    function createSql() {
        const name = viewName.trim();
        const colsDecl = columnList.trim();
        const colsPart = colsDecl ? ` (${colsDecl})` : '';
        if (mode === 'visual') {
            const sel = visualSelect;
            if (!name || !sel) return '';
            return `CREATE VIEW "${name}"${colsPart} AS\n${sel}`;
        } else {
            const sel = normalizeSelect(sqlText);
            if (!name || !sel) return '';
            return `CREATE VIEW "${name}"${colsPart} AS\n${sel}`;
        }
    }

    function handleCreate() {
        const sql = createSql();
        if (!sql) {
            alert('Completa el nombre de la vista y la definición.');
            return;
        }
        onCreate(sql);
    }

    function toggleCol(col) {
        setSelectedCols(prev => prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]);
    }

    return (
        <div style={{ border: '1px solid #ccc', padding: 12, borderRadius: 6, background: '#fff' }}>
            <h3 style={{ marginTop: 0 }}>Crear vista</h3>

            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <button onClick={() => setMode('visual')} disabled={mode === 'visual'}>Modo visual</button>
                <button onClick={() => setMode('sql')} disabled={mode === 'sql'}>Modo SQL</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8, marginBottom: 8 }}>
                <input
                    placeholder="Nombre de la vista (ej. V_EMPLOYEES)"
                    value={viewName}
                    onChange={e => setViewName(e.target.value)}
                />
                <input
                    placeholder="Lista de columnas (opcional, ej. ID, NAME)"
                    value={columnList}
                    onChange={e => setColumnList(e.target.value)}
                />
            </div>

            {mode === 'visual' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                        <div style={{ marginBottom: 6, fontWeight: 600 }}>Tabla base</div>
                        <select value={baseTable} onChange={e => setBaseTable(e.target.value)} style={{ width: '100%' }}>
                            <option value="">-- seleccionar tabla --</option>
                            {tables.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                        </select>

                        <div style={{ marginTop: 12, fontWeight: 600 }}>Columnas</div>
                        <div style={{ border: '1px solid #eee', maxHeight: 180, overflow: 'auto', padding: 6 }}>
                            {availableCols.length === 0 && <div style={{ color: '#777' }}>Selecciona una tabla</div>}
                            {availableCols.map(c => (
                                <label key={c.name} style={{ display: 'block', marginBottom: 4, cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={selectedCols.includes(c.name)}
                                        onChange={() => toggleCol(c.name)}
                                        style={{ marginRight: 6 }}
                                    />
                                    {c.name}
                                </label>
                            ))}
                        </div>

                        <div style={{ marginTop: 12, fontWeight: 600 }}>Filtro (WHERE) opcional</div>
                        <input
                            placeholder='ej. "STATUS" = 1'
                            value={whereClause}
                            onChange={e => setWhereClause(e.target.value)}
                            style={{ width: '100%' }}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 6, fontWeight: 600 }}>Previsualización SELECT</div>
                        <pre style={{ background: '#f7f7f7', padding: 8, minHeight: 180, whiteSpace: 'pre-wrap' }}>
{visualSelect || '-- Selecciona una tabla y columnas para generar el SELECT'}
            </pre>
                    </div>
                </div>
            ) : (
                <div>
                    <div style={{ marginBottom: 6, fontWeight: 600 }}>Definición SELECT (sin punto y coma)</div>
                    <textarea
                        rows={8}
                        value={sqlText}
                        onChange={e => setSqlText(e.target.value)}
                        style={{ width: '100%', fontFamily: 'monospace' }}
                    />
                </div>
            )}

            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <button onClick={handleCreate}>Crear</button>
                <button onClick={onCancel}>Cancelar</button>
            </div>

            <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 13, color: '#666' }}>CREATE VIEW generado:</div>
                <pre style={{ background: '#f7f7f7', padding: 8, whiteSpace: 'pre-wrap' }}>
{createSql() || '-- Completa los datos para ver el DDL'}
        </pre>
            </div>
        </div>
    );
}