/* THRIFTLY - main.js (milik Rasya, dipakai SEMUA halaman)
   Anggota lain: pakai fungsi di sini, jangan diedit. */

// 1. Alamat dasar
// ROOT = jalan balik ke folder frontend. Diisi di tiap halaman: <body data-root="../">
const ROOT = document.body.dataset.root || './';
// API = alamat backend. Kalau dibuka lewat localhost:3000 cukup '/api'
const API = location.port === '3000' ? '/api' : 'http://localhost:3000/api';

// 2. Status login (disimpan di browser lewat localStorage)
const Auth = {
  get token() { return localStorage.getItem('thriftly_token'); },
  get user() {
    try { return JSON.parse(localStorage.getItem('thriftly_user')); }
    catch { return null; }
  },
  save(token, user) {
    localStorage.setItem('thriftly_token', token);
    localStorage.setItem('thriftly_user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('thriftly_token');
    localStorage.removeItem('thriftly_user');
  },
};

// 3. Pemanggil API. Contoh: api('/products') atau api('/cart', { method: 'POST', body: { ... } })
async function api(path, opts = {}) {
  const isFormData = opts.body instanceof FormData;
  const headers = {};

  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (Auth.token) headers.Authorization = 'Bearer ' + Auth.token;

  const res = await fetch(API + path, {
    ...opts,
    headers,
    body: opts.body
      ? (isFormData ? opts.body : JSON.stringify(opts.body))
      : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Terjadi kesalahan');
  return data;
}

// 4. Format harga: 185000 menjadi "Rp 185.000"
const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');

// 5. Pembersih teks supaya nama user tidak bisa menyisipkan kode
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 6. Navbar (mirip Preloved). Tampilan beda untuk tamu dan user yang sudah login
function renderNavbar() {
    if (!document.getElementById('navbar')) return;     // halaman panel tidak punya navbar
  const u = Auth.user;
  const kanan = u
    ? `<a class="link" href="${ROOT}seller/dashboard.html">Jual</a>
       <a class="link" href="${ROOT}pages/wishlist.html">Wishlist</a>
       <a class="link" href="${ROOT}pages/addresses.html">Alamat</a>
       <a class="link" href="${ROOT}pages/cart.html">Keranjang</a>
       ${u.role === 'admin' ? `<a class="link" href="${ROOT}admin/dashboard.html">Admin</a>` : ''}
       <a class="link" href="${ROOT}pages/orders.html">${esc(u.name.split(' ')[0])}</a>
       <button class="link" id="btn-logout">Keluar</button>`
    : `<button class="link" id="btn-login">Log in</button>
       <button class="btn" id="btn-daftar">Daftar</button>`;

  // Tentukan kategori aktif dari URL
  const params = new URLSearchParams(location.search);
  const activeCategory = params.get('category') || (params.get('branded') ? 'branded' : '');
  const isSale = params.get('sale');

  // Ikon untuk setiap kategori
  const icons = {
    Wanita: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5c-3 0-5 2-5 4s2 4 5 4 5-2 5-4-2-4-5-4z"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>',
    Pria: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="3"/><path d="M12 10v8"/><path d="M8 21h8"/></svg>',
    Branded: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg>',
    Anak: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="5" r="2"/><path d="M12 8v6"/><path d="M8 16h8"/></svg>',
    Hiburan: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="2"/><path d="M8 14v-4h8v4"/></svg>'
  };

  const kategori = ['Wanita', 'Pria', 'Branded', 'Anak', 'Hiburan']
    .map((c) => {
      const href = `${ROOT}pages/products.html?${c === 'Branded' ? 'branded=1' : 'category=' + c.toLowerCase()}`;
      const isActive = (c === 'Branded' ? activeCategory === 'branded' : activeCategory === c.toLowerCase());
      return `<a href="${href}" class="${isActive ? 'active' : ''}">${icons[c]} ${c}</a>`;
    }).join('');

  const saleClass = isSale ? 'active sale' : 'sale';

  document.getElementById('navbar').innerHTML = `
    <div class="container">
      <div class="nav-top">
        <a class="logo" href="${ROOT}index.html"><i>&hearts;</i> thriftly</a>
        <form class="search" id="form-cari">
          <input id="q" placeholder="Cari jaket, jersey, Nike..." aria-label="Cari produk">
        </form>
        <div class="nav-actions">${kanan}</div>
      </div>
      <nav class="nav-cats">${kategori}<a class="${saleClass}" href="${ROOT}pages/products.html?sale=1">Sale</a></nav>
    </div>`;

  // Cari: pindah ke halaman daftar produk membawa kata kunci
  document.getElementById('form-cari').onsubmit = (e) => {
    e.preventDefault();
    location.href = `${ROOT}pages/products.html?q=${encodeURIComponent(document.getElementById('q').value)}`;
  };
  if (u) {
    document.getElementById('btn-logout').onclick = () => { Auth.clear(); location.href = ROOT + 'index.html'; };
  } else {
    document.getElementById('btn-login').onclick = () => openAuth('login');     // dibuat di langkah 3
    document.getElementById('btn-daftar').onclick = () => openAuth('register'); // dibuat di langkah 3
  }
}

// 7. Footer Modern
function renderFooter() {
  document.getElementById('footer').innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col footer-brand">
          <div class="logo"><i>&hearts;</i> Thriftly</div>
          <p>Marketplace preloved terpercaya. Temukan barang unik, belanja aman, bayar lewat rekber.</p>
          <div class="social-links">
            <a href="https://www.instagram.com/thriftly.idn?knvt=NG84eG9lNG4xeHVn" target="_blank" rel="noopener noreferrer" aria-label="Buka Instagram Thriftly" title="Instagram"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>
            <a href="https://wa.me/6287744417488?text=Halo%20Thriftly%2C%20saya%20ingin%20bertanya." target="_blank" rel="noopener noreferrer" aria-label="Chat WhatsApp Thriftly" title="WhatsApp"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-9.04 8.33A8.5 8.5 0 0 1 4.5 16.5L3 21l4.66-1.53A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.4 8.2c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.8 1.9c.1.3.1.5 0 .7l-.5.7c.6 1.2 1.5 2.1 2.7 2.7l.7-.5c.2-.1.4-.1.7 0l1.9.8c.3.1.4.3.4.5v.5c0 .3 0 .5-.5.7-.6.2-1.3.3-1.9.1-3.1-.9-5.5-3.3-6.4-6.4-.2-.6-.1-1.3.1-1.9z"/></svg></a>
            <a href="https://x.com/Thriftlyidn" target="_blank" rel="noopener noreferrer" aria-label="Buka X Thriftly" title="X / Twitter"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 3a10.9 10.9 0 0 0-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/></svg></a>
          </div>
          <div class="team-badge"><strong>Team Thriftly</strong>Rasya, Dandi, Adit, Fandi, Apip</div>
        </div>
        <div class="footer-col">
          <h4>Belanja</h4>
          <ul>
            <li><a href="${ROOT}pages/products.html?category=wanita">Wanita</a></li>
            <li><a href="${ROOT}pages/products.html?category=pria">Pria</a></li>
            <li><a href="${ROOT}pages/products.html?branded=1">Branded</a></li>
            <li><a href="${ROOT}pages/products.html?category=anak">Anak</a></li>
            <li><a href="${ROOT}pages/products.html?sale=1">Sale</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Bantuan</h4>
          <ul>
            <li><a href="${ROOT}pages/help-beli.html">Cara Belanja</a></li>
            <li><a href="${ROOT}pages/help-jual.html">Cara Jual</a></li>
            <li><a href="${ROOT}pages/help-kembali.html">Kebijakan Pengembalian</a></li>
            <li><a href="${ROOT}pages/help-kontak.html">Hubungi Kami</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Newsletter</h4>
          <form class="newsletter-form" id="newsletter-form">
            <div class="input-wrap">
              <input type="email" placeholder="Email kamu" required>
            </div>
            <button class="btn btn-block" type="submit">Berlangganan</button>
          </form>
        </div>
      </div>
      <div class="footer-bottom">
        <p>Thriftly &middot; Tugas Akhir E-Commerce Semester 3</p>
        <div class="legal">
          <a href="#">Syarat & Ketentuan</a>
          <a href="#">Kebijakan Privasi</a>
        </div>
      </div>
    </div>`;

  // Newsletter form handler
  const form = document.getElementById('newsletter-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const email = form.querySelector('input').value;
      toast(`Terima kasih! ${email} telah berlangganan.`);
      form.reset();
    };
  }
}

// 8. Pasang navbar dan footer otomatis di setiap halaman yang punya <div id="navbar"> dan <div id="footer">
document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('navbar')) renderNavbar();
  if (document.getElementById('footer')) renderFooter();
});

// 9. Notifikasi kecil di bawah layar
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

// 10. Modal login / daftar. openAuth('login') atau openAuth('register')
function openAuth(mode) {
  const isLogin = mode === 'login';
  const box = document.createElement('div');
  box.className = 'overlay';
  box.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <button class="close" aria-label="Tutup" title="Tutup">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <div class="modal-header">
        <svg class="modal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05"/><path d="M12 22.08V12"/></svg>
        <h2>${isLogin ? 'Masuk ke Thriftly' : 'Bikin Akun Baru'}</h2>
        <p class="sub">${isLogin ? 'Lanjutkan belanja, jual, &amp; nego' : 'Daftar gratis, langsung bisa jual &amp; beli'}</p>
      </div>
      <div class="social-login">
        <button type="button" class="social-btn" disabled data-tooltip="Login Google akan segera hadir">
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Google
        </button>
        <button type="button" class="social-btn" disabled data-tooltip="Login GitHub akan segera hadir">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577v-2.01c-3.338.724-4.042-1.61-4.042-1.61-.546-1.38-1.33-1.75-1.33-1.75-1.08-.74.08-.73.08-.73 1.2.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.33-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.123-.3-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.265 1.98-.397 3-.403 1.02.006 2.04.138 3 .403 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.223 2.876.105 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.8.838.8 1.69v2.403c0 .326.214.694.825.577C20.565 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>
          GitHub
        </button>
      </div>
      <div class="auth-divider">atau</div>
      <form id="form-auth">
        ${isLogin ? '' : '<input class="field" name="name" placeholder="Nama lengkap" required>'}
        <input class="field" name="email" type="email" placeholder="Email" required>
        <input class="field" name="password" type="password" placeholder="Password (min. 6 karakter)" required>
        <div class="form-error" id="err"></div>
        <button class="btn btn-block" type="submit">${isLogin ? 'Masuk' : 'Daftar'}</button>
      </form>
      <div class="sub" style="margin-top: 16px;">${isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'} <a id="ganti">${isLogin ? 'Daftar' : 'Masuk'}</a></div>
    </div>`;
  document.body.appendChild(box);

  const tutup = () => box.remove();
  box.querySelector('.close').onclick = tutup;
  box.onclick = (e) => { if (e.target === box) tutup(); };           // klik area gelap = tutup
  box.querySelector('#ganti').onclick = () => { tutup(); openAuth(isLogin ? 'register' : 'login'); };

  box.querySelector('#form-auth').onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));          // ambil isi form
    try {
      const data = await api(isLogin ? '/auth/login' : '/auth/register', { method: 'POST', body });
      Auth.save(data.token, data.user);                               // simpan status login
      tutup();
      renderNavbar();                                                 // navbar berubah jadi tampilan login
      toast(data.message);

      // Redirect after login if there's a saved destination
      const redirectUrl = sessionStorage.getItem('redirect_after_login');
      if (redirectUrl) {
        sessionStorage.removeItem('redirect_after_login');
        setTimeout(() => { location.href = redirectUrl; }, 500);
      }
    } catch (err) {
      box.querySelector('#err').textContent = err.message;            // tampilkan pesan error dari backend
    }
  };
}

