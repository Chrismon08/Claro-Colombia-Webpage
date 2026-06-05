const sql = require('mssql');

const trusted = process.env.DB_TRUSTED_CONNECTION !== 'false';

const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_DATABASE || 'claro_colombia',
  ...(trusted ? {} : {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  }),
  options: {
    instanceName: process.env.DB_INSTANCE_NAME || 'SQLEXPRESS',
    trustedConnection: trusted,
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: process.env.DB_ENABLE_ARITH_ABORT !== 'false',
  },
};

let pool = null;

async function getPool() {
  if (pool) return pool;
  pool = await new sql.ConnectionPool(config).connect();
  console.log('Conectado a SQL Server');
  return pool;
}

module.exports = { sql, getPool };