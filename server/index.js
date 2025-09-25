
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Firebird from 'node-firebird';
import { Buffer } from 'node:buffer';
import syncPgRoute from './server/syncPostgresRoute.js';


dotenv.config({ path: new URL('./.env', import.meta.url).pathname });

const app = express();
app.use(cors());
app.use(express.json());
app.listen(8080, () => console.log('API escuchando en :8080'));

const baseOptions = {
    host: process.env.FB_HOST || '127.0.0.1',
    port: Number(process.env.FB_PORT || 3050),
    database: process.env.FB_DATABASE || '/var/lib/firebird/data/DatabaseManager.fdb',
    user: process.env.FB_USER || 'sysdba',
    password: process.env.FB_PASSWORD || 'masterkey',
    lowercase_keys: true,
    role: null,
    pageSize: 8192,
    blobAsText: true,
    encoding: 'UTF8',
}; //todo esto son databases configurations

// Lee overrides de cabeceras X-FB-*
function connOverrideFromReq(req) {
    const h = req.headers || {};
    const host = h['x-fb-host'];
    const port = h['x-fb-port'] ? Number(h['x-fb-port']) : undefined;
    const database = h['x-fb-database'];
    const user = h['x-fb-user'];
    const password = h['x-fb-password'];
    const override = {};
    if (host) override.host = host;
    if (port) override.port = port;
    if (database) override.database = database;
    if (user) override.user = user;
    if (password) override.password = password;
    return override;
}

function runQuery(sql, params = [], optionsOverride = {}) {
    const options = { ...baseOptions, ...optionsOverride }; //toma todas las propiedades de los array y los añade al objeto
    //base options contiene todas las condiguraciones de red host , port user password
    //optionsOverride sobreescribe las propiedades de base options para este query en especifico
    return new Promise((resolve, reject) => {
        Firebird.attach(options, (err, db) => {
            if (err) return reject(err);
            db.query(sql, params, (qErr, result) => {
                    db.detach(() => {

                    if (qErr) return reject(qErr);
                    resolve(result);
                });
            });
        });
    });
}

function blobText(value) {
    if (value == null) return '';
    if (Buffer.isBuffer(value)) return value.toString('utf8');
    if (typeof value === 'function') return ''; // por seguridad
    return String(value);
}

app.post('/api/connect/test', async (req, res) => {
    try {
        const { host, port, database, user, password } = req.body || {};
        await runQuery('select current_user as usr from rdb$database', [], {
            host, port, database, user, password,
        });
        res.json({ ok: true });
    } catch (e) {
        res.status(400).json({ ok: false, error: String(e.message || e) });
    }
});

app.get('/api/metadata/tables', async (req, res) => {
    const includeSystem = req.query.system === '1';
    const sql = `
        select
            trim(r.rdb$relation_name) as name,
            r.rdb$view_blr as view_blr,
            coalesce(r.rdb$system_flag,0) as system_flag
        from rdb$relations r
        where ${includeSystem ? '1=1' : 'coalesce(r.rdb$system_flag,0)=0'}
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        const onlyTables = rows.filter(r => r.view_blr === null).map(r => ({ name: r.name }));
        res.json(onlyTables);
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/views', async (req, res) => {
    const sql = `
        select trim(r.rdb$relation_name) as name
        from rdb$relations r
        where coalesce(r.rdb$system_flag,0)=0 and r.rdb$view_blr is not null
        order by name
   `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.name })));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/procedures', async (req, res) => {
    const sql = `
        select trim(p.rdb$procedure_name) as name
        from rdb$procedures p
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.name })));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/functions', async (req, res) => {
    const sql = `
        select trim(f.rdb$function_name) as name
        from rdb$functions f
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.name })));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/packages', async (req, res) => {
    const sql = `
        select trim(p.rdb$package_name) as name
        from rdb$packages p
        where coalesce(p.rdb$system_flag,0)=0
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.name })));
    } catch (_e) {
        res.status(200).json([]); // en FB antiguos no existe rdb$packages
    }
});

