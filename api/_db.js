// Shared helpers for the API routes. Files starting with "_" are not exposed as routes by Vercel.
const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');

const url = process.env.WEDDING_POSTGRES_URL || process.env.WEDDING_DATABASE_URL_POOLED;

// Reuse one client across warm invocations.
const prisma =
  global.__asPrisma ||
  new PrismaClient(url ? { datasources: { db: { url } } } : undefined);
global.__asPrisma = prisma;

let tableReady = null;
function ensureTable() {
  if (!tableReady) {
    tableReady = prisma
      .$executeRawUnsafe(
        'CREATE TABLE IF NOT EXISTS as_config (' +
          'id integer PRIMARY KEY, ' +
          'data jsonb NOT NULL, ' +
          'updated_at timestamptz NOT NULL DEFAULT now())'
      )
      .catch((e) => {
        tableReady = null; // retry on next request
        throw e;
      });
  }
  return tableReady;
}

function sha(s) {
  return crypto.createHash('sha256').update(String(s)).digest();
}

// Returns null when authorised, otherwise { status, error }.
function checkAuth(req) {
  const expected = process.env.AS_ADMIN_PASSWORD;
  if (!expected) {
    return { status: 503, error: 'AS_ADMIN_PASSWORD is not set on the server.' };
  }
  const h = String(req.headers['authorization'] || '');
  const given = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (given && crypto.timingSafeEqual(sha(given), sha(expected))) return null;
  return { status: 401, error: 'Wrong password.' };
}

const slow = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { prisma, ensureTable, checkAuth, slow };
