const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { openDb } = require('./db');

const ROOT = __dirname;
// VPS: settings come from .env (never committed)
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env file, fine */ }

const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
if (IS_PROD && !process.env.ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD is not set. Add it to .env before starting in production.');
  process.exit(1);
}
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'mssilks@123';

// DATA_DIR keeps database + photos OUTSIDE the git folder so deploys/updates never touch them.
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const store = openDb(DATA_DIR, path.join(DATA_DIR, 'sarees.json'));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

// Trust the file's real bytes, not the name or the browser-declared type
function imageType(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  if (b.length > 12 && /^GIF8[79]a/.test(b.toString('ascii', 0, 6))) return '.gif';
  return null;
}
function saveImages(files = []) {
  return files.map((f) => {
    const ext = imageType(f.buffer);
    if (!ext) throw Object.assign(new Error('Only real JPG, PNG, WEBP or GIF images are allowed'), { status: 400 });
    const name = Date.now() + '-' + crypto.randomBytes(4).toString('hex') + ext;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), f.buffer);
    return '/uploads/' + name;
  });
}

// Signed admin token that expires after 12 hours (stateless, so it works across both processes)
const SECRET = crypto.createHmac('sha256', ADMIN_PASSWORD).update('ms-silks-admin-v2').digest();
const sign = (exp) => crypto.createHmac('sha256', SECRET).update(String(exp)).digest('hex');
const makeToken = () => { const exp = Date.now() + 12 * 3600 * 1000; return exp + '.' + sign(exp); };
function validToken(t) {
  const [exp, sig] = String(t).split('.');
  return !!sig && Number(exp) > Date.now() && same(sig, sign(exp));
}
function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!validToken(token)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// Photos are never erased straight away: they move to <DATA_DIR>/trash (cleared after 30 days)
const TRASH_DIR = path.join(DATA_DIR, 'trash');
fs.mkdirSync(TRASH_DIR, { recursive: true });
function removeFiles(images = []) {
  images.forEach((img) => {
    const name = path.basename(img);
    fs.rename(path.join(UPLOAD_DIR, name), path.join(TRASH_DIR, name), () => {});
  });
}
setInterval(() => {
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  fs.readdir(TRASH_DIR, (e, names) => (names || []).forEach((n) => {
    const f = path.join(TRASH_DIR, n);
    fs.stat(f, (err, st) => { if (!err && st.mtimeMs < cutoff) fs.rm(f, { force: true }, () => {}); });
  }));
}, 24 * 3600 * 1000).unref();

// Wrap async handlers so failures come back as JSON instead of an HTML error page
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.get('/health', (req, res) => res.json({ ok: true }));
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

// Max 8 wrong passwords per 15 minutes per visitor
const attempts = new Map();
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
app.post('/api/admin/login', (req, res) => {
  const now = Date.now(), rec = (attempts.get(req.ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (rec.length >= 8) return res.status(429).json({ error: 'Too many attempts, try again in 15 minutes' });
  if (!same(String(req.body.password || ''), ADMIN_PASSWORD)) {
    attempts.set(req.ip, [...rec, now]);
    return res.status(401).json({ error: 'Wrong password' });
  }
  attempts.delete(req.ip);
  res.json({ token: makeToken() });
});

const publicView = ({ cost, low_stock, ...s }) => s; // never expose purchase cost to shoppers

app.get('/api/sarees', wrap(async (req, res) => {
  let list = store.list();
  const { colour, fabric, collection, sort, q } = req.query;
  if (colour) {
    const set = colour.split(',');
    list = list.filter((s) => set.includes(s.colour));
  }
  if (fabric) list = list.filter((s) => s.fabric === fabric);
  if (collection) list = list.filter((s) => s.collection === collection);
  if (q) list = list.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()) || s.sku.toLowerCase() === q.toLowerCase());
  const sorters = {
    'az': (a, b) => a.name.localeCompare(b.name),
    'za': (a, b) => b.name.localeCompare(a.name),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    'old': (a, b) => a.createdAt - b.createdAt,
    'new': (a, b) => b.createdAt - a.createdAt,
  };
  list.sort(sorters[sort] || sorters.new);
  res.json(list.map(publicView));
}));

app.get('/api/sarees/:id', wrap(async (req, res) => {
  const saree = store.get(req.params.id);
  saree ? res.json(publicView(saree)) : res.status(404).json({ error: 'Not found' });
}));

const int = (v, min = 0) => Math.max(min, Math.trunc(Number(v)) || 0);
function fieldsFrom(body) {
  return {
    sku: String(body.sku || '').trim().toUpperCase(),
    name: String(body.name || '').trim(),
    price: int(body.price),
    mrp: int(body.mrp),
    cost: int(body.cost),
    colour: String(body.colour || '').trim(),
    fabric: String(body.fabric || '').trim(),
    collection: String(body.collection || '').trim(),
    description: String(body.description || '').trim(),
    stock: body.stock === undefined || body.stock === '' ? 1 : int(body.stock),
    low_stock: body.low_stock === undefined || body.low_stock === '' ? 1 : int(body.low_stock),
    sold: body.sold === 'true' || body.sold === 'on',
  };
}

