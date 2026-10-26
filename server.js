const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'mssilks@123';

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data', 'sarees.json');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');

const readSarees = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const writeSarees = (list) => fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) =>
      cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 8 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

// Stateless admin token (derived from the password) so it works across serverless instances
const ADMIN_TOKEN = crypto.createHmac('sha256', ADMIN_PASSWORD).update('ms-silks-admin').digest('hex');
function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (token !== ADMIN_TOKEN) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

const removeFiles = (images = []) =>
  images.forEach((img) => fs.rm(path.join(UPLOAD_DIR, path.basename(img)), { force: true }, () => {}));

const app = express();
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

app.post('/api/admin/login', (req, res) => {
  if (req.body.password !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Wrong password' });
  res.json({ token: ADMIN_TOKEN });
});

app.get('/api/sarees', (req, res) => {
  let list = readSarees();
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
});

app.get('/api/sarees/:id', (req, res) => {
  const saree = readSarees().find((s) => s.id === req.params.id);
  saree ? res.json(saree) : res.status(404).json({ error: 'Not found' });
});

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

app.post('/api/sarees', requireAdmin, upload.array('images', 8), (req, res) => {
  const fields = fieldsFrom(req.body);
  if (!fields.name || !req.files?.length) {
    removeFiles((req.files || []).map((f) => f.filename));
    return res.status(400).json({ error: 'Name and at least one image are required' });
  }
  const list = readSarees();
  const saree = {
    id: crypto.randomBytes(6).toString('hex'),
    ...fields,
    images: req.files.map((f) => '/uploads/' + f.filename),
    createdAt: Date.now(),
  };
  list.push(saree);
  writeSarees(list);
  res.status(201).json(saree);
});

app.put('/api/sarees/:id', requireAdmin, upload.array('images', 8), (req, res) => {
  const list = readSarees();
  const saree = list.find((s) => s.id === req.params.id);
  if (!saree) return res.status(404).json({ error: 'Not found' });
  Object.assign(saree, fieldsFrom(req.body));
  if (req.files?.length) {
    removeFiles(saree.images);
    saree.images = req.files.map((f) => '/uploads/' + f.filename);
  }
  writeSarees(list);
  res.json(saree);
});

app.delete('/api/sarees/:id', requireAdmin, (req, res) => {
  const list = readSarees();
  const idx = list.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  removeFiles(list[idx].images);
  list.splice(idx, 1);
  writeSarees(list);
  res.json({ ok: true });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MS Silks running:  http://localhost:${PORT}`);
    console.log(`Admin panel:       http://localhost:${PORT}/admin   (password: ${ADMIN_PASSWORD})`);
  });
}

module.exports = app;
