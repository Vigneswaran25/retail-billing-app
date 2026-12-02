'use strict';

/**
 * Multi-Tenant Auto Setup & Shop Provisioning
 * 1. Ensures the central master database (retailpro_master) and its tenant tables exist.
 * 2. Preserves & provisions the existing Ayyanaar Metal Shop database as the default tenant.
 * 3. Exposes provisionShopDatabase() for onboarding new shops with their own isolated PostgreSQL DB.
 */

const path = require('path');
const fs = require('fs');
const rootEnv = path.resolve(__dirname, '../../.env');
const localEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(rootEnv)) require('dotenv').config({ path: rootEnv });
else if (fs.existsSync(localEnv)) require('dotenv').config({ path: localEnv });
else require('dotenv').config();

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const masterDb = require('./masterDb');
const { encrypt } = require('../utils/crypto');

function assertSafeIdentifier(name) {
  if (!/^[a-z][a-z0-9_]{1,60}$/.test(name)) {
    throw new Error(`Invalid database identifier: "${name}"`);
  }
}

async function ensureDatabaseExists({ dbName, dbHost, dbPort, dbUser, dbPassword }) {
  assertSafeIdentifier(dbName);
  const sysPool = new Pool({
    host: dbHost,
    port: dbPort,
    database: 'postgres',
    user: dbUser,
    password: dbPassword,
  });
  try {
    const exists = await sysPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rows.length === 0) {
      await sysPool.query(`CREATE DATABASE "${dbName}"`);
      console.log(`  ✅ Database '${dbName}' created.`);
    } else {
      console.log(`  ✅ Database '${dbName}' already exists.`);
    }
  } finally {
    await sysPool.end();
  }
}

