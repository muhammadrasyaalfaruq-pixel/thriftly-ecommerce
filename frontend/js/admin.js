// THRIFTLY - admin.js : dashboard admin

// renderPanel('admin', ...) hanya meloloskan akun dengan role admin
if (renderPanel('admin', 'dashboard')) {
  // Jumlah produk aktif dari API
  api('/products?limit=1')
    .then((d) => { document.getElementById('stat-produk').textContent = d.total; })
    .catch(() => {});

  // Pembayaran yang benar-benar punya bukti transfer dan perlu ditinjau
  api('/admin/payments/pending')
    .then((payments) => {
      document.getElementById('stat-pending-payment').textContent = payments.length;
    })
    .catch(() => { document.getElementById('stat-pending-payment').textContent = '–'; });
}