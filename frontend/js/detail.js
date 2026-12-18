// THRIFTLY - detail.js : halaman detail satu produk

const idProduk = new URLSearchParams(location.search).get('id');   // dari alamat ?id=3
const isi = document.getElementById('isi');

// Tombol yang modulnya belum dibuat: minta login dulu, lalu beri tahu "segera hadir"
function ajukanNego(productId, hargaProduk) {
  if (!Auth.token) {
    openAuth('login');
    return;
  }

  const harga = prompt(
    `Masukkan harga tawaran.\nHarga produk: ${rupiah(hargaProduk)}`
  );

  if (harga === null) return;

  const offerPrice = Number(harga);

  if (!Number.isInteger(offerPrice) || offerPrice <= 0) {
    toast('Harga tawaran harus berupa angka positif');
    return;
  }

  if (offerPrice >= hargaProduk) {
    toast('Harga tawaran harus lebih rendah dari harga produk');
    return;
  }

  kirimNego(productId, offerPrice);
}

async function kirimNego(productId, offerPrice) {
  try {
    const result = await api('/offers', {
      method: 'POST',
      body: {
        product_id: productId,
        offer_price: offerPrice
      }
    });

    toast(result.message);
  } catch (err) {
    toast(err.message);
  }
}

async function muat() {
  try {
    const p = await api('/products/' + idProduk);                  // minta data produk ke backend
    document.title = p.name + ' - Thriftly';

    const foto = p.images.length ? p.images : [{ image_url: 'https://placehold.co/600x800?text=Thriftly' }];
    const terjual = p.status === 'sold' || p.stock < 1;
    const rating = p.store.review_count
      ? `&#9733; ${p.store.rating_avg} (${p.store.review_count} ulasan)` : 'Belum ada ulasan';
    const isMobile = window.innerWidth <= 860;

    isi.innerHTML = `
      <div class="detail">
        <div class="gallery">
          <div class="main">
            <img id="foto-utama" src="${esc(foto[0].image_url)}" alt="${esc(p.name)}">
            <span class="zoom-hint"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg> Zoom</span>
          </div>
          <div class="thumbs">
            ${foto.map((f, i) => `<img src="${esc(f.image_url)}" alt="Foto ${i + 1}" class="${i === 0 ? 'on' : ''}">`).join('')}
          </div>
        </div>
        <div>
          <div class="muted">${esc(p.category)}${p.brand ? ' &rsaquo; ' + esc(p.brand) : ''}</div>
          <h1>${esc(p.name)}</h1>
          <div class="price">${rupiah(p.price)}</div>
          ${terjual ? '<span class="sold">Terjual</span>' : ''}
          <div class="chips">
            <span class="chip"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 21h10"/><path d="M12 3v18"/><path d="M5 7h14"/><path d="M5 17h14"/></svg> ${esc(p.size || '-')}</span>
            <span class="chip"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> ${KONDISI[p.condition_label] || '-'}</span>
            ${p.is_negotiable ? '<span class="chip"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> Bisa nego</span>' : ''}
            <span class="chip"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 1-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 1-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 1 0-7.78z"/></svg> ${p.wishlist_count}</span>
          </div>
          <p class="desc">${esc(p.description || 'Belum ada deskripsi.')}</p>
          <div class="actions">
            <button class="btn btn-block" id="btn-beli" ${terjual ? 'disabled' : ''}>Beli sekarang</button>
            <div class="baris">
              <button class="btn btn-outline" id="btn-cart" ${terjual ? 'disabled' : ''}>+ Keranjang</button>
              ${p.is_negotiable ? '<button class="btn btn-outline" id="btn-nego">Ajukan nego</button>' : ''}
              <button class="btn btn-outline btn-wish" id="btn-wish" aria-label="Wishlist">&#9825;</button>
            </div>
          </div>
          <a class="store-card" href="${ROOT}pages/store.html?slug=${esc(p.store.slug)}">
            <div class="avatar">${esc(p.store.name.slice(0, 2).toUpperCase())}</div>
            <div class="info">
              <b>${esc(p.store.name)}</b>
              <div class="muted">${esc(p.store.city || '')} &middot; ${rating}</div>
            </div>
            <span class="btn btn-outline">Kunjungi toko</span>
          </a>
          <div class="note"><b>Garansi Thriftly</b><br>Pembayaran ditahan sampai kamu konfirmasi barang diterima.</div>
        </div>
      </div>

      <!-- Mobile sticky action bar -->
      <div class="detail-sticky-bar" id="sticky-bar" aria-hidden="true">
        <button class="btn btn-secondary" id="sticky-cart" ${terjual ? 'disabled' : ''}>+ Keranjang</button>
        <button class="btn btn-primary" id="sticky-beli" ${terjual ? 'disabled' : ''}>Beli sekarang</button>
      </div>`;

    // Klik gambar utama = buka foto resolusi penuh
    const fotoUtama = document.getElementById('foto-utama');
    fotoUtama.parentElement.onclick = () => window.open(fotoUtama.src, '_blank', 'noopener,noreferrer');

    // Sticky action bar mobile mengikuti tombol utama
    const stickyBar = document.getElementById('sticky-bar');
    const stickyBeli = document.getElementById('sticky-beli');
    const stickyCart = document.getElementById('sticky-cart');
    if (isMobile && !terjual) {
      stickyBar.classList.add('visible');
      stickyBar.setAttribute('aria-hidden', 'false');
      stickyBeli.onclick = () => document.getElementById('btn-beli').click();
      stickyCart.onclick = () => document.getElementById('btn-cart').click();
    }

    // Klik thumbnail = ganti foto utama
    isi.querySelectorAll('.thumbs img').forEach((t) => {
      t.onclick = () => {
        document.getElementById('foto-utama').src = t.src;
        isi.querySelectorAll('.thumbs img').forEach((x) => x.classList.remove('on'));
        t.classList.add('on');
      };
    });
    document.getElementById('btn-beli').onclick = async () => {
      if (await tambahKeranjang(p.id)) location.href = ROOT + 'pages/cart.html';
    };
    document.getElementById('btn-cart').onclick = () => tambahKeranjang(p.id);
            // Tombol hati: tampil terisi kalau barang sudah ada di wishlist
    const hati = document.getElementById('btn-wish');
    let adaDiWishlist = await cekWishlist(p.id);
    const gambarHati = () => { hati.innerHTML = adaDiWishlist ? '&#9829;' : '&#9825;'; };
    gambarHati();
    hati.onclick = async () => {
      const hasil = await ubahWishlist(p.id, adaDiWishlist);
      if (hasil !== null) { adaDiWishlist = hasil; gambarHati(); }
    };
    const nego = document.getElementById('btn-nego');
    if (nego) {
      nego.onclick = () => ajukanNego(p.id, p.price);
    }
  } catch (err) {
    isi.innerHTML = `<p class="muted" style="padding:28px 0">${esc(err.message)}</p>`;
  }
}

muat();