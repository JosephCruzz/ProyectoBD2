import React, { useEffect, useRef, useState, /* lazy, */ Suspense } from 'react';
import { getTableDDL, getViewSource, getProcedureSource, getFunctionSource, getTriggerSource } from '../api';
import ERDiagram from './ERDiagram.jsx';

export default function DdlPanel({ conn, selected }) {
    const [ddl, setDdl] = useState('');
    const [loading, setLoading] = useState(false);
    const latestReq = useRef(null);

    useEffect(() => {
        let isMounted = true;

        if (!conn || !selected) {
            setDdl('');
            return () => { isMounted = false; };
        }

        if (selected.kind === 'er') {
            return () => { isMounted = false; };
        }

        setLoading(true);
        const reqId = Symbol('ddl-load');
        latestReq.current = reqId;

        async function load() {
            try {
                if (selected.kind === 'tables') {
                    const txt = await getTableDDL(conn, selected.name);
                    if (!isMounted || latestReq.current !== reqId) return;
                    setDdl(txt || '');
                    return;
                }
                if (selected.kind === 'views') {
                    const txt = await getViewSource(conn, selected.name);
                    if (!isMounted || latestReq.current !== reqId) return;
                    setDdl(txt || '-- (sin fuente declarada para la vista)');
                    return;
                }
                if (selected.kind === 'procedures') {
                    const txt = await getProcedureSource(conn, selected.name);
                    if (!isMounted || latestReq.current !== reqId) return;
                    setDdl(txt || '-- (sin fuente declarada para el procedimiento)');
                    return;
                }
                if (selected.kind === 'functions') {
                    const txt = await getFunctionSource(conn, selected.name);
                    if (!isMounted || latestReq.current !== reqId) return;
                    setDdl(txt || '-- (sin fuente declarada para la función)');
                    return;
                }
                if (selected.kind === 'triggers') {
                    const txt = await getTriggerSource(conn, selected.name);
                    if (!isMounted || latestReq.current !== reqId) return;
                    setDdl(txt || '-- (sin fuente declarada para el trigger)');
                    return;
                }
                if (!isMounted || latestReq.current !== reqId) return;
                setDdl('-- Fuente/DDL no disponible para este tipo de objeto. Use el panel SQL.');
            } catch (e) {
                if (!isMounted || latestReq.current !== reqId) return;
                const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
                setDdl(`Error: ${msg}`);
            } finally {
                if (isMounted && latestReq.current === reqId) {
                    setLoading(false);
                }
            }
        }

        load();

        return () => {
            isMounted = false;
        };
    }, [conn, selected?.kind, selected?.name]);

    const title = selected?.kind === 'tables' ? 'DDL' : 'Fuente/DDL';

    function sanitizeFilename(name) {
        const safe = (name || 'ddl').toString().toLowerCase()
            .replace(/[^a-z0-9._-]+/gi, '_')
            .replace(/^_+|_+$/g, '');
        const suffix = selected?.kind ? String(selected.kind) : 'object';
        return `${safe || 'ddl'}-${suffix}.sql`;
    }

    async function copyToClipboard() {
        const text = ddl || '';
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                alert('Copiado');
                return;
            }
        } catch {
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            ta.setAttribute('readonly', '');
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            alert('Copiado');
        } catch (fallbackCopyErr) {
            const msg = fallbackCopyErr && typeof fallbackCopyErr === 'object' && 'message' in fallbackCopyErr
                ? String(fallbackCopyErr.message)
                : String(fallbackCopyErr);
            console.error('Clipboard copy failed:', fallbackCopyErr);
            alert(`No se pudo copiar: ${msg}`);
        }
    }

    function downloadFile() {
        try {
            const blob = new Blob([ddl || ''], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = sanitizeFilename(selected?.name);
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 0);
        } catch (downloadErr) {
            const msg = downloadErr && typeof downloadErr === 'object' && 'message' in downloadErr
                ? String(downloadErr.message)
                : String(downloadErr);
            console.error('Download failed:', downloadErr);
            alert(`No se pudo descargar: ${msg}`);
        }
    }

            function ErrorBoundary({ children }) {
                    const [error, setError] = useState(null);
                    return error
                        ? <div style={{ color: '#c00', padding: 8 }}>No se pudo cargar el diagrama.</div>
                            : <BoundaryInner onError={setError} resetKey="er">{children}</BoundaryInner>;
                }
    function BoundaryInner({ children, onError, resetKey }) {
        return (
            <ErrorCatcher onError={onError} resetKey={resetKey}>
                {children}
            </ErrorCatcher>
        );
    }

    class ErrorCatcher extends React.Component {
            constructor(props) {
                        super(props);
                        this.state = { hasError: false, error: null };
                    }
            static getDerivedStateFromError(error) { return { hasError: true, error }; }
            componentDidCatch(err, info) {
                try {
                    this.props.onError?.(err, info);
                } catch {
                }
            }
            componentDidUpdate(prevProps) {
                if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
                    this.setState({ hasError: false, error: null });
                }
            }
            render() {
                if (this.state.hasError) {
                    return <div style={{ color: '#c00', padding: 8 }}>No se pudo cargar el diagrama.</div>;
                }
                return this.props.children;
            }
        }

        if (selected && selected.kind === 'er') {
                if (!conn) {
                        return <div style={{ padding: 8, textAlign: 'left' }}>Seleccione una conexión para ver el diagrama.</div>;
                    }
                    return (
                        <div style={{ height: '70vh', minHeight: 400, position: 'relative' }}>
                                <ErrorBoundary key="er">
                                    {}
                                    <ERDiagram conn={conn} />
                                </ErrorBoundary>
                            </div>
                    );
            }

    if (!selected) return <div />;

    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h3 style={{ margin: '8px 0' }}>{title}</h3>
                <button
                    onClick={copyToClipboard}
                    disabled={!conn || loading}
                    aria-label="Copiar al portapapeles"
                    title="Copiar al portapapeles"
                >
                    {loading ? 'Cargando…' : 'Copiar'}
                </button>
                <button
                    onClick={downloadFile}
                    disabled={!conn}
                    aria-label="Descargar archivo .sql"
                    title="Descargar archivo .sql"
                >
                    Descargar
                </button>
            </div>
            {loading && <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>Cargando…</div>}
            <pre style={{ background: '#f7f7f7', padding: 8, overflow: 'auto' }} spellCheck={false}>
                 {ddl}
             </pre>
        </div>
    );
}
