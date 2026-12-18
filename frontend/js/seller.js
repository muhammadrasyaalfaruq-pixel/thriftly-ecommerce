// THRIFTLY - seller.js : dashboard penjual, form produk, dan pesanan

const halaman = document.body.dataset.halaman;

if (renderPanel('seller', halaman)) {
  if (halaman === 'dashboard') {
    document.getElementById('sapa').textContent = 'Halo, ' + Auth.user.name.split(' ')[0];
    muatDashboardSeller();
  } else if (halaman === 'produk') {
    isiForm();
  } else if (halaman === 'pesanan') {
    muatPesananSeller();
  }
}

async function muatDashboardSeller() {
  try {
    // Ambil produk toko (ambil 5 terbaru untuk tabel, ambil semua untuk hitung aktif)
    const [productsRes, ordersRes] = await Promise.all([
      api('/seller/products'),
      api('/seller/orders')
    ]);

    const products = productsRes || [];
    const orders = ordersRes || [];

    // Hitung statistik
    const activeProducts = products.filter(p => p.status === 'active').length;
    const needsShipping = orders.filter(o => o.status === 'paid').length;

    // Penjualan bulan ini (total dari orders paid/shipped/delivered bulan ini)
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const salesThisMonth = orders
      .filter(o => {
        if (!o.created_at) return false;
        const d = new Date(o.created_at);
        return d >= startOfMonth && ['paid', 'shipped', 'delivered', 'completed'].includes(o.status);
      })
      .reduce((sum, o) => sum + (o.total_price || 0), 0);

    // Update statistik
    document.getElementById('seller-sales-total').textContent = rupiah(salesThisMonth);
    document.getElementById('seller-active-products').textContent = activeProducts;
    document.getElementById('seller-needs-shipping').textContent = needsShipping;

    // Produk terbaru (5 terakhir)
    const tbody = document.querySelector('#seller-products-table tbody');
    const recentProducts = products.slice(0, 5);
    if (tbody) {
      if (!recentProducts.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="seller-table-message">Belum ada produk. <a href="./product-form.html">Tambah produk</a>.</td></tr>';
      } else {
        tbody.innerHTML = recentProducts.map(p => `
          <tr>
            <td><span class="seller-product-mark">${esc(p.name?.charAt(0) || '?').toUpperCase()}</span><strong>${esc(p.name)}</strong></td>
            <td>${rupiah(p.price)}</td>
            <td>${p.stock || 0}</td>
            <td><span class="seller-status ${p.status === 'active' ? '' : 'seller-status-sold'}">${p.status === 'active' ? 'Aktif' : p.status}</span></td>
          </tr>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Gagal muat dashboard seller:', err);
    document.getElementById('seller-sales-total').textContent = 'Error';
    document.getElementById('seller-active-products').textContent = 'Error';
    document.getElementById('seller-needs-shipping').textContent = 'Error';
    const tbody = document.querySelector('#seller-products-table tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="seller-table-message" style="color:var(--red);">Gagal memuat produk</td></tr>';
  }
}

async function isiForm() {
  const form = document.getElementById('form-produk');
  try {
    const [kat, brand] = await Promise.all([api('/categories'), api('/brands')]);
    const induk = new Set(kat.map((k) => k.parent_id));
    document.getElementById('kategori').innerHTML = '<option value="">Pilih kategori</option>' +
      kat.filter((k) => !induk.has(k.id)).map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join('');
    document.getElementById('brand').innerHTML = '<option value="">Tanpa brand</option>' +
      brand.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
  } catch (err) {
    toast(err.message);
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const files = document.getElementById('images').files;
    const categoryId = form.elements.category_id.value;
    const data = new FormData(form);
    data.set('is_negotiable', form.elements.is_negotiable.checked ? '1' : '0');

    if (!categoryId) return toast('Pilih kategori produk terlebih dahulu');
    if (!files.length) return toast('Pilih minimal satu foto produk');
    if (files.length > 5) return toast('Maksimal 5 foto produk');

    try {
      const result = await api('/seller/products', { method: 'POST', body: data });
      toast(result.message || 'Produk berhasil ditambah');
      form.reset();
    } catch (err) {
      toast(err.message);
    }
  };
}

async function muatPesananSeller() {
  const box = document.getElementById('list-pesanan');
  try {
    const orders = await api('/seller/orders');
    if (!orders.length) {
      box.innerHTML = '<p class="tengah">Belum ada pesanan masuk.</p>';
      return;
    }
    box.innerHTML = orders.map((o) => `
      <div class="ord-card" style="margin-bottom:1rem; padding:1rem; border:1px solid #ddd; border-radius:8px;">
        <b>Pesanan #${o.id}</b> · ${esc(o.status)}<br>
        Pembeli: <b>${esc(o.buyer_name)}</b><br>
        Total: <b>${rupiah(o.total_price)}</b><br>
        Resi: <b>${esc(o.tracking_number || 'Belum diinput')}</b>
        <div style="margin-top:.75rem;display:flex;gap:.5rem;align-items:center;">
          <input class="field" id="resi-${o.id}" placeholder="Nomor resi" value="${esc(o.tracking_number || '')}">
          <button class="btn" onclick="updateResi(${o.id})">Simpan Resi & Kirim</button>
        </div>
      </div>`).join('');
  } catch (err) {
    box.innerHTML = `<p class="tengah" style="color:red">Gagal memuat pesanan: ${esc(err.message)}</p>`;
  }
}

async function updateResi(orderId) {
  const input = document.getElementById(`resi-${orderId}`);
  const trackingNumber = input.value.trim();
  if (!trackingNumber) return toast('Nomor resi wajib diisi');
  try {
    const result = await api(`/seller/orders/${orderId}/tracking`, {
      method: 'PATCH', body: { tracking_number: trackingNumber }
    });
    toast(result.message || 'Resi berhasil diperbarui');
    muatPesananSeller();
  } catch (err) {
    toast(err.message);
  }
}
