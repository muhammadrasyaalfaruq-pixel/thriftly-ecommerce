// THRIFTLY - checkout.js : halaman checkout satu toko (Premium UI)

const idToko = new URLSearchParams(location.search).get('store');
const isi = document.getElementById('isi');

function pesan(teks, tombol, tujuan) {
  isi.innerHTML = `
    <div class="checkout-empty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <h2>${teks}</h2>
      <a class="btn" href="${tujuan}">${tombol}</a>
    </div>`;
}

async function muat() {
  if (!Auth.token) {
    isi.innerHTML = `
      <div class="checkout-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
        <h2>Masuk dulu</h2>
        <p>Kamu perlu login untuk checkout. Setelah login, halaman akan refresh otomatis.</p>
        <button class="btn" id="btn-masuk">Log in</button>
      </div>`;
    document.getElementById('btn-masuk').onclick = () => openAuth('login');
    return;
  }
  if (!idToko) return pesan('Pilih toko dari keranjang dulu.', 'Ke keranjang', ROOT + 'pages/cart.html');

  try {
    const [co, alamat] = await Promise.all([api('/checkout/' + idToko), api('/addresses')]);
    if (!co.items.length) {
      return pesan('Tidak ada barang tersedia dari toko ini di keranjangmu.', 'Ke keranjang', ROOT + 'pages/cart.html');
    }
    tampil(co, alamat);
  } catch (err) {
    isi.innerHTML = `<div class="checkout-empty"><p>${esc(err.message)}</p></div>`;
  }
}

