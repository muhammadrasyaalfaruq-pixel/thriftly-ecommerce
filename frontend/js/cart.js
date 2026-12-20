// THRIFTLY - cart.js : halaman keranjang belanja (Premium UI)

const isi = document.getElementById('isi');

function pesanKosong(teks, tombol, tujuan) {
  isi.innerHTML = `
    <div class="cart-empty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
        <line x1="3" y1="6" x2="21" y2="6"/>
        <path d="M16 10a4 4 0 0 1 0 8"/>
      </svg>
      <h2>Keranjang kosong</h2>
      <p>${teks}</p>
      <a class="btn" href="${tujuan}">${tombol}</a>
    </div>`;
}

async function muat() {
  // Keranjang hanya untuk user yang sudah login
  if (!Auth.token) {
    isi.innerHTML = `
      <div class="cart-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
        <h2>Masuk dulu</h2>
        <p>Kamu perlu login untuk melihat keranjang. Setelah login, halaman akan refresh otomatis.</p>
        <button class="btn" id="btn-masuk">Log in</button>
      </div>`;
    document.getElementById('btn-masuk').onclick = () => openAuth('login');
    return;
  }

  try {
    const data = await api('/cart');                       // ambil isi keranjang dari backend
    document.getElementById('jumlah').textContent = data.count ? `(${data.count} barang)` : '';

    if (!data.items.length) {
      return pesanKosong('Belum ada barang di keranjang.', 'Mulai belanja', ROOT + 'pages/products.html');
    }

    // Kelompokkan barang per toko
    const toko = {};
    data.items.forEach((i) => {
      (toko[i.store_id] = toko[i.store_id] || { nama: i.store_name, slug: i.store_slug, items: [] }).items.push(i);
    });

    // Render layout
    isi.innerHTML = `
      <div class="cart-layout">
        <div class="cart-main" id="cart-main"></div>
        <aside class="cart-sidebar">
          <div class="cart-summary" id="cart-summary"></div>
        </aside>
      </div>`;

    const mainEl = document.getElementById('cart-main');
    const summaryEl = document.getElementById('cart-summary');

    // Render store cards
    let totalItems = 0;
    let grandSubtotal = 0;

    mainEl.innerHTML = Object.entries(toko).map(([id, t]) => {
      const tersedia = t.items.filter((i) => i.status === 'active' && i.stock > 0);
      const subtotal = tersedia.reduce((jumlah, i) => jumlah + i.price, 0);
      totalItems += tersedia.length;
      grandSubtotal += subtotal;

      const baris = t.items.map((i) => {
        const habis = !(i.status === 'active' && i.stock > 0);
        const conditionLabel = KONDISI[i.condition_label] || '';
        const conditionClass = i.condition_label === 'like_new' ? 'like-new' : (i.condition_label === 'good' ? 'good' : 'fair');

        return `<div class="cart-row ${habis ? 'sold-out' : ''}" data-id="${i.product_id}">
          <div class="cart-row-image">
            <img src="${esc(i.image || 'https://placehold.co/168x216?text=Thriftly')}" alt="${esc(i.name)}" loading="lazy">
          </div>
          <div class="cart-row-info">
            <a class="cart-row-name" href="${ROOT}pages/product-detail.html?id=${i.product_id}">${esc(i.name)}</a>
            <div class="cart-row-meta">
              ${i.brand ? `<span>${esc(i.brand)}</span>` : ''}
              ${i.size ? `<span>${esc(i.size)}</span>` : ''}
              ${conditionLabel ? `<span class="condition ${conditionClass}">${esc(conditionLabel)}</span>` : ''}
              ${habis ? '<span style="color:var(--red);font-weight:600">Terjual</span>' : ''}
            </div>
          </div>
          <div class="cart-row-price">${rupiah(i.price)}</div>
          <div class="cart-row-actions">
            <button class="btn-remove" data-id="${i.product_id}" ${habis ? 'disabled' : ''} aria-label="Hapus dari keranjang">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>`;
      }).join('');

      return `<div class="cart-store">
        <header class="cart-store-header">
          <a class="cart-store-name" href="${ROOT}pages/store.html?slug=${esc(t.slug)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            ${esc(t.nama)}
            <span class="cart-store-count">${t.items.length} item</span>
          </a>
        </header>
        <div class="cart-items">${baris}</div>
        ${tersedia.length ? `
        <footer class="cart-store-footer">
          <span class="cart-store-subtotal">Subtotal: <b>${rupiah(subtotal)}</b></span>
          <a class="btn btn-checkout-store" href="${ROOT}pages/checkout.html?store=${id}">Checkout toko ini</a>
        </footer>
        ` : '<div class="cart-store-footer"><span class="muted">Tidak ada barang tersedia</span></div>'}
      </div>`;
    }).join('');

    // Render summary sidebar
    summaryEl.innerHTML = `
      <h3 class="cart-summary-title">Ringkasan</h3>
      <div class="cart-summary-rows">
        <div class="cart-summary-row"><span>Total barang tersedia</span><span>${totalItems} item</span></div>
        <div class="cart-summary-row"><span>Subtotal</span><span>${rupiah(grandSubtotal)}</span></div>
        <div class="cart-summary-row"><span>Ongkir</span><span class="muted">dihitung saat checkout</span></div>
      </div>
      <div class="cart-summary-row total"><span>Total</span><span>${rupiah(grandSubtotal)}</span></div>
      <p class="cart-summary-note">Checkout dilakukan per toko. Barang thrift hanya 1 buah, jadi jumlah tidak bisa ditambah.</p>
      <button class="btn btn-checkout-all" disabled>Checkout semua</button>
    `;

    // Tombol Hapus
    isi.querySelectorAll('.btn-remove:not(:disabled)').forEach((b) => {
      b.onclick = async () => {
        try {
          await api('/cart/' + b.dataset.id, { method: 'DELETE' });
          toast('Dihapus dari keranjang');
          muat();                                          // gambar ulang keranjang
        } catch (err) { toast(err.message); }
      };
    });

    // Tombol Checkout semua — buka halaman checkout per toko (sama seperti "Checkout toko ini")
    const btnAll = document.querySelector('.btn-checkout-all');
    if (btnAll) {
      btnAll.disabled = false;
      btnAll.onclick = async () => {
        try {
          // Ambil alamat default user
          const addresses = await api('/addresses');
          const alamat = addresses.find((a) => a.is_default) || addresses[0];
          if (!alamat) {
            toast('Tambah alamat dulu sebelum checkout');
            location.href = ROOT + 'pages/addresses.html';
            return;
          }

          const data = await api('/cart');
          const storeIds = [...new Set(data.items.map((i) => i.store_id))];

          // Simpan antrean toko ke sessionStorage
          sessionStorage.setItem('checkout_all_address_id', alamat.id);
          sessionStorage.setItem('checkout_all_store_ids', JSON.stringify(storeIds));
          sessionStorage.setItem('checkout_all_index', '0');

          // Redirect ke halaman checkout toko pertama
          location.href = `${ROOT}pages/checkout.html?store=${storeIds[0]}&checkoutAll=1`;
        } catch (err) {
          toast(err.message);
        }
      };
    }

  } catch (err) {
    isi.innerHTML = `<div class="cart-empty"><p>${esc(err.message)}</p></div>`;
  }
}

muat();