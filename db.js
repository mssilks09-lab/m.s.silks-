// SQLite database (built into Node 22, no extra install). One file: <DATA_DIR>/ms-silks.db
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function openDb(dir, legacyJson) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'ms-silks.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS sarees (
      id TEXT PRIMARY KEY, sku TEXT UNIQUE, name TEXT NOT NULL,
      price INTEGER NOT NULL DEFAULT 0, mrp INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0,
      colour TEXT NOT NULL DEFAULT '', fabric TEXT NOT NULL DEFAULT '', collection TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '', images TEXT NOT NULL DEFAULT '[]',
      stock INTEGER NOT NULL DEFAULT 1, low_stock INTEGER NOT NULL DEFAULT 1,
      sold INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, saree_id TEXT NOT NULL, saree_name TEXT NOT NULL,
      delta INTEGER NOT NULL, stock_after INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_log_at ON stock_log(at DESC);
  `);

  const row = (r) => r && { ...r, images: JSON.parse(r.images), sold: !!r.sold, createdAt: r.created_at, updatedAt: r.updated_at };
  const q = {
    all: db.prepare('SELECT * FROM sarees'),
    one: db.prepare('SELECT * FROM sarees WHERE id = ?'),
    count: db.prepare('SELECT COUNT(*) AS n FROM sarees'),
    maxSku: db.prepare("SELECT MAX(CAST(SUBSTR(sku, 4) AS INTEGER)) AS n FROM sarees WHERE sku LIKE 'MSS%'"),
    del: db.prepare('DELETE FROM sarees WHERE id = ?'),
    log: db.prepare('INSERT INTO stock_log (saree_id, saree_name, delta, stock_after, reason, at) VALUES (?,?,?,?,?,?)'),
    recentLog: db.prepare('SELECT * FROM stock_log ORDER BY id DESC LIMIT ?'),
  };
  const nextSku = () => 'MSS' + String(((q.maxSku.get().n) || 0) + 1).padStart(4, '0');
  const tx = (fn) => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); drop(); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

  // Public pages read the product list from memory (max 2s old, cleared on every write here).
  // Admin screens always pass fresh=true so they never see stale data.
  let cache = null, cacheAt = 0;
  const drop = () => { cache = null; };
  const store = {
    list(fresh) {
      if (!fresh && cache && Date.now() - cacheAt < 2000) return cache.slice();
      const rows = q.all.all().map(row);
      cache = rows; cacheAt = Date.now();
      return rows.slice();
    },
    get: (id) => row(q.one.get(id)), // always fresh
    create(f, images) {
      return tx(() => {
        const now = Date.now(), id = crypto.randomBytes(6).toString('hex');
        const stock = f.stock, sku = f.sku || nextSku();
        db.prepare(`INSERT INTO sarees (id, sku, name, price, mrp, cost, colour, fabric, collection, description, images, stock, low_stock, sold, created_at, updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, sku, f.name, f.price, f.mrp, f.cost, f.colour, f.fabric, f.collection,
          f.description, JSON.stringify(images), stock, f.low_stock, stock <= 0 || f.sold ? 1 : 0, now, now);
        q.log.run(id, f.name, stock, stock, 'Added to inventory', now);
        return store.get(id);
      });
    },
    update(id, f, images) {
      return tx(() => {
        const cur = q.one.get(id);
        if (!cur) return null;
        const stock = f.stock, sold = stock <= 0 || f.sold ? 1 : 0;
        db.prepare(`UPDATE sarees SET sku=?, name=?, price=?, mrp=?, cost=?, colour=?, fabric=?, collection=?, description=?, images=?,
          stock=?, low_stock=?, sold=?, updated_at=? WHERE id=?`).run(f.sku || cur.sku, f.name, f.price, f.mrp, f.cost, f.colour, f.fabric,
          f.collection, f.description, JSON.stringify(images || JSON.parse(cur.images)), stock, f.low_stock, sold, Date.now(), id);
        if (stock !== cur.stock) q.log.run(id, f.name, stock - cur.stock, stock, 'Edited', Date.now());
        return store.get(id);
      });
    },
    remove(id) {
      return tx(() => {
        const cur = row(q.one.get(id));
        if (!cur) return null;
        q.del.run(id);
        q.log.run(id, cur.name, -cur.stock, 0, 'Deleted', Date.now());
        return cur;
      });
    },
    // delta: +/- units, or set: exact count. Stock 0 = sold out, restocking = available again.
    adjust(id, { delta, set, reason }) {
      return tx(() => {
        const cur = q.one.get(id);
        if (!cur) return null;
        const stock = Math.max(0, set !== undefined ? set : cur.stock + delta);
        db.prepare('UPDATE sarees SET stock=?, sold=?, updated_at=? WHERE id=?').run(stock, stock <= 0 ? 1 : 0, Date.now(), id);
        q.log.run(id, cur.name, stock - cur.stock, stock, reason || 'Manual adjustment', Date.now());
        return store.get(id);
      });
    },
    setSold(id, sold) {
      // Marking a piece sold writes 0 stock; marking available needs at least 1
      const cur = q.one.get(id);
      return cur ? store.adjust(id, { set: sold ? 0 : Math.max(1, cur.stock), reason: sold ? 'Marked sold' : 'Marked available' }) : null;
    },
    log: (n = 100) => q.recentLog.all(n),
    summary() {
      const all = store.list(true);
      const live = all.filter((s) => !s.sold);
      return {
        products: all.length,
        available: live.length,
        sold: all.length - live.length,
        units: all.reduce((n, s) => n + s.stock, 0),
        stockValue: all.reduce((n, s) => n + s.stock * s.price, 0),
        costValue: all.reduce((n, s) => n + s.stock * s.cost, 0),
        low: all.filter((s) => s.stock > 0 && s.stock <= s.low_stock).map((s) => ({ id: s.id, sku: s.sku, name: s.name, stock: s.stock })),
        out: all.filter((s) => s.stock <= 0).length,
      };
    },
  };

  // One-time: import the old sarees.json
  if (legacyJson && fs.existsSync(legacyJson) && !q.count.get().n) {
    const old = JSON.parse(fs.readFileSync(legacyJson, 'utf8'));
    old.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    for (const s of old) {
      const now = Date.now(), stock = s.sold ? 0 : 1;
      db.prepare(`INSERT OR IGNORE INTO sarees (id, sku, name, price, mrp, cost, colour, fabric, collection, description, images, stock, low_stock, sold, created_at, updated_at)
        VALUES (?,?,?,?,?,0,?,?,?,?,?,?,1,?,?,?)`).run(s.id, nextSku(), s.name, s.price || 0, s.mrp || 0, s.colour || '', s.fabric || '',
        s.collection || '', s.description || '', JSON.stringify(s.images || []), stock, s.sold ? 1 : 0, s.createdAt || now, now);
    }
    if (old.length) console.log(`Imported ${old.length} sarees from ${legacyJson}`);
  }
  return store;
}
module.exports = { openDb };