function tampil(co, alamat) {
  let kurirDipilih = co.couriers[0]?.kode || '';
  let alamatDipilih = (alamat.find((a) => a.is_default) || alamat[0] || {}).id || '';

  isi.innerHTML = `
    <div class="checkout-layout">
      <div class="checkout-main">
        <!-- Alamat Pengiriman -->
        <section class="checkout-section" id="section-alamat">
          <header class="checkout-section-title">
            <span>Alamat pengiriman</span>
            <a class="link" href="${ROOT}pages/addresses.html">Kelola alamat</a>
          </header>
          <div class="radio-group" id="alamat-group">
            ${alamat.length ? alamat.map((a) => `
              <label class="radio-card address-card ${a.id === alamatDipilih ? 'selected' : ''}" data-id="${a.id}">
                <input type="radio" name="alamat" value="${a.id}" ${a.id === alamatDipilih ? 'checked' : ''}>
                <div class="radio-indicator"></div>
                <div class="radio-card-content">
                  <div class="radio-card-title">
                    ${esc(a.recipient_name)}
                    ${a.is_default ? '<span class="address-badge">Utama</span>' : ''}
                  </div>
                  <div class="radio-card-subtitle">${esc(a.phone)} &middot; ${esc(a.street)}, ${esc(a.city)}, ${esc(a.province)} ${esc(a.postal_code)}</div>
                </div>
              </label>
            `).join('') : '<p class="muted" style="padding:8px 0">Kamu belum punya alamat pengiriman.</p>'}
          </div>
        </section>

        <!-- Pesanan -->
        <section class="checkout-section">
          <header class="checkout-section-title">
            <span>Pesanan dari ${esc(co.store.name)}</span>
          </header>
          <div class="checkout-items">
            ${co.items.map((i) => `
              <div class="checkout-item">
                <div class="checkout-item-image">
                  <img src="${esc(i.image || 'https://placehold.co/128x164?text=Thriftly')}" alt="${esc(i.name)}" loading="lazy">
                </div>
                <div class="checkout-item-info">
                  <div class="checkout-item-name">${esc(i.name)}</div>
                  <div class="checkout-item-meta">${esc(i.brand || 'Vintage')} &middot; ${esc(i.size || '-')} &middot; ${KONDISI[i.condition_label] || ''}</div>
                </div>
                <div class="checkout-item-price">${rupiah(i.price)}</div>
              </div>
            `).join('')}
          </div>
        </section>

        <!-- Kurir -->
        <section class="checkout-section">
          <header class="checkout-section-title"><span>Kurir</span></header>
          <div class="radio-group" id="kurir-group">
            ${co.couriers.map((k) => `
              <label class="radio-card courier-card ${k.kode === kurirDipilih ? 'selected' : ''}" data-kode="${k.kode}">
                <input type="radio" name="kurir" value="${k.kode}" ${k.kode === kurirDipilih ? 'checked' : ''}>
                <div class="radio-indicator"></div>
                <div class="radio-card-content">
                  <div class="radio-card-title">${esc(k.nama)}</div>
                  <div class="radio-card-subtitle">Estimasi ${k.etd || '2-3 hari'} &middot; Asuransi gratis</div>
                </div>
                <div class="radio-card-price">${rupiah(k.ongkir)}</div>
              </label>
            `).join('')}
          </div>
        </section>

        <!-- Pembayaran -->
        <section class="checkout-section">
          <header class="checkout-section-title"><span>Pembayaran</span></header>
          <div class="payment-info">
            <div class="payment-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="2" y1="14" x2="22" y2="14"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>
            </div>
            <div class="payment-text">
              <strong>Bayar di tempat (COD) / Transfer Bank / E-Wallet</strong>
              <p class="muted">Pembayaran diproses setelah pesanan dibuat. Status awal: <strong>Menunggu pembayaran</strong>. Barang langsung dikunci untukmu. Pesanan belum bayar bisa dibatalkan.</p>
            </div>
          </div>
        </section>
      </div>

      <aside class="checkout-sidebar">
        <div class="checkout-summary" id="checkout-summary"></div>
      </aside>
    </div>`;

  // Sinkronisasi radio cards
  function sinkron() {
    const k = co.couriers.find((x) => x.kode === kurirDipilih);
    const ongkir = k ? k.ongkir : 0;
    const total = co.subtotal + ongkir;

    document.getElementById('ongkir').textContent = rupiah(ongkir);
    document.getElementById('total').textContent = rupiah(total);

    // Update visual selected state
    document.querySelectorAll('#alamat-group .radio-card').forEach((l) => {
      const inp = l.querySelector('input');
      l.classList.toggle('selected', inp.checked);
    });
    document.querySelectorAll('#kurir-group .radio-card').forEach((l) => {
      const inp = l.querySelector('input');
      l.classList.toggle('selected', inp.checked);
    });
  }

  // Event delegation untuk radio cards
  isi.onchange = (e) => {
    if (e.target.name === 'kurir') kurirDipilih = e.target.value;
    if (e.target.name === 'alamat') alamatDipilih = Number(e.target.value);
    sinkron();
  };

  // Render summary sidebar
  const summaryEl = document.getElementById('checkout-summary');
  const firstCourier = co.couriers[0];
  const initialOngkir = firstCourier ? firstCourier.ongkir : 0;

  summaryEl.innerHTML = `
    <h3 class="checkout-summary-title">Ringkasan</h3>
    <div class="checkout-summary-rows">
      <div class="checkout-summary-row"><span>Subtotal (${co.items.length} barang)</span><span>${rupiah(co.subtotal)}</span></div>
      <div class="checkout-summary-row shipping"><span>Ongkir (${firstCourier?.nama || 'kurir'})</span><span id="ongkir">${rupiah(initialOngkir)}</span></div>
    </div>
    <div class="checkout-summary-divider"></div>
    <div class="checkout-summary-row total"><span>Total</span><span id="total">${rupiah(co.subtotal + initialOngkir)}</span></div>
    <p class="checkout-summary-note">Dengan memesan, kamu menyetujui <a href="#" style="color:var(--red)">Syarat & Ketentuan</a> dan <a href="#" style="color:var(--red)">Kebijakan Privasi</a>.</p>
    <button class="btn btn-place-order" id="btn-pesan" ${alamat.length ? '' : 'disabled'}>Buat pesanan</button>
  `;

  sinkron();

  // Tombol Buat Pesanan
  document.getElementById('btn-pesan').onclick = async (e) => {
    const tombol = e.target;
    if (tombol.disabled) return;
    tombol.disabled = true;
    tombol.textContent = 'Memproses...';

    try {
      const data = await api('/orders', {
        method: 'POST',
        body: { store_id: Number(idToko), address_id: alamatDipilih, courier: kurirDipilih },
      });

      isi.innerHTML = `
        <div class="checkout-success">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <h2>Pesanan berhasil dibuat</h2>
          <p class="muted">Kode pesanan</p>
          <div class="order-code">${esc(data.order.order_code)}</div>
          <p class="order-total">Total ${rupiah(data.order.total_price)} &middot; Status: Menunggu pembayaran</p>
          <div class="btn-group">
            <a class="btn" href="${ROOT}pages/orders.html">Lihat pesanan saya</a>
            <a class="btn btn-outline" href="${ROOT}index.html">Lanjut belanja</a>
          </div>
        </div>`;
    } catch (err) {
      toast(err.message);
      tombol.disabled = false;
      tombol.textContent = 'Buat pesanan';
    }
  };
}

muat();