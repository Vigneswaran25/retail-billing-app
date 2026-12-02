'use strict';

const path = require('path');
const fs = require('fs');
const rootEnv = path.resolve(__dirname, '../../.env');
const localEnv = path.resolve(__dirname, '../.env');
if (fs.existsSync(rootEnv)) require('dotenv').config({ path: rootEnv });
else if (fs.existsSync(localEnv)) require('dotenv').config({ path: localEnv });
else require('dotenv').config();

const { Pool } = require('pg');

const masterConfig = {
  host: process.env.MASTER_DB_HOST || process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.MASTER_DB_PORT || process.env.DB_PORT || '5432', 10),
  database: process.env.MASTER_DB_NAME || 'retailpro_master',
  user: process.env.MASTER_DB_USER || process.env.DB_USER || 'postgres',
  password: process.env.MASTER_DB_PASSWORD || process.env.DB_PASSWORD || 'admin123',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 3000,
};

const masterPool = new Pool(masterConfig);

masterPool.on('error', (err) => {
  console.error('Unexpected Master PostgreSQL pool error:', err.message);
});

const query = (text, params) => masterPool.query(text, params);
const getClient = () => masterPool.connect();

module.exports = {
  query,
  getClient,
  pool: masterPool,
  masterConfig,
};
