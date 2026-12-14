// THRIFTLY - admin-payments.js : Verifikasi pembayaran oleh admin (Dandi)

if (renderPanel('admin', 'pembayaran')) {
  let pendingList = [];

  async function loadPendingPayments() {
    try {
      pendingList = await api('/admin/payments/pending');
      renderTable();
    } catch (err) {
      toast('Gagal memuat data: ' + err.message);
    }
  }

  function renderTable() {
    const tbody = document.getElementById('tbl-body');
    if (pendingList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#999;">Tidak ada pembayaran yang menunggu konfirmasi</td></tr>';
      return;
    }

    tbody.innerHTML = pendingList.map(p => `
      <tr>
        <td>#${p.payment_id}</td>
        <td><strong>${esc(p.order_code)}</strong></td>
        <td>${esc(p.buyer_name)}</td>
        <td>${esc(p.store_name)}</td>
        <td>${rupiah(p.amount)}</td>
        <td>
          ${p.proof_image ? `<a href="${ROOT}${p.proof_image.replace(/^\//, '')}" target="_blank"><img src="${ROOT}${p.proof_image.replace(/^\//, '')}" class="proof-img" alt="Bukti transfer"></a>` : '<span class="muted">Tidak ada foto</span>'}
        </td>
        <td>
          <div class="aksi-btn">
            <button class="btn btn-approve" onclick="verifyPayment(${p.payment_id}, 'approve')">Setujui</button>
            <button class="btn btn-reject" onclick="verifyPayment(${p.payment_id}, 'reject')">Tolak</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  window.verifyPayment = async function(paymentId, action) {
    const pesan = action === 'approve'
      ? 'Setujui pembayaran ini? Pesanan akan berubah menjadi Paid.'
      : 'Tolak pembayaran ini? Pembeli harus mengunggah ulang bukti.';

    if (!confirm(pesan)) return;

    try {
      const res = await api(`/admin/payments/${paymentId}/verify`, {
        method: 'PATCH',
        body: { action }
      });
      toast(res.message);
      loadPendingPayments();
    } catch (err) {
      toast('Error: ' + err.message);
    }
  };

  loadPendingPayments();
}
