'use strict';

const jwt = require('jsonwebtoken');
const db = require('../db');
const tenantManager = require('../db/tenantManager');

const JWT_SECRET = process.env.JWT_SECRET || 'AyyanarMetal_SuperSecret_2024_ChangeMeNow!';

async function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }

  if (!decoded || !decoded.tenantId) {
    return res.status(401).json({ error: 'Session is missing shop context. Please log in again.' });
  }

  try {
    const { pool, tenant } = await tenantManager.getPool(decoded.tenantId);
    req.user = decoded;
    req.tenant = {
      id: tenant.id,
      shopCode: tenant.shop_code,
      shopName: tenant.shop_name,
      businessType: tenant.business_type,
    };

    return db.runWithPool(pool, () => next());
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || 'Failed to connect to shop database.' });
  }
}

module.exports = authenticate;
