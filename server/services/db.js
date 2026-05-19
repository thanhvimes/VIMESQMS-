const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'clinic_queue',
    password: process.env.DB_PASSWORD || 'password',
    port: process.env.DB_PORT || 5432,
    connectionTimeoutMillis: 5000,
});

const safeQuery = async (queryText, params = [], mockReturn = []) => {
    try {
        const result = await pool.query(queryText, params);
        return result.rows;
    } catch (err) {
        console.warn(`[DB Error] ${err.message}. Using Mock Data.`);
        return mockReturn;
    }
};

module.exports = {
    pool,
    safeQuery
};