// 11. Kartu produk yang sama untuk SEMUA halaman. Pakai: productCard(p)
// p = { id, name, brand, size, condition_label, price, image, wishlist_count, is_negotiable }
const KONDISI = { like_new: 'Sangat baik', good: 'Baik', fair: 'Cukup' };

function productCard(p) {
  const foto = p.image || 'https://placehold.co/600x800?text=Thriftly';
  return `
    <a class="pcard" href="${ROOT}pages/product-detail.html?id=${p.id}">
      <div class="thumb">
        <img src="${esc(foto)}" alt="${esc(p.name)}" loading="lazy">
        ${p.is_negotiable ? '<span class="nego">Bisa nego</span>' : ''}
        <span class="heart">&#9825; ${p.wishlist_count || 0}</span>
      </div>
      <div class="brand">${esc(p.brand || 'Vintage')}</div>
      <div class="detail">${esc(p.size || '-')} &middot; ${KONDISI[p.condition_label] || ''}</div>
      <div class="price">${rupiah(p.price)}</div>
    </a>`;
}

// 12. Masukkan barang ke keranjang. Dipakai halaman detail produk.
// Hasilnya true kalau berhasil (atau barang sudah ada), false kalau gagal
async function tambahKeranjang(idProduk) {
  if (!Auth.token) { openAuth('login'); return false; }   // belum login: tampilkan modal
  try {
    const data = await api('/cart', { method: 'POST', body: { product_id: idProduk } });
    toast(data.message);
    return true;
  } catch (err) {
    toast(err.message);                                    // contoh: "Barang ini sudah terjual"
    return false;
  }
}

