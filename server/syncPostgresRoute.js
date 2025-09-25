import express from 'express';
import pg from 'pg';

const router = express.Router();

router.post('/api/sync/postgres', async (req, res) => {
    try {
        const { pg: pgConn, options } = req.body || {};
        const {
            host, port = 5432, database, user, password, ssl = false,
        } = pgConn || {};

        if (!host || !database || !user) {
            return res.status(400).json({ error: 'Faltan host, database o user de PostgreSQL.' });
        }

        let sslOption = false;
        if (ssl === true) {
            sslOption = { rejectUnauthorized: false };
        }

        const client = new pg.Client({
            host,
            port,
            database,
            user,
            password,
            ssl: sslOption,
            application_name: 'firebird-sync',
        });

        const start = Date.now();
        await client.connect();

        // Verificar que la BD este vacia
        const q = `
      SELECT COUNT(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
    `;
        const r = await client.query(q);
        const existing = r.rows?.[0]?.count ?? 0;
        if (existing > 0 && !(options?.dropIfExists)) {
            await client.end().catch(() => {});
            return res.status(409).json({
                error: 'La base de datos de destino no está vacía. Debe ser nueva o habilitar dropIfExists.',
            });
        }

        // TODO: Migración real (crear tablas, constraints, copiar datos).
        const elapsedMs = Date.now() - start;
        await client.end().catch(() => {});
        return res.json({
            success: true,
            details: { tables: 0, rows: 0, elapsedMs },
            message: 'Conexión a PostgreSQL verificada. Listo para migrar.',
        });
    } catch (err) {
        const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
        return res.status(500).json({ error: msg });
    }
});

export default router;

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

