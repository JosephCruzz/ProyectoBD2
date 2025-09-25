const API = 'http://localhost:8080/api';

function withConnHeaders(conn, extra = {}) {
    const h = { 'Content-Type': 'application/json', ...extra };
    if (conn) {
        if (conn.host) h['X-FB-Host'] = conn.host;
        if (conn.port) h['X-FB-Port'] = String(conn.port);
        if (conn.database) h['X-FB-Database'] = conn.database;
        if (conn.user) h['X-FB-User'] = conn.user;
        if (conn.password) h['X-FB-Password'] = conn.password;
    }
    return h;
}

export async function runSql(sql, conn, params = []) {
    const res = await fetch('/api/sql', {
        method: 'POST',
        headers: withConnHeaders(conn),
        body: JSON.stringify({ sql, params }),
    });
    const datos = await res.json();
    if (!res.ok) throw new Error(datos?.error || 'Error de sql');
    const columns = Array.isArray(datos.columns) ? datos.columns : [];
    const rows = Array.isArray(datos.rows) ? datos.rows : [];
    const rowCount = Number.isFinite(datos.rowCount) ? datos.rowCount : rows.length;
    const elapsedMs = Number.isFinite(datos.elapsedMs) ? datos.elapsedMs : 0;
    return { columns, rows, rowCount, elapsedMs };
}

