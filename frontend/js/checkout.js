// THRIFTLY - checkout.js : halaman checkout satu toko (Premium UI)

const idToko = new URLSearchParams(location.search).get('store');
const isi = document.getElementById('isi');

// Payment method helpers
function getPaymentIcon(method) {
  switch (method) {
    case 'qris':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6" y="6" width="5" height="5" rx="1"/><rect x="13" y="6" width="5" height="5" rx="1"/><rect x="6" y="13" width="5" height="5" rx="1"/><rect x="13" y="13" width="5" height="5" rx="1"/></svg>';
    case 'va':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="7" y1="14" x2="7.01" y2="14"/><line x1="11" y1="14" x2="11.01" y2="14"/><line x1="15" y1="14" x2="15.01" y2="14"/></svg>';
    case 'ewallet':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
    case 'cod':
    default:
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M12 6v6l4 4"/></svg>';
  }
}

function getPaymentLabel(method) {
  switch (method) {
    case 'qris': return 'QRIS';
    case 'va': return 'Virtual Account';
    case 'ewallet': return 'E-Wallet';
    case 'cod':
    default: return 'Bayar di Tempat (COD)';
  }
}

function getPaymentSubtitle(method) {
  switch (method) {
    case 'qris': return 'Scan QR dengan aplikasi e-wallet/banking';
    case 'va': return 'Transfer via BCA, BNI, BRI, Mandiri, Permata';
    case 'ewallet': return 'GoPay, ShopeePay, OVO, Dana, LinkAja';
    case 'cod':
    default: return 'Bayar saat barang sampai ke tanganmu';
  }
}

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
  let paymentMethod = 'cod'; // default payment method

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
          <header class="checkout-section-title"><span>Metode Pembayaran</span></header>
          <div class="payment-method-summary" id="payment-summary">
            <div class="payment-method-display ${paymentMethod}" data-method="${paymentMethod}">
              <div class="payment-display-icon">
                ${getPaymentIcon(paymentMethod)}
              </div>
              <div class="payment-display-info">
                <strong>${getPaymentLabel(paymentMethod)}</strong>
                <span class="muted">${getPaymentSubtitle(paymentMethod)}</span>
              </div>
            </div>
            <button class="btn btn-outline btn-block" id="btn-pilih-bayar">Pilih Pembayaran</button>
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
    // Update payment display
    updatePaymentDisplay();
  }

  function updatePaymentDisplay() {
    const display = document.querySelector('.payment-method-display');
    if (display) {
      display.className = 'payment-method-display ' + paymentMethod;
      display.dataset.method = paymentMethod;
      display.innerHTML = `
        <div class="payment-display-icon">
          ${getPaymentIcon(paymentMethod)}
        </div>
        <div class="payment-display-info">
          <strong>${getPaymentLabel(paymentMethod)}</strong>
          <span class="muted">${getPaymentSubtitle(paymentMethod)}</span>
        </div>
      `;
    }
  }

  // Event delegation untuk radio cards
  isi.onchange = (e) => {
    if (e.target.name === 'kurir') kurirDipilih = e.target.value;
    if (e.target.name === 'alamat') alamatDipilih = Number(e.target.value);
    sinkron();
  };

  // Payment method modal
  document.getElementById('btn-pilih-bayar').onclick = () => openPaymentModal();

  function openPaymentModal() {
    const modal = document.createElement('div');
    modal.className = 'overlay';
    modal.innerHTML = `
      <div class="modal modal-payment" role="dialog" aria-modal="true">
        <button class="close" aria-label="Tutup">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <div class="modal-header">
          <h2>Pilih Metode Pembayaran</h2>
          <p class="sub">Pilih cara bayar yang paling nyaman buat kamu</p>
        </div>
        <div class="payment-modal-options">
          <label class="payment-modal-card ${paymentMethod === 'qris' ? 'selected' : ''}" data-method="qris">
            <input type="radio" name="modal-payment" value="qris" ${paymentMethod === 'qris' ? 'checked' : ''}>
            <div class="payment-modal-icon qris-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="6" y="6" width="5" height="5" rx="1"/><rect x="13" y="6" width="5" height="5" rx="1"/><rect x="6" y="13" width="5" height="5" rx="1"/><rect x="13" y="13" width="5" height="5" rx="1"/></svg>
            </div>
            <div class="payment-modal-info">
              <strong>QRIS</strong>
              <span>Scan QR dengan aplikasi e-wallet/banking</span>
            </div>
          </label>
          <label class="payment-modal-card ${paymentMethod === 'va' ? 'selected' : ''}" data-method="va">
            <input type="radio" name="modal-payment" value="va" ${paymentMethod === 'va' ? 'checked' : ''}>
            <div class="payment-modal-icon va-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="7" y1="14" x2="7.01" y2="14"/><line x1="11" y1="14" x2="11.01" y2="14"/><line x1="15" y1="14" x2="15.01" y2="14"/></svg>
            </div>
            <div class="payment-modal-info">
              <strong>Virtual Account</strong>
              <span>Transfer via BCA, BNI, BRI, Mandiri, Permata</span>
            </div>
          </label>
          <label class="payment-modal-card ${paymentMethod === 'ewallet' ? 'selected' : ''}" data-method="ewallet">
            <input type="radio" name="modal-payment" value="ewallet" ${paymentMethod === 'ewallet' ? 'checked' : ''}>
            <div class="payment-modal-icon ewallet-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>
            </div>
            <div class="payment-modal-info">
              <strong>E-Wallet</strong>
              <span>GoPay, ShopeePay, OVO, Dana, LinkAja</span>
            </div>
          </label>
          <label class="payment-modal-card ${paymentMethod === 'cod' ? 'selected' : ''}" data-method="cod">
            <input type="radio" name="modal-payment" value="cod" ${paymentMethod === 'cod' ? 'checked' : ''}>
            <div class="payment-modal-icon cod-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M12 6v6l4 4"/></svg>
            </div>
            <div class="payment-modal-info">
              <strong>Bayar di Tempat (COD)</strong>
              <span>Bayar saat barang sampai ke tanganmu</span>
            </div>
          </label>
        </div>
        <button class="btn btn-block" id="btn-konfirm-bayar">Konfirmasi</button>
      </div>`;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('.close').onclick = close;
    modal.onclick = (e) => { if (e.target === modal) close(); };

    // Handle selection in modal
    modal.querySelectorAll('.payment-modal-card').forEach(card => {
      card.onclick = () => {
        modal.querySelectorAll('.payment-modal-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        card.querySelector('input').checked = true;
      };
    });

    modal.querySelector('#btn-konfirm-bayar').onclick = () => {
      const selected = modal.querySelector('input[name="modal-payment"]:checked');
      if (selected) {
        paymentMethod = selected.value;
        updatePaymentDisplay();
        close();
      }
    };
  }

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
        body: { store_id: Number(idToko), address_id: alamatDipilih, courier: kurirDipilih, payment_method: paymentMethod },
      });

      // Jika ini bagian dari "Checkout semua" dan masih ada toko berikutnya
      const storeIds = JSON.parse(sessionStorage.getItem('checkout_all_store_ids') || '[]');
      const currentIndex = Number(sessionStorage.getItem('checkout_all_index') || '0');
      const isCheckoutAll = new URLSearchParams(location.search).get('checkoutAll') === '1';

      if (isCheckoutAll && storeIds.length > 1 && currentIndex < storeIds.length - 1) {
        // Lanjut ke checkout toko berikutnya
        sessionStorage.setItem('checkout_all_index', String(currentIndex + 1));
        const nextStore = storeIds[currentIndex + 1];
        location.href = `${ROOT}pages/checkout.html?store=${nextStore}&checkoutAll=1`;
        return;
      }

      // Bersihkan antrean checkout semua
      sessionStorage.removeItem('checkout_all_store_ids');
      sessionStorage.removeItem('checkout_all_index');
      sessionStorage.removeItem('checkout_all_address_id');

      // Redirect ke halaman payment/proof upload berdasarkan payment method
      if (paymentMethod === 'cod') {
        // COD: langsung ke order detail
        location.href = `${ROOT}pages/order-detail.html?id=${data.order.id}&success=1`;
      } else {
        // Simpan order_id supaya payment.html masih tahu pesanan mana kalau
        // Midtrans redirect kembali tanpa parameter URL.
        sessionStorage.setItem('pending_order_id', data.order.id);
        sessionStorage.setItem('pending_order_code', data.order.order_code);
        sessionStorage.setItem('pending_order_method', paymentMethod);
        sessionStorage.setItem('pending_order_token', data.snap_token || '');

        if (data.redirect_url) {
          // Midtrans: redirect langsung ke halaman pembayaran Midtrans (Snap redirect)
          location.href = data.redirect_url;
        } else {
          // Fallback ke halaman payment lokal
          location.href = `${ROOT}pages/payment.html?order_id=${data.order.id}&method=${paymentMethod}&snap_token=${data.snap_token || ''}`;
        }
      }
    } catch (err) {
      toast(err.message);
      tombol.disabled = false;
      tombol.textContent = 'Buat pesanan';
    }
  };
}

muat();