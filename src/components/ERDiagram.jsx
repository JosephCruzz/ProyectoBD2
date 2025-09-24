import React, { useEffect, useMemo, useState } from 'react';
import { obtenerModeloER, listTables } from '../api';

// TODO: hacer estos valores configurables
const TABLA_WIDTH = 260;
const HEADER_H = 34;
const ROW_H = 22;
const MARGIN_X = 10;
const MARGIN_Y = 10;
const SEP_X = 300;
const SEP_Y = 220;

export default function DiagramaER({ conn }) {
    const [modelo, setModelo] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!conn) return;

        let cancelled = false;

        const loadData = async () => {
            setLoading(true);
            setError('');

            try {
                let erModel = await obtenerModeloER(conn, { includeSystem: false });

                // fallback: si no hay modelo, intentar obtener solo nombres de tablas
                if (!erModel || Object.keys(erModel.tables || {}).length === 0) {
                    const tables = await listTables(conn, { system: false });
                    const tableNames = tables
                        .map(t => t.name || t.relation_name || t.table_name)
                        .filter(n => n);

                    if (tableNames.length > 0) {
                        erModel = {
                            tables: {},
                            relations: []
                        };

                        tableNames.forEach(name => {
                            erModel.tables[name] = {
                                name: name,
                                columns: [] // sin columnas por ahora
                            };
                        });
                    }
                }

                if (!cancelled) {
                    setModelo(erModel || { tables: {}, relations: [] });
                }
            } catch (err) {
                console.error('Error loading ER diagram:', err); // debug
                if (!cancelled) {
                    setError(err.message || 'Error cargando diagrama');
                }
            }

            if (!cancelled) {
                setLoading(false);
            }
        };

        loadData();
        return () => { cancelled = true; };
    }, [conn]);

    // memoizar PKs para performance
    const primaryKeys = useMemo(() => {
        const pks = new Set();

        if (modelo?.tables) {
            Object.entries(modelo.tables).forEach(([tableName, table]) => {
                if (table.columns) {
                    table.columns.forEach(col => {
                        if (col.isPk) {
                            pks.add(`${tableName.toUpperCase()}::${col.name.toUpperCase()}`);
                        }
                    });
                }
            });
        }

        return pks;
    }, [modelo]);

    const foreignKeys = useMemo(() => {
        const fks = new Set();

        if (modelo?.relations) {
            modelo.relations.forEach(rel => {
                if (rel.from?.table && rel.from?.column) {
                    fks.add(`${rel.from.table.toUpperCase()}::${rel.from.column.toUpperCase()}`);
                }
            });
        }

        return fks;
    }, [modelo]);

    // calcular posiciones de las tablas en grid
    const tablePositions = useMemo(() => {
        if (!modelo?.tables) {
            return { nodes: {}, dims: { w: 400, h: 300 } };
        }

        const tableNames = Object.keys(modelo.tables);
        const cols = Math.ceil(Math.sqrt(tableNames.length)); // layout cuadrado aprox
        const positions = {};

        tableNames.forEach((name, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const columnCount = modelo.tables[name].columns?.length || 0;
            const tableHeight = HEADER_H + MARGIN_Y + Math.min(columnCount, 12) * ROW_H + MARGIN_Y;

            positions[name] = {
                x: 50 + col * SEP_X,
                y: 50 + row * SEP_Y,
                w: TABLA_WIDTH,
                h: tableHeight
            };
        });

        const totalWidth = 50 + cols * SEP_X + TABLA_WIDTH;
        const totalHeight = 50 + Math.ceil(tableNames.length / cols) * SEP_Y + 100;

        return {
            nodes: positions,
            dims: { w: totalWidth, h: totalHeight }
        };
    }, [modelo]);

    const getConnectionPoint = (tableName, columnName, side = 'right') => {
        const pos = tablePositions.nodes[tableName];
        const table = modelo.tables[tableName];

        if (!pos || !table) return null;

        let colIndex = -1;
        if (table.columns && columnName) {
            colIndex = table.columns.findIndex(c =>
                c.name.toUpperCase() === columnName.toUpperCase()
            );
        }

        const y = colIndex >= 0
            ? pos.y + HEADER_H + MARGIN_Y + colIndex * ROW_H + ROW_H / 2
            : pos.y + pos.h / 2; // center if column not found

        const x = side === 'left' ? pos.x : pos.x + pos.w;

        return { x, y };
    };

    // early returns
    if (!conn) {
        return <div style={{ padding: 16 }}>Selecciona una conexión primero</div>;
    }

    if (loading) {
        return <div style={{ padding: 16 }}>Cargando...</div>;
    }

    if (error) {
        return <div style={{ padding: 16, color: '#dc2626' }}>Error: {error}</div>;
    }

    if (!modelo || Object.keys(modelo.tables).length === 0) {
        return <div style={{ padding: 16 }}>No se encontraron tablas</div>;
    }

    return (
        <div style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            minHeight: 400,
            overflow: 'auto',
            backgroundColor: '#fafafa' // subtle bg
        }}>
            {/* SVG para las relaciones */}
            <svg
                width={tablePositions.dims.w}
                height={tablePositions.dims.h}
                style={{ position: 'absolute', top: 0, left: 0, zIndex: 1 }}
            >
                <defs>
                    <marker
                        id="arrow"
                        markerWidth="10"
                        markerHeight="10"
                        refX="9"
                        refY="3"
                        orient="auto"
                        markerUnits="strokeWidth"
                    >
                        <path d="M0,0 L0,6 L9,3 z" fill="#666" />
                    </marker>
                </defs>

                {modelo.relations?.map((relation, idx) => {
                    const fromPoint = getConnectionPoint(
                        relation.from.table,
                        relation.from.column,
                        'right'
                    );
                    const toPoint = getConnectionPoint(
                        relation.to.table,
                        relation.to.column,
                        'left'
                    );

                    if (!fromPoint || !toPoint) return null;

                    // simple L-shaped path
                    const midX = (fromPoint.x + toPoint.x) / 2;

                    return (
                        <path
                            key={`rel-${idx}`}
                            d={`M ${fromPoint.x} ${fromPoint.y} L ${midX} ${fromPoint.y} L ${midX} ${toPoint.y} L ${toPoint.x} ${toPoint.y}`}
                            stroke="#2563eb"
                            strokeWidth="2"
                            fill="none"
                            markerEnd="url(#arrow)"
                        />
                    );
                })}
            </svg>

            {/* Render tables */}
            {Object.entries(modelo.tables).map(([tableName, table]) => {
                const pos = tablePositions.nodes[tableName];
                if (!pos) return null;

                return (
                    <div
                        key={tableName}
                        style={{
                            position: 'absolute',
                            left: pos.x,
                            top: pos.y,
                            width: pos.w,
                            backgroundColor: 'white',
                            border: '2px solid #e5e7eb',
                            borderRadius: 6,
                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                            zIndex: 2
                        }}
                    >
                        {/* Table header */}
                        <div style={{
                            backgroundColor: '#f8fafc',
                            padding: '8px 12px',
                            fontWeight: '600',
                            borderBottom: '1px solid #d1d5db',
                            borderTopLeftRadius: 4,
                            borderTopRightRadius: 4,
                            fontSize: '14px'
                        }}>
                            {tableName}
                        </div>

                        {/* Table columns */}
                        <div style={{ padding: '6px 12px' }}>
                            {table.columns?.length > 0 ? (
                                table.columns.map((column, idx) => {
                                    const isPK = primaryKeys.has(
                                        `${tableName.toUpperCase()}::${column.name.toUpperCase()}`
                                    );
                                    const isFK = foreignKeys.has(
                                        `${tableName.toUpperCase()}::${column.name.toUpperCase()}`
                                    );

                                    return (
                                        <div
                                            key={idx}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                padding: '2px 0',
                                                fontSize: '12px'
                                            }}
                                        >
                                            {/* Key indicator */}
                                            <div
                                                style={{
                                                    width: 6,
                                                    height: 6,
                                                    borderRadius: '50%',
                                                    backgroundColor: isPK ? '#10b981' : (isFK ? '#3b82f6' : '#9ca3af'),
                                                    marginRight: 6,
                                                    flexShrink: 0
                                                }}
                                                title={isPK ? 'Primary Key' : (isFK ? 'Foreign Key' : '')}
                                            />
                                            <span style={{
                                                fontWeight: isPK ? '600' : '400',
                                                color: isPK ? '#065f46' : '#374151'
                                            }}>
                                                {column.name}
                                                {column.notNull && ' *'}
                                            </span>
                                        </div>
                                    );
                                })
                            ) : (
                                <div style={{
                                    color: '#9ca3af',
                                    fontStyle: 'italic',
                                    fontSize: '12px'
                                }}>
                                    Sin columnas disponibles
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}