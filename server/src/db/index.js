'use strict';

const { AsyncLocalStorage } = require('async_hooks');

const tenantStorage = new AsyncLocalStorage();

function runWithPool(pool, fn) {
  return tenantStorage.run(pool, fn);
}

function getCurrentPool() {
  const pool = tenantStorage.getStore();
  if (!pool) {
    throw new Error('Tenant database context is missing for this operation');
  }
  return pool;
}

const query = (text, params) => getCurrentPool().query(text, params);
const getClient = () => getCurrentPool().connect();

module.exports = {
  query,
  getClient,
  runWithPool,
  getCurrentPool,
};
