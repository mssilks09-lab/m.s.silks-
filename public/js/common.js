// Shop-wide settings: change the WhatsApp number to your business number (country code, no +)
const SHOP = {
  name: 'MS Silks',
  whatsapp: '918610702885',
  phone: '+91 86107 02885',
  email: 'mssilks09@gmail.com',
  address: 'M.S Silks, 458/2A3, Indira Nagar, Thirubuvanam, Kumbakonam, Tamil Nadu 612103',
  mapUrl: 'https://maps.app.goo.gl/siHRpP8925SEsfYg7',
  mapEmbed: 'https://maps.google.com/maps?q=M.S+SILKS,+458/2A3,+Indira+Nagar,+Tirubuvanam,+Thiruvidaimaruthur,+Tamil+Nadu+612103&output=embed',
  instagram: 'https://www.instagram.com/m.s_silks/',
  instagramHandle: '@m.s_silks',
};

const COLLECTIONS = ['Bridal Pure Silk Saree', 'MS Vintage', 'MS Curated', 'Dhoti', 'Pavadai Sattai'];
const FABRICS = ['Kanjeevaram Silk', 'Banarasi Silk', 'Tussar Silk', 'Soft Silk', 'Mysore Silk', 'Thirubuvanam Pattu', 'Organza', 'Linen', 'Cotton', 'Georgette', 'Crepe'];
const COLOURS = {
  Green: '#2e7d32', Black: '#111', 'Dark Blue': '#1a237e', Orange: '#ef6c00', Red: '#b71c1c', Maroon: '#6d1a1a',
  Brown: '#6d4c41', 'Light Pink': '#f8bbd0', Purple: '#6a1b9a', Pink: '#d81b60', Grey: '#9e9e9e', Lavender: '#b39ddb',
  Beige: '#e8d9b5', 'Light Green': '#9ccc65', Yellow: '#fbc02d', 'Teal Green': '#00897b', Gold: '#c9a24a', White: '#f5f5f5',
};

const ICONS = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24"><path d="M14 8V6c0-.9.6-1 1-1h2V2h-3c-3 0-4 2.2-4 4v2H8v3h2v11h4V11h3l.4-3H14Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 2c-2.7 0-3 0-4.1.1C4.3 2.2 2.3 4.2 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.2 3.6 2.2 5.6 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.2 5.6-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.2-3.6-2.2-5.6-5.8-5.8C15 2 14.7 2 12 2Z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15V9l5.8 3-5.8 3Z"/></svg>',
  pinterest: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.9 1.6 1.9 1.9 0 3.3-2 3.3-4.9 0-2.6-1.8-4.4-4.5-4.4a4.6 4.6 0 0 0-4.8 4.7c0 .9.3 1.9.8 2.4.1.1.1.2.1.3l-.3 1.2c0 .2-.2.3-.4.2-1.4-.7-2.2-2.7-2.2-4.3 0-3.5 2.5-6.7 7.3-6.7 3.8 0 6.8 2.7 6.8 6.4 0 3.8-2.4 6.9-5.8 6.9-1.1 0-2.2-.6-2.5-1.3l-.7 2.6c-.3 1-1 2.2-1.4 2.9A10 10 0 1 0 12 2Z"/></svg>',
};

const rupee = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const waLink = (text) => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(text)}`;
const productUrl = (s) => `/product?id=${encodeURIComponent(s.id)}`;

function renderHeader(activeCollection = '') {
  const nav = COLLECTIONS
    .map((c) => `<li><a class="${c === activeCollection ? 'active' : ''}" href="/?collection=${encodeURIComponent(c)}">${esc(c)}</a></li>`)
    .join('');
  document.getElementById('site-header').outerHTML = `
  <div class="announce">Free shipping across India<span class="announce-more"> · Pure handloom silks woven by master artisans</span></div>
  <header class="site-header">
    <div class="container header-row">
      <button class="icon-btn menu-toggle" aria-label="Menu" aria-expanded="false" onclick="this.setAttribute('aria-expanded', document.querySelector('.main-nav').classList.toggle('open'))">${ICONS.menu}</button>
      <a class="brand" href="/" aria-label="MS Silks home"><img src="/assets/logo.png" alt="MS Silks, The Handloom Heritage"></a>
      <form class="search-wrap" action="/" method="get">${ICONS.search}<input name="q" placeholder="Search sarees…" aria-label="Search sarees"></form>
      <div class="header-icons">
        <a class="icon-btn" href="${waLink('Hi MS Silks, I would like to know more about your sarees.')}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICONS.whatsapp}</a>
        <a class="icon-btn" href="/admin" aria-label="Admin">${ICONS.user}</a>
      </div>
    </div>
    <form class="search-mobile container" action="/" method="get">${ICONS.search}<input name="q" placeholder="Search sarees…" aria-label="Search sarees"></form>
    <nav class="main-nav"><ul class="container">${nav}</ul></nav>
  </header>`;
}

function renderFooter() {
  document.getElementById('site-footer').outerHTML = `
  <footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <img class="footer-logo" src="/assets/logo.png" alt="MS Silks">
        <p>Handwoven silks from the looms of Thirubuvanam and beyond — curated for every celebration.</p>
        <div class="socials">
          <a href="#" aria-label="Facebook">${ICONS.facebook}</a>
          <a href="${SHOP.instagram}" target="_blank" rel="noopener" aria-label="Instagram ${SHOP.instagramHandle}">${ICONS.instagram}</a>
          <a href="${waLink('Hi MS Silks!')}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICONS.whatsapp}</a>
          <a href="#" aria-label="Pinterest">${ICONS.pinterest}</a>
          <a href="#" aria-label="YouTube">${ICONS.youtube}</a>
        </div>
        <a class="insta-handle" href="${SHOP.instagram}" target="_blank" rel="noopener">Follow us on Instagram ${esc(SHOP.instagramHandle)}</a>
      </div>
      <div><h4>Collections</h4><ul>${COLLECTIONS.map((c) => `<li><a href="/?collection=${encodeURIComponent(c)}">${esc(c)}</a></li>`).join('')}</ul></div>
      <div><h4>Information</h4><ul>
        <li><a href="/privacy-policy">Privacy Policy</a></li><li><a href="/return-policy">Return Policy</a></li>
        <li><a href="${SHOP.mapUrl}" target="_blank" rel="noopener">Find Our Shop</a></li></ul></div>
      <div><h4>Contact</h4><ul>
        <li>${esc(SHOP.address)}</li><li><a href="${SHOP.mapUrl}" target="_blank" rel="noopener">View on Google Maps &rarr;</a></li><li><a href="tel:${SHOP.phone.replace(/\s/g, '')}">${esc(SHOP.phone)}</a></li>
        <li><a href="mailto:${SHOP.email}">${esc(SHOP.email)}</a></li></ul></div>
    </div>
    <div class="container shop-map"><h4>Visit Our Shop · Thirubuvanam, Kumbakonam</h4>
      <iframe title="MS Silks shop location" src="${SHOP.mapEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
    <div class="footer-bottom">MS Silks · The Handloom Heritage © ${new Date().getFullYear()}</div>
  </footer>
  <a class="wa-float" href="${waLink('Hi MS Silks!')}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${ICONS.whatsapp}</a>`;
}
