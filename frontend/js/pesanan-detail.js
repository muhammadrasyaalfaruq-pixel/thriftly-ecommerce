// THRIFTLY - pesanan-detail.js : detail satu pesanan (Premium UI)

const STATUS = {
  pending_payment: 'Menunggu pembayaran',
  paid: 'Sudah dibayar',
  shipped: 'Dikirim',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

const idPesanan = new URLSearchParams(location.search).get('id');
const isi = document.getElementById('isi');
const tanggal = (t) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function muat() {
  if (!Auth.token) {
    isi.innerHTML = `
      <div class="checkout-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
        <h2>Masuk dulu</h2>
        <p>Kamu perlu login untuk melihat detail pesanan.</p>
        <button class="btn" id="btn-masuk">Log in</button>
      </div>`;
    document.getElementById('btn-masuk').onclick = () => openAuth('login');
    return;
  }

  if (!idPesanan) {
    isi.innerHTML = `<div class="checkout-empty"><h2>Pesanan tidak ditemukan</h2><a class="btn" href="${ROOT}pages/orders.html">Lihat pesanan saya</a></div>`;
    return;
  }

  try {
    // Midtrans tidak bisa kirim webhook ke localhost. Tanya status langsung
    // saat pembeli kembali dari halaman bayar, lalu muat ulang detailnya.
    if (sessionStorage.getItem('midtrans_sync_' + idPesanan)) {
      sessionStorage.removeItem('midtrans_sync_' + idPesanan);
      try { await api('/orders/' + idPesanan + '/midtrans-check'); } catch (e) { /* tetap tampilkan detail */ }
    }
    const o = await api('/orders/' + idPesanan);
    document.title = `${o.order_code} - Detail Pesanan`;
    renderDetail(o);
  } catch (err) {
    isi.innerHTML = `<div class="checkout-empty"><p>${esc(err.message)}</p><a class="btn" href="${ROOT}pages/orders.html">Kembali ke pesanan</a></div>`;
  }
}

function blokPembayaran(o) {
  const bayar = o.payment;
  if (!bayar) return '';

  if (bayar.proof_image && o.status === 'pending_payment') {
    return `
      <div class="proof-state waiting">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
        <div>
          <strong>Bukti terkirim</strong>
          <p>Admin akan mengonfirmasi pembayaranmu dalam 1×24 jam.</p>
        </div>
      </div>`;
  }

  if (o.status === 'paid') {
    return `
      <div class="proof-state success">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
        <div>
          <strong>Pembayaran berhasil</strong>
          <p>Pesananmu sudah dibayar. Menunggu penjual memproses.</p>
        </div>
      </div>`;
  }

  if (o.status !== 'pending_payment' || bayar.method === 'cod') return '';

  return `
    <div class="proof-upload" id="proof-upload">
      <h3>Upload bukti pembayaran</h3>
      <p class="muted">Sudah bayar di Midtrans? Kirim screenshot bukti biar admin bisa konfirmasi.</p>
      <label class="proof-drop" id="proof-drop">
        <input type="file" id="proof-file" accept="image/*">
        <div class="proof-drop-content">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <span>Drag &amp; drop atau klik untuk pilih foto</span>
          <small>JPG atau PNG, maksimal 5MB</small>
        </div>
        <div class="proof-preview" hidden></div>
      </label>
      <button class="btn btn-primary" id="proof-kirim" disabled>Kirim bukti</button>
    </div>`;
}

function pasangUpload(o) {
  const input = document.getElementById('proof-file');
  const drop = document.getElementById('proof-drop');
  const kirim = document.getElementById('proof-kirim');
  if (!input || !drop || !kirim) return;

  let file = null;

  const tampil = (f) => {
    if (!f.type.startsWith('image/')) return toast('File harus berupa gambar (JPG/PNG)');
    if (f.size > 5 * 1024 * 1024) return toast('Ukuran file maksimal 5MB');
    file = f;
    const preview = drop.querySelector('.proof-preview');
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.innerHTML = `<img src="${e.target.result}" alt="Pratinjau bukti"><span>${esc(f.name)} · ${(f.size / 1024).toFixed(0)} KB</span>`;
      preview.hidden = false;
      drop.querySelector('.proof-drop-content').hidden = true;
    };
    reader.readAsDataURL(f);
    kirim.disabled = false;
  };

  input.onchange = () => { if (input.files[0]) tampil(input.files[0]); };
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    if (e.dataTransfer.files[0]) tampil(e.dataTransfer.files[0]);
  });

  kirim.onclick = async () => {
    if (!file) return;
    kirim.disabled = true;
    kirim.textContent = 'Mengirim...';
    try {
      const fd = new FormData();
      fd.append('proof', file);
      const data = await api('/orders/' + o.id + '/payment', { method: 'POST', body: fd });
      toast(data.message);
      muat();
    } catch (err) {
      toast(err.message);
      kirim.disabled = false;
      kirim.textContent = 'Kirim bukti';
    }
  };
}

