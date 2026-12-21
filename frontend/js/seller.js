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
    const newOrders = orders.filter(o => o.status === 'pending_payment').length;

    // Penjualan bulan ini (total dari orders paid/shipped/delivered/completed bulan ini)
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
    document.getElementById('seller-new-orders').textContent = newOrders;

    // Produk terbaru (5 terakhir) — render card grid modern
    const skeletonProd = document.getElementById('seller-products-skeleton');
    const gridProd = document.getElementById('seller-products-grid');
    const recentProducts = products.slice(0, 5);
    if (skeletonProd) skeletonProd.style.display = 'none';
    if (gridProd) {
      if (!recentProducts.length) {
        gridProd.innerHTML = '<div class="seller-empty-state"><div class="seller-empty-icon">📦</div><h3>Belum ada produk</h3><p>Mulai pasang barang baru di toko kamu.</p><a href="./product-form.html" class="seller-empty-link">Tambah produk <span aria-hidden="true">↗</span></a></div>';
      } else {
        gridProd.innerHTML = recentProducts.map(p => `
          <article class="seller-product-card">
            <div class="seller-product-media">
              <img src="${esc(p.image_url || 'https://placehold.co/80x80?text=Thriftly')}" alt="${esc(p.name)}" class="seller-product-img">
            </div>
            <div class="seller-product-body">
              <h3 class="seller-product-name">${esc(p.name)}</h3>
              <div class="seller-product-meta">${rupiah(p.price)} · Stok ${p.stock || 0}</div>
              <span class="seller-product-status ${p.status === 'active' ? 'seller-product-status-active' : 'seller-product-status-sold'}">${p.status === 'active' ? 'Aktif' : 'Habis'}</span>
            </div>
          </article>
        `).join('');
      }
    }

    // Pesanan terbaru (5 terakhir)
    const skeletonOrd = document.getElementById('seller-orders-skeleton');
    const ordersBox = document.getElementById('seller-recent-orders');
    const recentOrders = orders.slice(0, 5);
    if (skeletonOrd) skeletonOrd.style.display = 'none';
    if (ordersBox) {
      if (!recentOrders.length) {
        ordersBox.innerHTML = '<div class="seller-empty-state"><div class="seller-empty-icon">📭</div><h3>Belum ada pesanan</h3><p>Pesanan masuk akan muncul di sini.</p></div>';
      } else {
        ordersBox.innerHTML = recentOrders.map(o => `
          <article class="seller-order-item">
            <div class="seller-order-info">
              <div class="seller-order-code">#${o.order_code || o.id}</div>
              <div class="seller-order-buyer">${esc(o.buyer_name)}</div>
            </div>
            <div class="seller-order-total">${rupiah(o.total_price)}</div>
            <div class="seller-order-status">
              <span class="seller-badge seller-badge-${o.status === 'pending_payment' ? 'pending' : o.status === 'paid' ? 'paid' : 'shipped'}">${statusLabel(o.status)}</span>
            </div>
            ${o.status === 'paid' ? `<a href="./orders.html" class="seller-order-action">Kirim <span aria-hidden>→</span></a>` : ''}
          </article>
        `).join('');
      }
    }
  } catch (err) {
    console.error('Gagal muat dashboard seller:', err);
    document.getElementById('seller-sales-total').textContent = 'Error';
    document.getElementById('seller-active-products').textContent = 'Error';
    document.getElementById('seller-needs-shipping').textContent = 'Error';
    document.getElementById('seller-new-orders').textContent = 'Error';
    const tbody = document.querySelector('#seller-products-table tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" class="seller-table-message" style="color:var(--red);">Gagal memuat produk</td></tr>';
  }
}

function statusLabel(status) {
  const map = {
    pending_payment: 'Menunggu Bayar',
    paid: 'Dibayar',
    shipped: 'Dikirim',
    delivered: 'Diterima',
    completed: 'Selesai',
    cancelled: 'Dibatalkan'
  };
  return map[status] || status;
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
  const elList = document.getElementById('seller-orders-list');
  const elEmpty = document.getElementById('orders-empty');
  const elCount = document.getElementById('orders-pending-count');
  const elSkeleton = document.getElementById('orders-skeleton');
  try {
    const orders = await api('/seller/orders');
    if (elSkeleton) elSkeleton.style.display = 'none';

    const pending = orders.filter(o => o.status === 'pending_payment').length;
    if (elCount) elCount.textContent = pending;

    if (!orders.length) {
      if (elEmpty) elEmpty.style.display = 'block';
      return;
    }
    if (elEmpty) elEmpty.style.display = 'none';

    elList.innerHTML = orders.map((o) => `
      <article class="seller-order-card">
        <div class="seller-order-cell">
          <div class="seller-order-label">Pesanan</div>
          <div class="seller-order-code">#${esc(o.order_code || o.id)}</div>
        </div>
        <div class="seller-order-cell seller-order-cell-status">
          <div class="seller-order-label">Status</div>
          <span class="seller-badge seller-badge-${o.status === 'pending_payment' ? 'pending' : o.status === 'paid' ? 'paid' : o.status === 'shipped' ? 'shipped' : 'delivered'}">${statusLabel(o.status)}</span>
        </div>
        <div class="seller-order-cell">
          <div class="seller-order-label">Pembeli</div>
          <div class="seller-order-value">${esc(o.buyer_name)}</div>
        </div>
        <div class="seller-order-cell">
          <div class="seller-order-label">Total</div>
          <div class="seller-order-value seller-order-total">${rupiah(o.total_price)}</div>
        </div>
        <div class="seller-order-cell seller-order-cell-aksi">
          <div class="seller-order-label">Resi</div>
          <input class="seller-resi-input" id="resi-${o.id}" placeholder="Nomor resi" value="${esc(o.tracking_number || '')}">
          <button class="seller-btn-resi" onclick="updateResi(${o.id})" ${o.status === 'pending_payment' ? 'disabled' : ''}>Simpan & Kirim</button>
        </div>
      </article>
    `).join('');
  } catch (err) {
    if (elSkeleton) elSkeleton.style.display = 'none';
    toast('Gagal memuat pesanan: ' + err.message);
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
