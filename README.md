# MS Silks · The Handloom Heritage

Saree storefront (styled after a listing/category page) with an admin panel for uploading sarees.

## Run
    npm install
    npm start

- Store:  http://localhost:3000
- Admin:  http://localhost:3000/admin   (default password: `mssilks@123`)

Change the password: `set ADMIN_PASSWORD=yourpass && npm start` (Windows cmd) or `$env:ADMIN_PASSWORD="yourpass"; npm start` (PowerShell).
Change WhatsApp number / phone / email in `public/js/common.js` (`SHOP`).

## Where things live
- `server.js`: Express API + image uploads (multer)
- `db.js`: SQLite database (products, stock, stock history); file + photos in `DATA_DIR` (default `data/`)
- `public/assets/`: logo, favicon set (from the MS Silks logo)

Hosting on a VPS: see [DEPLOY.md](DEPLOY.md).