export async function testConnection(conn) {
    const res = await fetch('/api/connect/test', {
        method: 'POST',
        headers: withConnHeaders(null),
        body: JSON.stringify({
            host: conn?.host,
            port: conn?.port,
            database: conn?.database,
            user: conn?.user,
            password: conn?.password,
        }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Connection error');
    return data;
}

export async function listTables(conn, { system = false } = {}) {
    const url = `/api/metadata/tables?system=${system ? '1' : '0'}`;
    const res = await fetch(url, { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Tables error');
    return data;
}

export async function listViews(conn) {
    const res = await fetch('/api/metadata/views', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Views error');
    return data;
}

export async function listProcedures(conn) {
    const res = await fetch('/api/metadata/procedures', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Procedures error');
    return data;
}

export async function listFunctions(conn) {
    const res = await fetch('/api/metadata/functions', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Functions error');
    return data;
}

export async function listPackages(conn) {
    const res = await fetch('/api/metadata/packages', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Packages error');
    return data;
}

export async function listTriggers(conn) {
    const res = await fetch('/api/metadata/triggers', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Triggers error');
    return data;
}

export async function listSequences(conn) {
    const res = await fetch('/api/metadata/sequences', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Sequences error');
    return data;
}

export async function listIndexes(conn) {
    const res = await fetch('/api/metadata/indexes', { headers: withConnHeaders(conn) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Indexes error');
    return data;
}

export async function listColumns(conn, table) {
    const res = await fetch(`/api/metadata/columns/${encodeURIComponent(table)}`, {
        headers: withConnHeaders(conn),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Columns error');
    return data;
}

export function getTableColumns(connOrTable, maybeTable) {
    if (typeof connOrTable === 'object' && typeof maybeTable === 'string') {
        return listColumns(connOrTable, maybeTable);
    }
    if (typeof connOrTable === 'string' && typeof maybeTable === 'object') {
        return listColumns(maybeTable, connOrTable);
    }
    return Promise.resolve([]);
}

export async function getViewSource(conn, name) {
    const res = await fetch(`/api/source/view/${encodeURIComponent(name)}`, {
        headers: withConnHeaders(conn),
    });
    if (!res.ok) throw new Error('View source error');
    return res.text();
}

export async function getProcedureSource(conn, name) {
    const res = await fetch(`/api/source/procedure/${encodeURIComponent(name)}`, {
        headers: withConnHeaders(conn),
    });
    if (!res.ok) throw new Error('Procedure source error');
    return res.text();
}

export async function getFunctionSource(conn, name) {
    const res = await fetch(`/api/source/function/${encodeURIComponent(name)}`, {
        headers: withConnHeaders(conn),
    });
    if (!res.ok) throw new Error('Function source error');
    return res.text();
}

export async function getTriggerSource(conn, name) {
    const res = await fetch(`/api/source/trigger/${encodeURIComponent(name)}`, {
        headers: withConnHeaders(conn),
    });
    if (!res.ok) throw new Error('Trigger source error');
    return res.text();
}

export async function getTableDDL(conn, name) {
    const res = await fetch(`/api/ddl/table/${encodeURIComponent(name)}`, {
        headers: withConnHeaders(conn),
    });
    if (!res.ok) throw new Error('Table DDL error');
    return res.text();
}


//nuevo proyecto

export async function obtenerModeloER(conn, { incluirSistema = false } = {}) {
    // Consulta para obtener las tablas, excluyendo vistas y tablas del sistema
    const sqlTablas = `
        SELECT TRIM(r.RDB$RELATION_NAME) AS NOMBRE_TABLA
        FROM RDB$RELATIONS r
        WHERE (${incluirSistema ? '1=1' : 'COALESCE(r.RDB$SYSTEM_FLAG, 0) = 0'})
          AND COALESCE(TRIM(r.RDB$VIEW_SOURCE), '') = ''
        ORDER BY NOMBRE_TABLA
    `;

    // Consulta para obtener columnas
    const sqlColumnas = `
        SELECT
            TRIM(r.RDB$RELATION_NAME) AS NOMBRE_TABLA,
            TRIM(f.RDB$FIELD_NAME) AS NOMBRE_COLUMNA,
            COALESCE(f.RDB$NULL_FLAG, 0) AS NO_NULO,
            f.RDB$FIELD_POSITION AS POS
        FROM RDB$RELATION_FIELDS f
                 JOIN RDB$RELATIONS r ON r.RDB$RELATION_NAME = f.RDB$RELATION_NAME
        WHERE (${incluirSistema ? '1=1' : 'COALESCE(r.RDB$SYSTEM_FLAG, 0) = 0'})
          AND COALESCE(TRIM(r.RDB$VIEW_SOURCE), '') = ''
        ORDER BY NOMBRE_TABLA, POS
    `;

    const sqlPK = `
        SELECT
            TRIM(rc.RDB$RELATION_NAME) AS NOMBRE_TABLA,
            TRIM(iseg.RDB$FIELD_NAME) AS NOMBRE_COLUMNA,
            iseg.RDB$FIELD_POSITION AS POS
        FROM RDB$RELATION_CONSTRAINTS rc
                 JOIN RDB$INDEX_SEGMENTS iseg ON iseg.RDB$INDEX_NAME = rc.RDB$INDEX_NAME
        WHERE rc.RDB$CONSTRAINT_TYPE = 'PRIMARY KEY'
        ORDER BY NOMBRE_TABLA, POS
    `;

    const sqlFK = `
        SELECT
            TRIM(fk.RDB$RELATION_NAME) AS TABLA_FK,
            TRIM(iseg_fk.RDB$FIELD_NAME) AS COLUMNA_FK,
            iseg_fk.RDB$FIELD_POSITION AS POS,
            TRIM(pk.RDB$RELATION_NAME) AS TABLA_PK,
            TRIM(iseg_pk.RDB$FIELD_NAME) AS COLUMNA_PK
        FROM RDB$RELATION_CONSTRAINTS fk
                 JOIN RDB$REF_CONSTRAINTS ref ON ref.RDB$CONSTRAINT_NAME = fk.RDB$CONSTRAINT_NAME
                 JOIN RDB$RELATION_CONSTRAINTS pk ON pk.RDB$CONSTRAINT_NAME = ref.RDB$CONST_NAME_UQ
                 JOIN RDB$INDEX_SEGMENTS iseg_fk ON iseg_fk.RDB$INDEX_NAME = fk.RDB$INDEX_NAME
                 JOIN RDB$INDEX_SEGMENTS iseg_pk
                      ON iseg_pk.RDB$INDEX_NAME = pk.RDB$INDEX_NAME
                          AND iseg_pk.RDB$FIELD_POSITION = iseg_fk.RDB$FIELD_POSITION
        WHERE fk.RDB$CONSTRAINT_TYPE = 'FOREIGN KEY'
        ORDER BY TABLA_FK, POS
    `;

    const [resTablas, resColumnas, resPK, resFK] = await Promise.all([
        runSql(sqlTablas, conn),
        runSql(sqlColumnas, conn),
        runSql(sqlPK, conn),
        runSql(sqlFK, conn),
    ]);

    const normalizarFilas = (res) => {
        const indice = {};
        (res?.columns || []).forEach((c, i) => {
            let nombreColumna;
            if (typeof c === 'string') {
                nombreColumna = c;
            } else if (c && typeof c === 'object') {
                nombreColumna = c.name || c.column || c.columnname || c.label || c.Label;
            }
            if (nombreColumna) {
                indice[String(nombreColumna).toUpperCase()] = i;
            }
        });
        const filas = Array.isArray(res?.rows) ? res.rows : [];
        return filas.map((r) => {
            const obj = {};
            Object.entries(indice).forEach(([K, i]) => {
                let v = Array.isArray(r) ? r[i] : r?.[i];
                if (typeof v === 'string') v = v.trim();
                obj[K] = v;
            });
            return obj;
        });
    };

    const tablas = normalizarFilas(resTablas)
        .map((r) => r.NOMBRE_TABLA)
        .filter((n) => typeof n === 'string' && n.length > 0);

    const columnas = normalizarFilas(resColumnas);
    const pk = normalizarFilas(resPK);
    const fk = normalizarFilas(resFK);

    const modelo = { tables: {}, relations: [] };

    tablas.forEach((t) => {
        modelo.tables[t] = { name: t, columns: [], pos: null };
    });

    const conjuntoPK = new Set(
        pk
            .filter((r) => r.NOMBRE_TABLA && r.NOMBRE_COLUMNA)
            .map((r) => `${r.NOMBRE_TABLA}::${r.NOMBRE_COLUMNA}`)
    );

    columnas.forEach((r) => {
        const t = r.NOMBRE_TABLA;
        const c = r.NOMBRE_COLUMNA;
        if (!t || !modelo.tables[t]) return;
        modelo.tables[t].columns.push({
            name: typeof c === 'string' && c.length > 0 ? c : '(sin nombre)',
            isPk: c ? conjuntoPK.has(`${t}::${c}`) : false,
            notNull: !!r.NO_NULO,
        });
    });

    fk.forEach((r) => {
        const tablaFK = r.TABLA_FK;
        const tablaPK = r.TABLA_PK;
        const columnaFK = r.COLUMNA_FK;
        const columnaPK = r.COLUMNA_PK;
        if (!tablaFK || !tablaPK || !modelo.tables[tablaFK] || !modelo.tables[tablaPK]) return;
        modelo.relations.push({
            from: { table: tablaFK, column: columnaFK || '' },
            to: { table: tablaPK, column: columnaPK || '' },
        });
    });

    return modelo;
}
//no funciona la cosa esta verificar fallo de conexion dependecias no se que puercas
export async function syncToPostgres(firebirdConnHeaders, pgConn, options = {}) {
    const {
        includeData = true,
        dropIfExists = false,
        targetSchema = 'public'
    } = options;

    const res = await fetch('/api/sync/postgres', {
        method: 'POST',
        headers: withConnHeaders(firebirdConnHeaders),
        body: JSON.stringify({
            pg: {
                host: pgConn?.host,
                port: pgConn?.port ?? 5432,
                database: pgConn?.database,
                user: pgConn?.user,
                password: pgConn?.password,
                ssl: !!pgConn?.ssl
            },
            options: { includeData, dropIfExists, targetSchema }
        })
    });

    let data;
    try {
        data = await res.json();
    } catch {
        const txt = await res.text().catch(() => '');
        if (!res.ok) {
            throw new Error(txt || 'Error de sincronización a PostgreSQL');
        }
        data = {};
    }

    if (!res.ok) {
        throw new Error(data?.error || 'Error de sincronización a PostgreSQL');
    }
    return data;
}


