// Serves the invitation (invite.html) with link-preview tags (WhatsApp / social sharing) filled in
// from the saved settings. Crawlers do not run JavaScript, so this has to happen on the server.
// If the database is unreachable the page is still served, with the defaults written in invite.html.
const fs = require('fs');
const path = require('path');

const DEFAULT_IMAGE = 'assets/share.jpg';

let tpl = null;
function template() {
  if (tpl) return tpl;
  const candidates = [path.join(process.cwd(), 'invite.html'), path.join(__dirname, '..', 'invite.html')];
  for (const p of candidates) {
    try {
      tpl = fs.readFileSync(p, 'utf8');
      return tpl;
    } catch (e) {
      /* try next */
    }
  }
  throw new Error('invite.html not found');
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function setMeta(html, attr, name, value) {
  const re = new RegExp('<meta\\s+' + attr + '="' + name + '"\\s+content="[^"]*">');
  return html.replace(re, () => '<meta ' + attr + '="' + name + '" content="' + esc(value) + '">');
}

function dropMeta(html, attr, name) {
  const re = new RegExp('<meta\\s+' + attr + '="' + name + '"\\s+content="[^"]*">\\n?');
  return html.replace(re, () => '');
}

function absolute(u, origin, proto) {
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith('//')) return proto + ':' + u;
  return origin + '/' + u.replace(/^\/+/, '');
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

module.exports = async (req, res) => {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const origin = host ? proto + '://' + host : '';

  let html;
  try {
    html = template();
  } catch (e) {
    console.error('api/page error:', e.message);
    return res.status(500).send('Invitation page is missing.');
  }

  let cfg = null;
  try {
    // loaded here, not at the top, so a database/Prisma problem can never stop the page being served
    const { prisma, ensureTable } = require('./_db');
    await ensureTable();
    const row = await prisma.asConfig.findUnique({ where: { id: 1 } });
    cfg = row && row.data;
  } catch (e) {
    console.error('api/page: using defaults, database unavailable:', e && e.message);
  }

  if (cfg && typeof cfg === 'object') {
    const share = cfg.share || {};
    const title = clean(share.title) || clean(cfg.meta && cfg.meta.title);
    const desc = clean(share.description);
    const image = clean(share.image) || DEFAULT_IMAGE;

    if (title) {
      html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(title) + '</title>');
      html = setMeta(html, 'property', 'og:title', title);
      html = setMeta(html, 'name', 'twitter:title', title);
    }
    if (desc) {
      html = setMeta(html, 'name', 'description', desc);
      html = setMeta(html, 'property', 'og:description', desc);
      html = setMeta(html, 'name', 'twitter:description', desc);
    }
    const img = absolute(image, origin, proto);
    html = setMeta(html, 'property', 'og:image', img);
    html = setMeta(html, 'name', 'twitter:image', img);
    if (image !== DEFAULT_IMAGE) {
      // the default thumbnail is 1200x630; a custom image can be any size, so do not claim one
      html = dropMeta(html, 'property', 'og:image:width');
      html = dropMeta(html, 'property', 'og:image:height');
    }
  } else if (origin) {
    // no saved settings yet: at least make the default image URL absolute so crawlers can fetch it
    const img = absolute(DEFAULT_IMAGE, origin, proto);
    html = setMeta(html, 'property', 'og:image', img);
    html = setMeta(html, 'name', 'twitter:image', img);
  }
  if (origin) html = setMeta(html, 'property', 'og:url', origin + '/');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300');
  return res.status(200).send(html);
};
