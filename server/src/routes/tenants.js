'use strict';

const router = require('express').Router();
const masterDb = require('../db/masterDb');
const tenantManager = require('../db/tenantManager');
const requireSuperAdmin = require('../middleware/superAdmin');

router.use(requireSuperAdmin);

// ── GET /api/tenants ─────────────────────────────────────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const result = await masterDb.query(
      `SELECT t.id, t.shop_code, t.shop_name, t.business_type, t.db_name, t.status, t.created_at,
              COALESCE(
                (SELECT username FROM tenant_users tu WHERE tu.tenant_id = t.id AND tu.role = 'admin' ORDER BY tu.id LIMIT 1),
                ''
              ) AS admin_username
       FROM tenants t
       ORDER BY t.created_at DESC, t.id DESC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

// ── PATCH /api/tenants/:id/status ────────────────────────────────────────────
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (status !== 'active' && status !== 'inactive') {
      return res.status(400).json({ error: 'Status must be "active" or "inactive".' });
    }

    const result = await masterDb.query(
      `UPDATE tenants SET status = $1 WHERE id = $2
       RETURNING id, shop_code, shop_name, business_type, db_name, status, created_at`,
      [status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Shop not found.' });
    }

    if (status === 'inactive') {
      await tenantManager.evictPool(req.params.id);
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