// Photos already uploaded one by one via /api/images; only accept our own storage URLs
function uploadedUrls(body) {
  return [].concat(body.imageUrls || []).filter((u) => /^\/uploads\/[\w.-]+$/.test(u)).slice(0, 8);
}
const imagesFrom = (req) => [...uploadedUrls(req.body), ...saveImages(req.files)].slice(0, 8);

app.post('/api/images', requireAdmin, upload.single('image'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose a JPG, PNG or WEBP image' });
  const [url] = saveImages([req.file]);
  res.status(201).json({ url });
}));

const dupSku = (err) => /UNIQUE.*sku/i.test(String(err.message));

app.post('/api/sarees', requireAdmin, upload.array('images', 8), wrap(async (req, res) => {
  const fields = fieldsFrom(req.body);
  const images = imagesFrom(req);
  if (!fields.name || !images.length) return res.status(400).json({ error: 'Name and at least one image are required' });
  try { res.status(201).json(store.create(fields, images)); }
  catch (e) { if (dupSku(e)) return res.status(409).json({ error: 'That SKU is already used' }); throw e; }
}));

app.put('/api/sarees/:id', requireAdmin, upload.array('images', 8), wrap(async (req, res) => {
  const cur = store.get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const images = imagesFrom(req);
  let saree;
  try { saree = store.update(req.params.id, fieldsFrom(req.body), images.length ? images : null); }
  catch (e) { if (dupSku(e)) return res.status(409).json({ error: 'That SKU is already used' }); throw e; }
  if (images.length) removeFiles(cur.images.filter((img) => !images.includes(img)));
  res.json(saree);
}));

app.delete('/api/sarees/:id', requireAdmin, wrap(async (req, res) => {
  const removed = store.remove(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Not found' });
  removeFiles(removed.images);
  res.json({ ok: true });
}));

// ---- Admin / inventory ----
app.get('/api/admin/sarees', requireAdmin, (req, res) => res.json(store.list(true).sort((a, b) => b.createdAt - a.createdAt)));
app.get('/api/admin/summary', requireAdmin, (req, res) => res.json(store.summary()));
app.get('/api/admin/stock-log', requireAdmin, (req, res) => res.json(store.log(int(req.query.limit, 1) || 100)));

app.post('/api/sarees/:id/stock', requireAdmin, wrap(async (req, res) => {
  const { delta, set, reason } = req.body || {};
  if (set === undefined && !Number.isFinite(Number(delta))) return res.status(400).json({ error: 'Give delta or set' });
  const saree = store.adjust(req.params.id, {
    delta: Math.trunc(Number(delta)) || 0,
    set: set === undefined ? undefined : int(set),
    reason: String(reason || '').slice(0, 120),
  });
  saree ? res.json(saree) : res.status(404).json({ error: 'Not found' });
}));

app.post('/api/sarees/:id/sold', requireAdmin, wrap(async (req, res) => {
  const saree = store.setSold(req.params.id, !!req.body.sold);
  saree ? res.json(saree) : res.status(404).json({ error: 'Not found' });
}));

const csvCell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
app.get('/api/admin/export.csv', requireAdmin, (req, res) => {
  const rows = store.list(true).sort((a, b) => a.sku.localeCompare(b.sku));
  const head = ['SKU', 'Name', 'Collection', 'Fabric', 'Colour', 'Price', 'MRP', 'Cost', 'Stock', 'Status'];
  const body = rows.map((s) => [s.sku, s.name, s.collection, s.fabric, s.colour, s.price, s.mrp, s.cost, s.stock, s.sold ? 'Sold out' : 'Available']);
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="ms-silks-inventory.csv"')
    .send([head, ...body].map((r) => r.map(csvCell).join(',')).join('\n'));
});

app.use('/api', (err, req, res, next) => {
  console.error(err);
  const tooBig = err.code === 'LIMIT_FILE_SIZE' || err.type === 'entity.too.large';
  if (err.status === 400) return res.status(400).json({ error: err.message });
  res.status(tooBig ? 413 : 500).json({ error: tooBig ? 'Image too large, please use a smaller photo' : 'Something went wrong, please try again' });
});

if (require.main === module) {
  app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
    console.log(`MS Silks running:  http://localhost:${PORT}`);
    console.log(`Admin panel:       http://localhost:${PORT}/admin`);
    console.log(`Database:          ${path.join(DATA_DIR, 'ms-silks.db')}`);
  });
}

module.exports = app;
