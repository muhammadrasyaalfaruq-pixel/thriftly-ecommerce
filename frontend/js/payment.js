// THRIFTLY - payment.js : Halaman pembayaran / upload bukti

(async () => {
  // Ambil order ID dari URL (?orderId=123)
  const urlParams = new URLSearchParams(location.search);
  const orderId = urlParams.get('orderId');

  if (!orderId) {
    document.getElementById('order-info').innerHTML = '<p style="color: red;">Order ID tidak ditemukan di URL. Gunakan: payment.html?orderId=1</p>';
    return;
  }

  // Muat info order dari API
  try {
    const order = await api(`/orders/${orderId}`);
    document.getElementById('order-code').textContent = order.order_code;
    document.getElementById('order-total').textContent = rupiah(order.total_price);
    
    // Update status tampilan
    if (order.status === 'paid') {
      document.getElementById('order-status').className = 'status paid';
      document.getElementById('order-status').textContent = 'Sudah Dibayar ✓';
    }
  } catch (err) {
    document.getElementById('order-info').innerHTML = `<p style="color: red;">${err.message}</p>`;
  }

  // Handle form upload
  document.getElementById('form-payment').onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('form-error');
    errEl.textContent = '';

    const fileInput = document.getElementById('proof');
    const file = fileInput.files[0];

    if (!file) {
      errEl.textContent = 'Pilih file gambar dulu';
      return;
    }

    // Buat FormData untuk multipart
    const formData = new FormData();
    formData.append('proof', file);

    try {
      const headers = { Authorization: 'Bearer ' + Auth.token };
      const res = await fetch(API + `/orders/${orderId}/payment`, {
        method: 'POST',
        headers,
        body: formData
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || 'Upload gagal');

      toast(data.message);
      // Bukti sudah diterima, tetapi admin masih perlu memverifikasinya.
      document.getElementById('order-status').className = 'status pending';
      document.getElementById('order-status').textContent = 'Menunggu Konfirmasi Admin';
      // Disable form
      document.getElementById('proof').disabled = true;
      document.querySelector('.btn-upload').disabled = true;
    } catch (err) {
      errEl.textContent = err.message;
    }
  };

  // Handle tombol Midtrans Snap Popup
  const btnMidtrans = document.getElementById('btn-midtrans');
  if (btnMidtrans) {
    btnMidtrans.onclick = async () => {
      try {
        const data = await api(`/orders/${orderId}/midtrans-token`);
        if (!data.token) throw new Error('Token Midtrans tidak didapatkan');

        // Buka Snap Popup Midtrans
        window.snap.pay(data.token, {
          onSuccess: function (result) {
            toast('Pembayaran Midtrans berhasil!');
            location.reload();
          },
          onPending: function (result) {
            toast('Menunggu pembayaran Midtrans selesai.');
            location.reload();
          },
          onError: function (result) {
            toast('Pembayaran Midtrans gagal.');
          },
          onClose: function () {
            toast('Popup pembayaran ditutup.');
          }
        });
      } catch (err) {
        toast('Gagal memproses Midtrans: ' + err.message);
      }
    };
  }
})();