require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'retailpro',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'admin123',
});

async function runMigration() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Float stock support
    await client.query('ALTER TABLE products ALTER COLUMN stock TYPE NUMERIC(10,3) USING stock::NUMERIC');
    await client.query('ALTER TABLE products ALTER COLUMN min_stock TYPE NUMERIC(10,3) USING min_stock::NUMERIC');
    await client.query('ALTER TABLE invoice_items ALTER COLUMN qty TYPE NUMERIC(10,3) USING qty::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN old_stock TYPE NUMERIC(10,3) USING old_stock::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN new_stock TYPE NUMERIC(10,3) USING new_stock::NUMERIC');
    await client.query('ALTER TABLE inventory_log ALTER COLUMN qty TYPE NUMERIC(10,3) USING qty::NUMERIC');

    // Partial payments support
    // Check if column exists first to be safe
    const res = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='invoices' and column_name='amount_paid';
    `);
    
    if (res.rows.length === 0) {
      await client.query('ALTER TABLE invoices ADD COLUMN amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0');
      await client.query('ALTER TABLE invoices ADD COLUMN balance_due NUMERIC(12,2) NOT NULL DEFAULT 0');
      await client.query('UPDATE invoices SET amount_paid = total, balance_due = 0');
    }
    
    await client.query('COMMIT');
    console.log('✅ Live migration successful');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed', e);
  } finally {
    client.release();
    pool.end();
  }
}

runMigration();