async function provisionShopDatabase({
  dbName,
  dbHost,
  dbPort,
  dbUser,
  dbPassword,
  shopName,
  adminUsername = 'admin',
  adminPasswordHash = null,
  isLegacyDefault = false,
}) {
  await ensureDatabaseExists({ dbName, dbHost, dbPort, dbUser, dbPassword });

  const pool = new Pool({
    host: dbHost,
    port: dbPort,
    database: dbName,
    user: dbUser,
    password: dbPassword,
  });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#6c5ce7', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, sku TEXT UNIQUE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      price NUMERIC(12,2) NOT NULL DEFAULT 0, cost_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0, stock NUMERIC(10,3) NOT NULL DEFAULT 0,
      min_stock NUMERIC(10,3) NOT NULL DEFAULT 5, unit TEXT NOT NULL DEFAULT 'piece',
      barcode TEXT, description TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT, phone TEXT,
      address TEXT, city TEXT, state TEXT, zip TEXT, gst TEXT,
      total_purchases INTEGER NOT NULL DEFAULT 0,
      total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS invoices (
      id SERIAL PRIMARY KEY, invoice_number TEXT UNIQUE NOT NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
      subtotal NUMERIC(12,2) NOT NULL DEFAULT 0, tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      discount NUMERIC(12,2) NOT NULL DEFAULT 0, discount_type TEXT NOT NULL DEFAULT '%',
      total NUMERIC(12,2) NOT NULL DEFAULT 0, payment_method TEXT NOT NULL DEFAULT 'Cash',
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid','pending','cancelled')),
      amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0, balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
      notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS invoice_items (
      id SERIAL PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, product_name TEXT NOT NULL,
      price NUMERIC(12,2) NOT NULL DEFAULT 0, qty NUMERIC(10,3) NOT NULL DEFAULT 1,
      tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0, total NUMERIC(12,2) NOT NULL DEFAULT 0
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS inventory_log (
      id SERIAL PRIMARY KEY, product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL, old_stock NUMERIC(10,3) NOT NULL DEFAULT 0,
      new_stock NUMERIC(10,3) NOT NULL DEFAULT 0, type TEXT NOT NULL DEFAULT 'set',
      qty NUMERIC(10,3) NOT NULL DEFAULT 0, reason TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    // Safe schema migrations for existing DBs
    await client.query('ALTER TABLE products ALTER COLUMN stock TYPE NUMERIC(10,3) USING stock::NUMERIC');
    await client.query('ALTER TABLE products ALTER COLUMN min_stock TYPE NUMERIC(10,3) USING min_stock::NUMERIC');
    await client.query('ALTER TABLE invoice_items ALTER COLUMN qty TYPE NUMERIC(10,3) USING qty::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN old_stock TYPE NUMERIC(10,3) USING old_stock::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN new_stock TYPE NUMERIC(10,3) USING new_stock::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN qty TYPE NUMERIC(10,3) USING qty::NUMERIC');

    await client.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS name_ta TEXT');
    await client.query('ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS name_ta TEXT');
    await client.query('ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS name TEXT');
    await client.query('ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS product_name TEXT');
    await client.query('UPDATE invoice_items SET name = product_name WHERE name IS NULL AND product_name IS NOT NULL');
    await client.query('UPDATE invoice_items SET product_name = name WHERE product_name IS NULL AND name IS NOT NULL');

    const resCol = await client.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name='invoices' AND column_name='amount_paid'
    `);
    if (resCol.rows.length === 0) {
      await client.query('ALTER TABLE invoices ADD COLUMN amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0');
      await client.query('ALTER TABLE invoices ADD COLUMN balance_due NUMERIC(12,2) NOT NULL DEFAULT 0');
      await client.query('UPDATE invoices SET amount_paid = total, balance_due = 0');
    }

    await client.query(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY, value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_created ON invoices(created_at);
      CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
      CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    `);

    const defaultSettings = isLegacyDefault
      ? [
          ['storeName', '"AYYANAR METALS AND FURNITURES"'],
          ['storeAddress', '"No 203, East Veli Street, Madurai-625 001"'],
          ['storePhone', '"9843922866"'],
          ['storeEmail', '""'],
          ['storeGST', '"33AXRPS4855R2Z9"'],
          ['currency', '"₹"'],
          ['currencyCode', '"INR"'],
          ['taxRates', JSON.stringify([{ name: 'GST 5%', rate: 5 }, { name: 'GST 12%', rate: 12 }, { name: 'GST 18%', rate: 18 }])],
          ['paymentMethods', JSON.stringify(['Cash', 'Card', 'UPI', 'Net Banking'])],
          ['billQuote', '"Thank you for shopping with us!"'],
          ['billQuoteTa', '"எங்களுடன் கொள்முதல் செய்ததற்கு நன்றி!"'],
        ]
      : [
          ['storeName', JSON.stringify(shopName || 'My Retail Shop')],
          ['storeAddress', '""'],
          ['storePhone', '""'],
          ['storeEmail', '""'],
          ['storeGST', '""'],
          ['currency', '"₹"'],
          ['currencyCode', '"INR"'],
          ['taxRates', JSON.stringify([{ name: 'GST 5%', rate: 5 }, { name: 'GST 12%', rate: 12 }, { name: 'GST 18%', rate: 18 }])],
          ['paymentMethods', JSON.stringify(['Cash', 'Card', 'UPI', 'Net Banking'])],
          ['billQuote', '"Thank you for shopping with us!"'],
          ['billQuoteTa', '"எங்களுடன் கொள்முதல் செய்ததற்கு நன்றி!"'],
        ];

    for (const [key, value] of defaultSettings) {
      await client.query(
        'INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING',
        [key, value]
      );
    }

    const passwordHash = adminPasswordHash || (await bcrypt.hash('admin123', 10));
    await client.query(
      `INSERT INTO users (username, password, role) VALUES ($1, $2, 'admin') ON CONFLICT (username) DO NOTHING`,
      [adminUsername, passwordHash]
    );

    const existingUsers = await client.query('SELECT username, password, role FROM users');

    await client.query('COMMIT');
    return existingUsers.rows;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

async function setupMasterDatabase() {
  const cfg = masterDb.masterConfig;
  await ensureDatabaseExists({
    dbName: cfg.database,
    dbHost: cfg.host,
    dbPort: cfg.port,
    dbUser: cfg.user,
    dbPassword: cfg.password,
  });

  await masterDb.query(`
    CREATE TABLE IF NOT EXISTS tenants (
      id SERIAL PRIMARY KEY,
      shop_code TEXT UNIQUE NOT NULL,
      shop_name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'retail',
      db_name TEXT UNIQUE NOT NULL,
      db_host TEXT NOT NULL DEFAULT 'localhost',
      db_port INTEGER NOT NULL DEFAULT 5432,
      db_user TEXT NOT NULL,
      db_password_enc TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await masterDb.query(`
    CREATE TABLE IF NOT EXISTS tenant_users (
      id SERIAL PRIMARY KEY,
      tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, username)
    )
  `);

  await masterDb.query(`
    CREATE TABLE IF NOT EXISTS platform_admins (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'superadmin',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await masterDb.query(`
    CREATE INDEX IF NOT EXISTS idx_tenants_shop_code ON tenants(shop_code);
    CREATE INDEX IF NOT EXISTS idx_tenant_users_lookup ON tenant_users(tenant_id, username);
  `);

  const ownerHash = await bcrypt.hash('vd12345', 10);
  await masterDb.query(
    `INSERT INTO platform_admins (username, password_hash, role)
     VALUES ('Vickydhivya', $1, 'superadmin')
     ON CONFLICT (username) DO NOTHING`,
    [ownerHash]
  );
}

async function registerLegacyShopIfMissing(legacyUsers) {
  const dbName = process.env.DB_NAME || 'retailpro';
  const dbHost = process.env.DB_HOST || 'localhost';
  const dbPort = parseInt(process.env.DB_PORT || '5432', 10);
  const dbUser = process.env.DB_USER || 'postgres';
  const dbPassword = process.env.DB_PASSWORD || 'admin123';

  const existing = await masterDb.query(
    'SELECT id FROM tenants WHERE shop_code = $1 OR db_name = $2',
    ['ayyanar-metal', dbName]
  );

  let tenantId;
  if (existing.rows.length === 0) {
    const inserted = await masterDb.query(
      `INSERT INTO tenants (shop_code, shop_name, business_type, db_name, db_host, db_port, db_user, db_password_enc, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
       RETURNING id`,
      [
        'ayyanar-metal',
        'AYYANAR METALS AND FURNITURES',
        'metal',
        dbName,
        dbHost,
        dbPort,
        dbUser,
        encrypt(dbPassword),
      ]
    );
    tenantId = inserted.rows[0].id;
    console.log("  ✅ Registered existing Ayyanaar Metal Shop ('ayyanar-metal') in central tenant registry.");
  } else {
    tenantId = existing.rows[0].id;
  }

  for (const u of legacyUsers) {
    await masterDb.query(
      `INSERT INTO tenant_users (tenant_id, username, password_hash, role, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (tenant_id, username) DO NOTHING`,
      [tenantId, u.username, u.password, u.role || 'admin']
    );
  }
}

async function autoSetup() {
  await setupMasterDatabase();

  const dbName = process.env.DB_NAME || 'retailpro';
  const dbUser = process.env.DB_USER || 'postgres';
  const dbPassword = process.env.DB_PASSWORD || 'admin123';
  const dbHost = process.env.DB_HOST || 'localhost';
  const dbPort = parseInt(process.env.DB_PORT || '5432', 10);

  const legacyUsers = await provisionShopDatabase({
    dbName,
    dbHost,
    dbPort,
    dbUser,
    dbPassword,
    shopName: 'AYYANAR METALS AND FURNITURES',
    isLegacyDefault: true,
  });

  await registerLegacyShopIfMissing(legacyUsers);
  console.log('  ✅ Multi-tenant database setup complete.\n');
}

module.exports = autoSetup;
module.exports.provisionShopDatabase = provisionShopDatabase;
module.exports.assertSafeIdentifier = assertSafeIdentifier;
