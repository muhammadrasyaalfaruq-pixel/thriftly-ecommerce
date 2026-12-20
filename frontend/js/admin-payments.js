// THRIFTLY - admin-payments.js : Verifikasi pembayaran oleh admin (Dandi)
// UI/UX premium: loading state, empty state, konfirmasi aksi, toast feedback

if (renderPanel('admin', 'pembayaran')) {
  let pendingList = [];
  let isLoading = true;

  const els = {
    body: document.getElementById('pay-body'),
    empty: document.getElementById('pay-empty'),
    list: document.getElementById('pay-list'),
    stat: document.getElementById('stat-pending-count'),
    toast: document.getElementById('pay-toast'),
    skeleton: document.getElementById('pay-skeleton'),
  };

  async function loadPendingPayments() {
    isLoading = true;
    els.skeleton.style.display = 'block';
    els.list.style.display = 'none';
    els.empty.style.display = 'none';

    try {
      pendingList = await api('/admin/payments/pending');
      isLoading = false;
      render();
    } catch (err) {
      isLoading = false;
      els.skeleton.style.display = 'none';
      els.body.innerHTML = `
        <div class="pay-error">
          <p>Gagal memuat data pembayaran</p>
          <button class="pay-retry" onclick="loadPendingPayments()">Coba lagi</button>
        </div>`;
      els.list.style.display = 'block';
      toast('Gagal memuat data: ' + err.message);
    }
  }

  function formatDate(iso) {
    if (!iso) return '–';
    const d = new Date(iso);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function render() {
    els.skeleton.style.display = 'none';

    if (pendingList.length === 0) {
      els.list.style.display = 'none';
      els.empty.style.display = 'block';
      els.stat.textContent = '0';
      return;
    }

    els.empty.style.display = 'none';
    els.list.style.display = 'block';
    els.stat.textContent = pendingList.length;

    els.body.innerHTML = pendingList.map(p => `
      <article class="pay-item" data-id="${p.payment_id}">
        <div class="pay-item-head">
          <div class="pay-item-meta">
            <div class="pay-item-id">#${p.payment_id}</div>
            <div class="pay-item-order"><strong>${esc(p.order_code)}</strong> · ${formatDate(p.paid_at)}</div>
          </div>
          <div class="pay-item-badge pay-badge-pending">Menunggu</div>
        </div>

        <div class="pay-item-row">
          <div class="pay-item-field">
            <span class="pay-field-label">Pembeli</span>
            <div class="pay-field-value">${esc(p.buyer_name)}</div>
          </div>
          <div class="pay-item-field">
            <span class="pay-field-label">Toko</span>
            <div class="pay-field-value">${esc(p.store_name)}</div>
          </div>
          <div class="pay-item-field">
            <span class="pay-field-label">Metode</span>
            <div class="pay-field-value pay-method">${methodLabel(p.method)}</div>
          </div>
          <div class="pay-item-field">
            <span class="pay-field-label">Total</span>
            <div class="pay-field-value pay-total">${rupiah(p.amount)}</div>
          </div>
        </div>

        <div class="pay-item-proof">
          <span class="pay-field-label">Bukti Transfer</span>
          <div class="pay-proof-wrap">
            ${p.proof_image
              ? `<a href="${ROOT}${p.proof_image.replace(/^\//, '')}" target="_blank" class="pay-proof-link">
                   <img src="${ROOT}${p.proof_image.replace(/^\//, '')}" alt="Bukti transfer" class="pay-proof-img" loading="lazy">
                   <span class="pay-proof-overlay">Lihat bukti</span>
                 </a>`
              : `<div class="pay-proof-empty">Tidak ada foto</div>`}
          </div>
        </div>

        <div class="pay-item-actions">
          <button class="pay-btn pay-btn-approve" onclick="window.verifyPayment(${p.payment_id}, 'approve')">Setujui</button>
          <button class="pay-btn pay-btn-reject" onclick="window.verifyPayment(${p.payment_id}, 'reject')">Tolak</button>
        </div>
      </article>
    `).join('');
  }

  function methodLabel(m) {
    const map = { qris: 'QRIS', va: 'Virtual Account', ewallet: 'E-Wallet', cod: 'COD', midtrans: 'Midtrans' };
    return map[m] || m;
  }

  window.verifyPayment = async function(paymentId, action) {
    const item = document.querySelector(`.pay-item[data-id="${paymentId}"]`);
    const approveBtn = item ? item.querySelector('.pay-btn-approve') : null;
    const rejectBtn = item ? item.querySelector('.pay-btn-reject') : null;

    const pesan = action === 'approve'
      ? 'Setujui pembayaran ini? Pesanan akan berubah menjadi Paid.'
      : 'Tolak pembayaran ini? Pembeli harus mengunggah ulang bukti.';

    if (!confirm(pesan)) return;

    // Disable tombol saat proses
    if (approveBtn) approveBtn.disabled = true;
    if (rejectBtn) rejectBtn.disabled = true;

    try {
      const res = await api(`/admin/payments/${paymentId}/verify`, {
        method: 'PATCH',
        body: { action }
      });

      // Animasi item tersembunyi
      if (item) {
        item.style.opacity = '0';
        item.style.transform = 'translateX(20px)';
        setTimeout(() => {
          loadPendingPayments();
          showToast(action === 'approve' ? 'Pembayaran disetujui' : 'Pembayaran ditolak', action === 'approve' ? 'success' : 'info');
        }, 200);
      } else {
        toast(res.message);
        loadPendingPayments();
      }
    } catch (err) {
      if (approveBtn) approveBtn.disabled = false;
      if (rejectBtn) rejectBtn.disabled = false;
      toast('Gagal: ' + err.message);
    }
  };

  function showToast(msg, type) {
    const t = els.toast;
    t.textContent = msg;
    t.className = 'pay-toast show ' + (type || '');
    setTimeout(() => { t.classList.remove('show'); }, 2500);
  }

  loadPendingPayments();
}
