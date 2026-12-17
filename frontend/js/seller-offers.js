// THRIFTLY - seller-offers.js : Kelola tawaran masuk bagi seller

if (renderPanel('seller', 'nego')) {
  let negoList = [];

  async function loadNego() {
    try {
      negoList = await api('/seller/offers');
      renderNego();
    } catch (err) {
      toast('Gagal memuat tawaran: ' + err.message);
    }
  }

  function renderNego() {
    const box = document.getElementById('list-nego');
    if (!negoList.length) {
      box.innerHTML = '<p class="muted">Belum ada tawaran masuk.</p>';
      return;
    }

    box.innerHTML = negoList.map((n) => `
      <div class="offer-card">
        <div>Produk: <b>${esc(n.product_name)}</b></div>
        <div>Harga asli: ${rupiah(n.product_price)}</div>
        <div>Tawaran dari <b>${esc(n.buyer_name)}</b>: <b style="color:#2e7d32">${rupiah(n.offer_price)}</b></div>
        <div class="muted">Status: ${esc(n.status)}</div>
        ${n.status === 'pending' ? `
          <div class="offer-actions">
            <button class="btn btn-acc" onclick="putuskan(${n.id}, 'accept')">Terima</button>
            <button class="btn btn-rej" onclick="putuskan(${n.id}, 'reject')">Tolak</button>
          </div>
        ` : ''}
      </div>
    `).join('');
  }

  window.putuskan = async (id, action) => {
    const teks = action === 'accept' ? 'Terima tawaran ini? Harga produk akan berubah.' : 'Tolak tawaran ini?';
    if (!confirm(teks)) return;

    try {
      const res = await api(`/seller/offers/${id}/decide`, {
        method: 'PATCH',
        body: { action }
      });
      toast(res.message);
      loadNego();
    } catch (err) {
      toast(err.message);
    }
  };

  loadNego();
}