// One-time: copy the live sarees + photos from Vercel Blob onto this server's disk.
// Usage (on the VPS, after setup):  BLOB_READ_WRITE_TOKEN=xxxx node scripts/migrate-from-blob.js
// Writes sarees.json + photos into DATA_DIR; restart the app afterwards (pm2 restart ms-silks) and it imports them into the database.
// Safe to re-run. Does not delete anything in Blob.
const fs = require('fs');
const path = require('path');
const blob = require('@vercel/blob');

const ROOT = path.join(__dirname, '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
if (!process.env.BLOB_READ_WRITE_TOKEN) { console.error('Set BLOB_READ_WRITE_TOKEN first.'); process.exit(1); }

(async () => {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const { blobs } = await blob.list({ prefix: 'data/sarees-' });
  blobs.sort((a, b) => b.pathname.localeCompare(a.pathname));
  if (!blobs.length) return console.log('No sarees found in Blob, nothing to migrate.');
  const list = JSON.parse(await (await fetch(blobs[0].url)).text());
  for (const s of list) {
    const local = [];
    for (const url of s.images) {
      if (!/^https?:/.test(url)) { local.push(url); continue; }
      const name = path.basename(new URL(url).pathname);
      const dest = path.join(UPLOAD_DIR, name);
      if (!fs.existsSync(dest)) {
        const r = await fetch(url);
        if (!r.ok) { console.warn('skip photo', url, r.status); continue; }
        fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      }
      local.push('/uploads/' + name);
    }
    s.images = local;
  }
  fs.writeFileSync(path.join(DATA_DIR, 'sarees.json'), JSON.stringify(list, null, 2));
  console.log(`Migrated ${list.length} sarees to ${DATA_DIR}`);
})().catch((e) => { console.error(e); process.exit(1); });
