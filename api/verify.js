// POST /api/verify -> checks the admin password (used by the admin page's Unlock button)
const { checkAuth, slow } = require('./_db');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const denied = checkAuth(req);
  if (denied) {
    if (denied.status === 401) await slow(500);
    return res.status(denied.status).json({ error: denied.error });
  }
  return res.status(200).json({ ok: true });
};
