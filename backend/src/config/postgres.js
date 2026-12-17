import pg from 'pg';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import config from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const pool = new pg.Pool({
    host: config.pg.host,
    port: config.pg.port,
    user: config.pg.user,
    password: config.pg.password,
    database: config.pg.database,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
});

let isPgConnected = false;

// Convenience query helper
const query = async (text, params) => {
    if (!isPgConnected) {
        console.warn('⚠️  PostgreSQL query skipped (database not connected):', typeof text === 'string' ? text.slice(0, 60) : 'query');
        return { rows: [], rowCount: 0 };
    }
    return pool.query(text, params);
};

// Run the full SQL schema on startup
const initPostgres = async () => {
    const schemaPath = join(__dirname, '..', 'sql', 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    try {
        await pool.query(schema);
        isPgConnected = true;
        console.log('✅ PostgreSQL connected & schema initialized');
    } catch (err) {
        isPgConnected = false;
        console.warn('⚠️  PostgreSQL connection failed:', err.message || 'connection refused');
        console.warn('ℹ️  Running in standalone mode: MongoDB active for Auth, Chat, Resources & AI.');
    }
};

// Quick connectivity check for /health
const pingPostgres = async () => {
    if (!isPgConnected) return null;
    try {
        const result = await pool.query('SELECT NOW()');
        return result.rows[0];
    } catch {
        return null;
    }
};

export { pool, query, initPostgres, pingPostgres };
