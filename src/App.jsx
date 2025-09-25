import React, { useEffect, useMemo, useState } from 'react';
import ConnectionManager from './components/ConnectionManager.jsx';
import ObjectBrowser from './components/ObjectBrowser.jsx';
import SqlRunner from './components/SqlRunner.jsx';
import DdlPanel from './components/DdlPanel.jsx';
import { runSql } from './api';
import CreateTableForm from './components/CreateTableForm.jsx';
import CreateViewForm from './components/CreateViewForm.jsx';
import './styles.css';
import SyncAPostgres from './components/SyncAPostgres';

function App() {
    const [conn, setConn] = useState(null);
    const [selected, setSelected] = useState(null); // { kind, name }
    const [showCreateTable, setShowCreateTable] = useState(false);
    const [showCreateView, setShowCreateView] = useState(false);

  useEffect(() => {
    setSelected(null);
  }, [conn]);

  const browserKey = useMemo(() => {
    if (!conn) return 'no-conn';
    return `${conn.user}@${conn.host}:${conn.port}|${conn.database}`;
  }, [conn]);

  async function _executeCreate(sql) { //talvez la use despues
    try {
      const sanitized = String(sql).trim().replace(/;+$/, '');
      await runSql(sanitized, conn);
      alert('Creado correctamente');
      setShowCreateTable(false);
      setShowCreateView(false);
    } catch (e) {
      alert(`Error: ${e.message || e}`);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <ConnectionManager current={conn} onSelect={setConn} />
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
            <ObjectBrowser
                key={browserKey}
                conn={conn}
                onSelect={(selOrKind, maybeName) => {
                    if (selOrKind && typeof selOrKind === 'object') {
                        setSelected(selOrKind);
                    } else {
                        setSelected({ kind: selOrKind, name: maybeName });
                    }
                }}
            />
            <div style={{ flex: 1, padding: 12, overflow: 'auto' }}>
                <h2 style={{ marginTop: 0 }}>Database Manager</h2>

                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <button onClick={() => { setShowCreateTable(v => !v); if (!showCreateTable) setShowCreateView(false); }}>
                        {showCreateTable ? 'Ocultar crear tabla' : 'Crear tabla'}
                    </button>
                    <button onClick={() => { setShowCreateView(v => !v); if (!showCreateView) setShowCreateTable(false); }}>
                        {showCreateView ? 'Ocultar crear vista' : 'Crear vista'}
                    </button>
                </div>

                {selected ? (
                    <div style={{ marginBottom: 8 }}>
                        <div>
                            Seleccionado: <b>{String(selected?.kind ?? '')}</b> / <b>{String(selected?.name ?? '')}</b>
                        </div>
                    </div>
                ) : (
                    <div style={{ color: '#666', marginBottom: 8 }}>Seleccione un objeto o ejecute SQL.</div>
                )}

                {/* Mostrar UI de sincronización cuando el usuario elige "sync" */}
                {selected?.kind === 'sync' && (
                    <SyncAPostgres
                        open={true}
                        firebirdConnHeaders={conn}
                        onClose={() => setSelected(null)}
                    />
                )}

                <DdlPanel conn={conn} selected={selected} />
                <SqlRunner conn={conn} />
            </div>
        </div>

    </div>
  );
}

export default App;