// 13. Layout panel (sidebar) untuk halaman penjual dan admin
// Pakai di halaman panel: if (renderPanel('seller', 'dashboard')) { ...isi halaman... }
// jenis: 'seller' atau 'admin'. Hasilnya false kalau pengunjung tidak boleh masuk
const MENU_PANEL = {
  seller: { judul: 'Dashboard Penjual', menu: [
    ['dashboard', 'Ringkasan', 'seller/dashboard.html'],
    ['buka-toko', 'Buka Toko', 'seller/store.html'],
    ['produk', 'Tambah Produk', 'seller/product-form.html'],
    ['nego', 'Tawaran Masuk', 'seller/offers.html'],
    ['pesanan', 'Pesanan Masuk', 'seller/orders.html'],
  ] },
  admin: { judul: 'Panel Admin', menu: [
    ['dashboard', 'Ringkasan', 'admin/dashboard.html'],
    ['kategori', 'Kategori', 'admin/categories.html'],
    ['merek', 'Merek', 'admin/brands.html'],
    ['pengguna', 'Pengguna', 'admin/users.html'],
    ['pembayaran', 'Konfirmasi Bayar', 'admin/payments.html'],
  ] },
};

function renderPanel(jenis, aktif) {
  const u = Auth.user;
  const boleh = u && (jenis === 'seller' || u.role === 'admin');   // admin: wajib role admin
  const p = MENU_PANEL[jenis];

  document.getElementById('panel-side').innerHTML = `
    <a class="logo" href="${ROOT}index.html"><i>&hearts;</i> thriftly</a>
    <div class="sub">${p.judul}</div>
    ${p.menu.map(([kunci, nama, url]) => {
      const icon = { dashboard: '📊', 'buka-toko': '🏪', produk: '📦', nego: '◇', pesanan: '📭' }[kunci] || '';
      return `<a class="item ${kunci === aktif ? 'on' : ''}" data-menu="${kunci}" href="${ROOT}${url}"><span class="item-icon">${icon}</span>${nama}</a>`;
    }).join('')}
    <a class="keluar" href="${ROOT}index.html">&larr; Kembali ke toko</a>`;

  if (!boleh) {
    document.getElementById('panel-isi').innerHTML = `<div class="kosong">
      <p>${u ? 'Halaman ini khusus admin.' : 'Masuk dulu untuk membuka halaman ini. Setelah login, muat ulang halaman (F5).'}</p>
      ${u ? '' : '<button class="btn" id="btn-masuk">Log in</button>'}</div>`;
    const tombol = document.getElementById('btn-masuk');
    if (tombol) tombol.onclick = () => openAuth('login');
    return false;
  }
  return true;
}

// 14. Wishlist untuk halaman detail produk
async function ubahWishlist(idProduk, sudahAda) {
  if (!Auth.token) { openAuth('login'); return null; }
  try {
    if (sudahAda) {
      const d = await api('/wishlist/' + idProduk, { method: 'DELETE' });
      toast(d.message);
      return false;
    }
    const d = await api('/wishlist', { method: 'POST', body: { product_id: idProduk } });
    toast(d.message);
    return true;
  } catch (err) {
    toast(err.message);
    return null;
  }
}

async function cekWishlist(idProduk) {
  if (!Auth.token) return false;
  try {
    const d = await api('/wishlist');
    return d.items.some((i) => i.id === idProduk);
  } catch (err) {
    return false;
  }
}