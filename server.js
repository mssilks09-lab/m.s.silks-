const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const blob = require('@vercel/blob');

const ROOT = __dirname;
// VPS: settings come from .env (never committed). Vercel/local: real env vars.
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* no .env file, fine */ }

const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
if (IS_PROD && !process.env.ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD is not set. Add it to .env before starting in production.');
  process.exit(1);
}
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'mssilks@123';

// DATA_DIR keeps sarees + photos OUTSIDE the git folder so deploys/updates never touch them.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : null;
const DATA_FILE = DATA_DIR ? path.join(DATA_DIR, 'sarees.json') : path.join(ROOT, 'data', 'sarees.json');
const UPLOAD_DIR = DATA_DIR ? path.join(DATA_DIR, 'uploads') : path.join(ROOT, 'uploads');

// On Vercel the filesystem is read-only, so data + photos live in Vercel Blob when a token is set.
// Without a token (plain local run) everything stays in data/ and uploads/.
const USE_BLOB = !!process.env.BLOB_READ_WRITE_TOKEN;
if (!USE_BLOB) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');
}

// Each save writes a new versioned file (data/sarees-<time>.json); the newest one wins.
// Overwriting a single blob gives stale reads from the CDN, unique names never do.
const BLOB_PREFIX = 'data/sarees-';
const latestFirst = (blobs) => blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));

async function readSarees() {
  if (!USE_BLOB) return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const [latest] = latestFirst((await blob.list({ prefix: BLOB_PREFIX })).blobs);
  if (!latest) return [];
  const res = await blob.get(latest.url, { access: 'public' });
  return res ? JSON.parse(await new Response(res.stream).text()) : [];
}
async function writeSarees(list) {
  const json = JSON.stringify(list, null, 2);
  if (!USE_BLOB) {
    // write to a temp file then rename, so a crash can never leave a half-written sarees.json
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, json);
    return fs.renameSync(tmp, DATA_FILE);
  }
  await blob.put(BLOB_PREFIX + String(Date.now()).padStart(15, '0') + '.json', json, {
    access: 'public', addRandomSuffix: false, contentType: 'application/json',
  });
  // Keep the last few versions as a safety net, drop the rest
  const old = latestFirst((await blob.list({ prefix: BLOB_PREFIX })).blobs).slice(10);
  if (old.length) await blob.del(old.map((b) => b.url)).catch(() => {});
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

async function saveImages(files = []) {
  return Promise.all(files.map(async (f) => {
    const name = Date.now() + '-' + crypto.randomBytes(4).toString('hex') + (path.extname(f.originalname).toLowerCase() || '.jpg');
    if (USE_BLOB) {
      const { url } = await blob.put('sarees/' + name, f.buffer, { access: 'public', addRandomSuffix: false, contentType: f.mimetype });
      return url;
    }
    fs.writeFileSync(path.join(UPLOAD_DIR, name), f.buffer);
    return '/uploads/' + name;
  }));
}

// Stateless admin token (derived from the password) so it works across serverless instances
const ADMIN_TOKEN = crypto.createHmac('sha256', ADMIN_PASSWORD).update('ms-silks-admin').digest('hex');
function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (token !== ADMIN_TOKEN) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// Best effort: a missing photo must never block a delete/update
async function removeFiles(images = []) {
  const remote = images.filter((img) => /^https?:\/\//.test(img));
  if (remote.length && USE_BLOB) await blob.del(remote).catch(() => {});
  images.filter((img) => !remote.includes(img))
    .forEach((img) => fs.rm(path.join(UPLOAD_DIR, path.basename(img)), { force: true }, () => {}));
}

// Wrap async handlers so failures come back as JSON instead of an HTML error page
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.get('/health', (req, res) => res.json({ ok: true }));
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

app.post('/api/admin/login', (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: ADMIN_TOKEN });
});

