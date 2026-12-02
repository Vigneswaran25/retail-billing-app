'use strict';

const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const masterDb = require('../db/masterDb');
const { provisionShopDatabase, assertSafeIdentifier } = require('../db/autoSetup');
const { encrypt } = require('../utils/crypto');
const requireSuperAdmin = require('../middleware/superAdmin');

const JWT_SECRET = process.env.JWT_SECRET || 'AyyanarMetal_SuperSecret_2024_ChangeMeNow!';

function normalizeShopCode(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ── POST /api/auth/login ─────────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const { shopCode, username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const cleanUser = String(username).trim();
    const cleanShopCode = normalizeShopCode(shopCode);

    // 1. Check Multi-Tenant Owner (Platform Super Admin) if no shopCode was entered
    if (!cleanShopCode) {
      const adminRes = await masterDb.query(
        'SELECT id, username, password_hash, role FROM platform_admins WHERE username = $1',
        [cleanUser]
      );
      if (adminRes.rows.length > 0) {
        const admin = adminRes.rows[0];
        const isOwnerMatch = await bcrypt.compare(password, admin.password_hash);
        if (!isOwnerMatch) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }
        const metalRes = await masterDb.query(
          `SELECT id, shop_code, shop_name, business_type
           FROM tenants
           WHERE shop_code = 'ayyanar-metal'
           ORDER BY id ASC
           LIMIT 1`
        );
        const defaultTenant = metalRes.rows[0] || null;

        const token = jwt.sign(
          {
            id: admin.id,
            tenantId: defaultTenant ? defaultTenant.id : null,
            shopCode: defaultTenant ? defaultTenant.shop_code : null,
            username: admin.username,
            role: admin.role,
            isPlatformAdmin: true,
          },
          JWT_SECRET,
          { expiresIn: '7d' }
        );
        return res.json({
          token,
          user: {
            id: admin.id,
            username: admin.username,
            role: admin.role,
            isPlatformAdmin: true,
          },
          tenant: defaultTenant
            ? {
                id: defaultTenant.id,
                shopCode: defaultTenant.shop_code,
                shopName: defaultTenant.shop_name,
                businessType: defaultTenant.business_type,
              }
            : null,
        });
      }
    }

    let rows;
    if (cleanShopCode) {
      const result = await masterDb.query(
        `SELECT tu.id AS user_id, tu.username, tu.password_hash, tu.role, tu.status AS user_status,
                t.id AS tenant_id, t.shop_code, t.shop_name, t.business_type, t.status AS tenant_status
         FROM tenant_users tu
         JOIN tenants t ON t.id = tu.tenant_id
         WHERE LOWER(t.shop_code) = LOWER($1) AND tu.username = $2`,
        [cleanShopCode, cleanUser]
      );
      rows = result.rows;
    } else {
      const result = await masterDb.query(
        `SELECT tu.id AS user_id, tu.username, tu.password_hash, tu.role, tu.status AS user_status,
                t.id AS tenant_id, t.shop_code, t.shop_name, t.business_type, t.status AS tenant_status
         FROM tenant_users tu
         JOIN tenants t ON t.id = tu.tenant_id
         WHERE tu.username = $1`,
        [cleanUser]
      );
      rows = result.rows;

      if (rows.length > 1) {
        return res.status(400).json({
          error: 'Multiple shops use this username. Please enter your Shop Code.',
        });
      }
    }

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const record = rows[0];
    if (record.tenant_status !== 'active') {
      return res.status(403).json({ error: 'This shop account is inactive.' });
    }
    if (record.user_status !== 'active') {
      return res.status(403).json({ error: 'This user account is inactive.' });
    }

    const isMatch = await bcrypt.compare(password, record.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      {
        id: record.user_id,
        tenantId: record.tenant_id,
        shopCode: record.shop_code,
        username: record.username,
        role: record.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: record.user_id,
        username: record.username,
        role: record.role,
      },
      tenant: {
        id: record.tenant_id,
        shopCode: record.shop_code,
        shopName: record.shop_name,
        businessType: record.business_type,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/auth/register-shop (Multi-Tenant Owner Only) ───────────────────
router.post('/register-shop', requireSuperAdmin, async (req, res, next) => {
  try {
    const { shopName, shopCode, businessType = 'retail', username, password } = req.body;

    if (!shopName || !shopCode || !username || !password) {
      return res.status(400).json({
        error: 'Shop name, shop code, admin username, and password are required.',
      });
    }

    const cleanShopName = String(shopName).trim();
    const cleanShopCode = normalizeShopCode(shopCode);
    const cleanUsername = String(username).trim();
    const cleanBizType = String(businessType || 'retail').trim().toLowerCase();

    if (cleanShopCode.length < 3) {
      return res.status(400).json({ error: 'Shop code must be at least 3 characters (letters, numbers, hyphens).' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await masterDb.query(
      'SELECT id FROM tenants WHERE LOWER(shop_code) = LOWER($1)',
      [cleanShopCode]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: `Shop code "${cleanShopCode}" is already taken.` });
    }

    const dbName = `shop_${cleanShopCode.replace(/-/g, '_')}`.slice(0, 55);
    assertSafeIdentifier(dbName);

    const dbHost = process.env.DB_HOST || 'localhost';
    const dbPort = parseInt(process.env.DB_PORT || '5432', 10);
    const dbUser = process.env.DB_USER || 'postgres';
    const dbPassword = process.env.DB_PASSWORD || 'admin123';
    const passwordHash = await bcrypt.hash(password, 10);

    await provisionShopDatabase({
      dbName,
      dbHost,
      dbPort,
      dbUser,
      dbPassword,
      shopName: cleanShopName,
      adminUsername: cleanUsername,
      adminPasswordHash: passwordHash,
      isLegacyDefault: false,
    });

    const client = await masterDb.getClient();
    let tenantRow;
    let userRow;
    try {
      await client.query('BEGIN');
      const tRes = await client.query(
        `INSERT INTO tenants (shop_code, shop_name, business_type, db_name, db_host, db_port, db_user, db_password_enc, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
         RETURNING id, shop_code, shop_name, business_type`,
        [cleanShopCode, cleanShopName, cleanBizType, dbName, dbHost, dbPort, dbUser, encrypt(dbPassword)]
      );
      tenantRow = tRes.rows[0];

      const uRes = await client.query(
        `INSERT INTO tenant_users (tenant_id, username, password_hash, role, status)
         VALUES ($1, $2, $3, 'admin', 'active')
         RETURNING id, username, role`,
        [tenantRow.id, cleanUsername, passwordHash]
      );
      userRow = uRes.rows[0];
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    res.status(201).json({
      message: `Shop "${tenantRow.shop_name}" registered and database "${dbName}" provisioned.`,
      user: {
        id: userRow.id,
        username: userRow.username,
        role: userRow.role,
      },
      tenant: {
        id: tenantRow.id,
        shopCode: tenantRow.shop_code,
        shopName: tenantRow.shop_name,
        businessType: tenantRow.business_type,
        dbName,
        status: 'active',
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
