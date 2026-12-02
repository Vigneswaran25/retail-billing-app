'use strict';

const { Pool } = require('pg');
const masterDb = require('./masterDb');
const { decrypt } = require('../utils/crypto');

const poolCache = new Map();

async function getTenantById(tenantId) {
  const res = await masterDb.query(
    `SELECT id, shop_code, shop_name, business_type, db_name, db_host, db_port, db_user, db_password_enc, status
     FROM tenants
     WHERE id = $1`,
    [tenantId]
  );
  return res.rows[0] || null;
}

async function getPool(tenantId) {
  const id = Number(tenantId);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Invalid tenant identifier');
    err.status = 401;
    throw err;
  }

  const tenant = await getTenantById(id);
  if (!tenant) {
    const err = new Error('Tenant not found');
    err.status = 401;
    throw err;
  }

  if (tenant.status !== 'active') {
    await evictPool(id);
    const err = new Error('This shop account is inactive. Please contact support.');
    err.status = 403;
    throw err;
  }

  const cached = poolCache.get(id);
  if (cached && cached.dbName === tenant.db_name && cached.dbHost === tenant.db_host && cached.dbPort === tenant.db_port) {
    return { pool: cached.pool, tenant };
  }

  if (cached) {
    await evictPool(id);
  }

  const password = tenant.db_password_enc ? decrypt(tenant.db_password_enc) : '';
  const pool = new Pool({
    host: tenant.db_host || 'localhost',
    port: parseInt(tenant.db_port || '5432', 10),
    database: tenant.db_name,
    user: tenant.db_user,
    password,
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 3000,
  });

  pool.on('error', (err) => {
    console.error(`PostgreSQL pool error for tenant ${tenant.shop_code} (${tenant.db_name}):`, err.message);
  });

  poolCache.set(id, {
    pool,
    dbName: tenant.db_name,
    dbHost: tenant.db_host,
    dbPort: tenant.db_port,
  });

  return { pool, tenant };
}

async function evictPool(tenantId) {
  const id = Number(tenantId);
  const cached = poolCache.get(id);
  if (cached) {
    poolCache.delete(id);
    try {
      await cached.pool.end();
    } catch {
      // Ignore pool close errors
    }
  }
}

async function closeAll() {
  const entries = Array.from(poolCache.values());
  poolCache.clear();
  await Promise.all(entries.map((entry) => entry.pool.end().catch(() => {})));
}

module.exports = {
  getPool,
  getTenantById,
  evictPool,
  closeAll,
};
