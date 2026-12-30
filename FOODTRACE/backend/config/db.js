const { Pool, types } = require('pg');
const config = require('./index');

types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v))); // numeric
types.setTypeParser(1082, (v) => v); // date -> 'YYYY-MM-DD'
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10))); // bigint

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

const query = (text, params) => pool.query(text, params);
const one = async (text, params, db = pool) => (await db.query(text, params)).rows[0] || null;
const many = async (text, params, db = pool) => (await db.query(text, params)).rows;

// Mọi thao tác ghi nghiệp vụ được tuần tự hóa để DB và Blockchain luôn khớp nhau.
let lock = Promise.resolve();
function withWriteLock(fn) {
  const next = lock.then(fn, fn);
  lock = next.catch(() => {});
  return next;
}

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

const write = (fn) => withWriteLock(() => transaction(fn));

module.exports = { pool, query, one, many, transaction, write, withWriteLock };
