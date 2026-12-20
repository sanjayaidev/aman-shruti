// GET  /api/config  -> public: the live invitation config (404 until the first save)
// PUT  /api/config  -> admin only (Authorization: Bearer <AS_ADMIN_PASSWORD>): saves the config
const { prisma, ensureTable, checkAuth, slow } = require('./_db');

const MAX_BYTES = 1000000;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      await ensureTable();
      const row = await prisma.asConfig.findUnique({ where: { id: 1 } });
      if (!row) return res.status(404).json({ error: 'No saved config yet.' });
      return res.status(200).json(row.data);
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const denied = checkAuth(req);
      if (denied) {
        if (denied.status === 401) await slow(500); // blunt brute-force attempts
        return res.status(denied.status).json({ error: denied.error });
      }

      let body = req.body;
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body);
        } catch (e) {
          return res.status(400).json({ error: 'Body is not valid JSON.' });
        }
      }
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.hero !== 'object') {
        return res.status(400).json({ error: 'That does not look like an invitation config.' });
      }
      if (JSON.stringify(body).length > MAX_BYTES) {
        return res.status(413).json({ error: 'Config is too large.' });
      }

      await ensureTable();
      const row = await prisma.asConfig.upsert({
        where: { id: 1 },
        update: { data: body },
        create: { id: 1, data: body },
      });
      return res.status(200).json({ ok: true, updatedAt: row.updatedAt });
    }

    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) {
    console.error('api/config error:', e && e.message);
    return res.status(500).json({ error: 'Server error. Check the database connection settings.' });
  }
};