app.get('/api/sarees', wrap(async (req, res) => {
  let list = await readSarees();
  const { colour, fabric, collection, sort, q } = req.query;
  if (colour) {
    const set = colour.split(',');
    list = list.filter((s) => set.includes(s.colour));
  }
  if (fabric) list = list.filter((s) => s.fabric === fabric);
  if (collection) list = list.filter((s) => s.collection === collection);
  if (q) list = list.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));
  const sorters = {
    'az': (a, b) => a.name.localeCompare(b.name),
    'za': (a, b) => b.name.localeCompare(a.name),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    'old': (a, b) => a.createdAt - b.createdAt,
    'new': (a, b) => b.createdAt - a.createdAt,
  };
  list.sort(sorters[sort] || sorters.new);
  res.json(list);
}));

app.get('/api/sarees/:id', wrap(async (req, res) => {
  const saree = (await readSarees()).find((s) => s.id === req.params.id);
  saree ? res.json(saree) : res.status(404).json({ error: 'Not found' });
}));

function fieldsFrom(body) {
  return {
    name: String(body.name || '').trim(),
    price: Number(body.price) || 0,
    mrp: Number(body.mrp) || 0,
    colour: String(body.colour || '').trim(),
    fabric: String(body.fabric || '').trim(),
    collection: String(body.collection || '').trim(),
    description: String(body.description || '').trim(),
    sold: body.sold === 'true' || body.sold === 'on',
  };
}

// Photos already uploaded one by one via /api/images; only accept our own storage URLs
function uploadedUrls(body) {
  const ours = USE_BLOB ? /^https:\/\/[\w.-]+\.blob\.vercel-storage\.com\/sarees\/[\w.-]+$/ : /^\/uploads\/[\w.-]+$/;
  return [].concat(body.imageUrls || []).filter((u) => ours.test(u)).slice(0, 8);
}
async function imagesFrom(req) {
  return [...uploadedUrls(req.body), ...(await saveImages(req.files))].slice(0, 8);
}

// One photo per request keeps every request under Vercel's 4.5MB body limit
app.post('/api/images', requireAdmin, upload.single('image'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose a JPG, PNG or WEBP image' });
  const [url] = await saveImages([req.file]);
  res.status(201).json({ url });
}));

app.post('/api/sarees', requireAdmin, upload.array('images', 8), wrap(async (req, res) => {
  const fields = fieldsFrom(req.body);
  const images = await imagesFrom(req);
  if (!fields.name || !images.length) return res.status(400).json({ error: 'Name and at least one image are required' });
  const list = await readSarees();
  const saree = { id: crypto.randomBytes(6).toString('hex'), ...fields, images, createdAt: Date.now() };
  list.push(saree);
  await writeSarees(list);
  res.status(201).json(saree);
}));

app.put('/api/sarees/:id', requireAdmin, upload.array('images', 8), wrap(async (req, res) => {
  const images = await imagesFrom(req);
  const list = await readSarees(); // read after the slow image work so we never save a stale list
  const saree = list.find((s) => s.id === req.params.id);
  if (!saree) return res.status(404).json({ error: 'Not found' });
  Object.assign(saree, fieldsFrom(req.body));
  let old = [];
  if (images.length) {
    old = saree.images.filter((img) => !images.includes(img));
    saree.images = images;
  }
  await writeSarees(list);
  await removeFiles(old);
  res.json(saree);
}));

app.delete('/api/sarees/:id', requireAdmin, wrap(async (req, res) => {
  const list = await readSarees();
  const idx = list.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const [removed] = list.splice(idx, 1);
  await writeSarees(list);
  await removeFiles(removed.images);
  res.json({ ok: true });
}));

app.use('/api', (err, req, res, next) => {
  console.error(err);
  const tooBig = err.code === 'LIMIT_FILE_SIZE' || err.type === 'entity.too.large';
  res.status(tooBig ? 413 : 500).json({ error: tooBig ? 'Image too large, please use a smaller photo' : 'Server error: ' + err.message });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MS Silks running:  http://localhost:${PORT}`);
    console.log(`Admin panel:       http://localhost:${PORT}/admin`);
    console.log(`Storage:           ${USE_BLOB ? 'Vercel Blob' : DATA_FILE}`);
  });
}

module.exports = app;
