import React from 'react';

export function DataGrid({ data }) {
    const { columns = [], rows = [], rowCount = 0, elapsedMs = 0 } = data || {};

    const isNumberLike = (v) => typeof v === 'number';
    const isBooleanLike = (v) => typeof v === 'boolean';

    return (
        <div style={{ border: '1px solid #3a3a3a', borderRadius: 6, overflow: 'hidden' }}>
            <div style={{ padding: '6px 10px', fontSize: 12, color: '#888' }}>
                {rowCount} filas • {elapsedMs} ms
            </div>
            <div style={{ maxHeight: 480, overflow: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13 }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--table-header, #1f1f1f)' }}>
                    <tr>
                        {columns.map((c) => (
                            <th key={c.name} title={c.name} style={{ position: 'sticky', top: 0, textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid #3a3a3a', background: 'inherit', color: '#bdbdbd', whiteSpace: 'nowrap' }}>
                                {c.name}
                            </th>
                        ))}
                    </tr>
                    </thead>
                    <tbody>
                    {rows.map((r, i) => (
                        <tr key={i} style={{ background: i % 2 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                            {r.map((cell, j) => {
                                const isNull = cell === null || cell === undefined;
                                const align = isNumberLike(cell) ? 'right' : isBooleanLike(cell) ? 'center' : 'left';
                                const text = isNull ? 'NULL' : String(cell);
                                return (
                                    <td key={j} title={isNull ? '' : text} style={{ padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: isNull ? '#888' : '#ddd', textAlign: align, maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {text}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                    {rows.length === 0 && (
                        <tr>
                            <td colSpan={columns.length || 1} style={{ padding: 16, color: '#888', textAlign: 'center' }}>
                                Sin resultados
                            </td>
                        </tr>
                    )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}