function renderDetail(o) {
  const bisaBatal = o.status === 'pending_payment';

  isi.innerHTML = `
    <header class="page-header" style="margin-top:24px">
      <div>
        <p class="seller-eyebrow">Pesanan</p>
        <h1 class="page-title">${esc(o.order_code)}</h1>
        <p class="muted">${tanggal(o.created_at)} &middot; Terjual oleh <a href="${ROOT}pages/store.html?slug=${esc(o.store_slug)}" style="color:var(--ink);font-weight:600">${esc(o.store_name)}</a></p>
      </div>
      <span class="badge ${esc(o.status)}">${STATUS[o.status] || esc(o.status)}</span>
    </header>

    <div class="checkout-layout">
      <div class="checkout-main">
        <!-- Item List -->
        <section class="checkout-section">
          <header class="checkout-section-title"><span>Daftar Barang</span></header>
          <div class="checkout-items">
            ${o.items.map((i) => `
              <div class="checkout-item">
                <div class="checkout-item-image">
                  <img src="${esc(i.image || 'https://placehold.co/128x164?text=Thriftly')}" alt="${esc(i.name)}">
                </div>
                <div class="checkout-item-info">
                  <a href="${ROOT}pages/product-detail.html?id=${i.product_id}" class="checkout-item-name">${esc(i.name)}</a>
                  <div class="checkout-item-meta">${esc(i.brand || 'Vintage')} &middot; ${esc(i.size || '-')} &middot; ${KONDISI[i.condition_label] || ''}</div>
                </div>
                <div class="checkout-item-price">${rupiah(i.price)}</div>
              </div>`).join('')}
          </div>
        </section>

        <!-- Shipping Info -->
        <section class="checkout-section">
          <header class="checkout-section-title"><span>Informasi Pengiriman</span></header>
          <div class="radio-card selected" style="cursor:default">
            <div class="radio-indicator" style="border-color:var(--ink)"><div style="width:10px;height:10px;border-radius:50%;background:var(--ink)"></div></div>
            <div class="radio-card-content">
              <div class="radio-card-title">${esc(o.recipient_name)} <span class="muted" style="font-weight:400;margin-left:8px">${esc(o.phone)}</span></div>
              <div class="radio-card-subtitle">${esc(o.street)}, ${esc(o.city)}, ${esc(o.province)} ${esc(o.postal_code)}</div>
              <div class="radio-card-price" style="margin-top:12px;display:flex;align-items:center;gap:12px">
                <span style="font-size:12px;color:var(--muted)">Kurir:</span> ${esc(o.courier || '-')}
                ${o.tracking_number ? `<span style="font-size:12px;color:var(--muted);margin-left:12px">Resi:</span> <span style="background:var(--soft);padding:2px 8px;border-radius:4px">${esc(o.tracking_number)}</span>` : ''}
              </div>
            </div>
          </div>
        </section>

        <!-- Payment Info -->
        <section class="checkout-section">
          <header class="checkout-section-title"><span>Informasi Pembayaran</span></header>
          <div class="payment-info">
            <div class="payment-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <div class="payment-text">
              ${o.payment
                ? `<strong>${esc(o.payment.method)}</strong><p class="muted">Status: <strong>${esc(o.payment.status)}</strong></p>`
                : o.status === 'cancelled' ? '<p class="muted">Pesanan dibatalkan.</p>' : '<p class="muted">Belum ada pembayaran terkonfirmasi.</p>'}
            </div>
          </div>
          ${blokPembayaran(o)}
        </section>
      </div>

      <aside class="checkout-sidebar">
        <div class="checkout-summary">
          <h3 class="checkout-summary-title">Ringkasan Pesanan</h3>
          <div class="checkout-summary-rows">
            <div class="checkout-summary-row"><span>Subtotal (${o.items.length} barang)</span><span>${rupiah(o.subtotal)}</span></div>
            <div class="checkout-summary-row shipping"><span>Ongkos Kirim</span><span>${rupiah(o.shipping_cost)}</span></div>
          </div>
          <div class="checkout-summary-divider"></div>
          <div class="checkout-summary-row total"><span>Total Bayar</span><span>${rupiah(o.total_price)}</span></div>

          <div style="margin-top:24px;display:flex;flex-direction:column;gap:10px">
            ${bisaBatal ? `<button class="btn btn-outline" id="btn-batal" style="color:var(--red);border-color:var(--red)">Batalkan Pesanan</button>` : ''}
            <a class="btn btn-primary" href="${ROOT}pages/orders.html">Daftar Pesanan Saya</a>
            <a class="btn btn-ghost" href="${ROOT}index.html">Lanjut Belanja</a>
          </div>
        </div>
      </aside>
    </div>`;

  pasangUpload(o);

  const btnBatal = document.getElementById('btn-batal');
  if (btnBatal) {
    btnBatal.onclick = async () => {
      if (!confirm('Batalkan pesanan ini? Stok barang akan dikembalikan ke toko.')) return;
      try {
        const data = await api(`/orders/${o.id}/cancel`, { method: 'POST' });
        toast(data.message);
        muat();
      } catch (err) { toast(err.message); }
    };
  }
}

muat();