app.get('/api/metadata/triggers', async (req, res) => {
    const sql = `
        select trim(t.rdb$trigger_name) as name,
               trim(t.rdb$relation_name) as relation_name,
               t.rdb$trigger_type as trigger_type,
               t.rdb$trigger_inactive as inactive
        from rdb$triggers t
        where coalesce(t.rdb$system_flag,0)=0
        order by name
    `;
    try {
        res.json(await runQuery(sql, [], connOverrideFromReq(req)));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/sequences', async (req, res) => {
    const sql = `
        select trim(g.rdb$generator_name) as name
        from rdb$generators g
        where coalesce(g.rdb$system_flag,0)=0
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.name })));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/indexes', async (req, res) => {
    const sql = `
        select trim(i.rdb$index_name) as name,
               trim(i.rdb$relation_name) as relation_name,
               i.rdb$unique_flag as is_unique
        from rdb$indices i
        order by name
    `;
    try {
        const rows = await runQuery(sql, [], connOverrideFromReq(req));
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/metadata/columns/:table', async (req, res) => {
    const tbl = req.params.table;
    const sql = `
        select
            trim(rf.rdb$field_name) as column_name,
            cast(rf.rdb$field_position as integer) as ordinal_position
        from rdb$relation_fields rf
        where trim(rf.rdb$relation_name) = ?
        order by rf.rdb$field_position
    `;
    try {
        const rows = await runQuery(sql, [tbl], connOverrideFromReq(req));
        res.json(rows.map(r => ({ name: r.column_name, position: r.ordinal_position })));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/ddl/table/:name', async (req, res) => {
    const table = req.params.name;
    const columnsSql = `
        select trim(rf.rdb$field_name) as column_name,
               f.rdb$field_type as field_type,
               f.rdb$field_sub_type as sub_type,
               f.rdb$field_length as field_length,
               f.rdb$field_scale as field_scale,
               f.rdb$null_flag as null_flag
        from rdb$relation_fields rf
                 join rdb$fields f on f.rdb$field_name = rf.rdb$field_source
        where trim(rf.rdb$relation_name) = ?
        order by rf.rdb$field_position
    `;
    try {
        const cols = await runQuery(columnsSql, [table], connOverrideFromReq(req));
        const ddlLines = cols.map(c => {
            const notNull = c.null_flag === 1 ? ' NOT NULL' : '';
            let type = 'VARCHAR(50)';
            switch (c.field_type) {
                case 7: type = 'SMALLINT'; break;
                case 8: type = 'INTEGER'; break;
                case 16: type = c.field_scale < 0 ? `DECIMAL(18, ${-c.field_scale})` : 'BIGINT'; break;
                case 14: type = `CHAR(${c.field_length})`; break;
                case 37: type = `VARCHAR(${c.field_length})`; break;
                case 10: type = 'FLOAT'; break;
                case 27: type = 'DOUBLE PRECISION'; break;
                case 12: type = 'DATE'; break;
                case 13: type = 'TIME'; break;
                case 35: type = 'TIMESTAMP'; break;
                case 261: type = 'BLOB'; break;
                default: type = 'BLOB';
            }
            return `  "${c.column_name}" ${type}${notNull}`;
        });
        const ddl = `CREATE TABLE "${table}" (\n${ddlLines.join(',\n')}\n);`;
        res.type('text/plain').send(ddl);
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/source/view/:name', async (req, res) => {
    const name = req.params.name;
    const sql = `
        select r.rdb$view_source as src
        from rdb$relations r
        where trim(r.rdb$relation_name) = ?
    `;
    try {
        const rows = await runQuery(sql, [name], connOverrideFromReq(req));
        res.type('text/plain').send(blobText(rows?.[0]?.src));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/source/procedure/:name', async (req, res) => {
    const name = req.params.name;
    const sql = `
        select p.rdb$package_name as pkg, p.rdb$procedure_source as src
        from rdb$procedures p
        where trim(p.rdb$procedure_name) = ?
        order by case when trim(coalesce(p.rdb$package_name, '')) = '' then 0 else 1 end
            rows 1
    `;
    try {
        const rows = await runQuery(sql, [name], connOverrideFromReq(req));
        res.type('text/plain').send(blobText(rows?.[0]?.src));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/source/function/:name', async (req, res) => {
    const name = req.params.name;
    const sql = `
        select f.rdb$package_name as pkg, f.rdb$function_source as src
        from rdb$functions f
        where trim(f.rdb$function_name) = ?
        order by case when trim(coalesce(f.rdb$package_name, '')) = '' then 0 else 1 end
            rows 1
    `;
    try {
        const rows = await runQuery(sql, [name], connOverrideFromReq(req));
        res.type('text/plain').send(blobText(rows?.[0]?.src));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.get('/api/source/trigger/:name', async (req, res) => {
    const name = req.params.name;
    const sql = `
        select t.rdb$trigger_source as src
        from rdb$triggers t
        where trim(t.rdb$trigger_name) = ?
    `;
    try {
        const rows = await runQuery(sql, [name], connOverrideFromReq(req));
        res.type('text/plain').send(blobText(rows?.[0]?.src));
    } catch (e) {
        res.status(500).json({ error: String(e.message || e) });
    }
});

app.post('/api/sql', async (req, res) => {
    const { sql, params } = req.body || {};
    if (!sql) return res.status(400).json({ error: 'sql is required' });
    const started = Date.now();
    try {
        const result = await runQuery(sql, params || [], connOverrideFromReq(req));
        const rows = Array.isArray(result) ? result : [];
        const columns = rows.length ? Object.keys(rows[0]).map(name => ({ name })) : [];
        const matrix = rows.map(r =>
            columns.map(c => {
                const v = r[c.name];
                if (typeof v === 'function') return null;
                if (Buffer.isBuffer(v)) return v.toString('utf8');
                return v;
            })
        );
        res.json({
            columns,
            rows: matrix,
            rowCount: rows.length,
            elapsedMs: Date.now() - started,
        });
    } catch (e) {
        res.status(400).json({ error: String(e.message || e) });
    }
});

const port = Number(process.env.PORT || 8080);
app.listen(port, () => console.log(`API on http://localhost:${port}`));