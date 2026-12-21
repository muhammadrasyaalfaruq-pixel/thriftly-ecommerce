// THRIFTLY - seller-offers.js : Kelola tawaran masuk bagi seller

if (renderPanel('seller', 'nego')) {
  let negoList = [];
  let isLoading = true;

  const elCount = document.getElementById('nego-pending-count');
  const elEmpty = document.getElementById('nego-empty');
  const elList = document.getElementById('list-nego');
  const elSkeleton = document.getElementById('nego-skeleton');

  async function loadNego() {
    try {
      isLoading = true;
      elSkeleton.style.display = 'block';
      elList.innerHTML = '';
      elEmpty.style.display = 'none';

      negoList = await api('/seller/offers');

      isLoading = false;
      elSkeleton.style.display = 'none';
      renderNego();
    } catch (err) {
      isLoading = false;
      elSkeleton.style.display = 'none';
      toast('Gagal memuat tawaran: ' + err.message);
    }
  }

  function statusBadge(status) {
    const map = {
      pending: 'seller-badge-pending',
      accepted: 'seller-badge-paid',
      rejected: 'seller-badge-rejected',
      shipped: 'seller-badge-shipped',
      delivered: 'seller-badge-delivered'
    };
    const cls = map[status] || 'seller-badge-pending';
    return `<span class="seller-badge ${cls}">${esc(status)}</span>`;
  }

  function renderNego() {
    const pending = negoList.filter((n) => n.status === 'pending').length;
    elCount.textContent = pending;

    if (!negoList.length) {
      elEmpty.style.display = 'block';
      return;
    }
    elEmpty.style.display = 'none';

    elList.innerHTML = negoList.map((n) => `
      <div class="nego-offer-card">
        <div class="nego-col nego-col-product" data-label="Produk">
          <div class="nego-product-title">${esc(n.product_name)}</div>
          <div class="nego-product-meta">#${esc(n.product_code || '-')}</div>
        </div>
        <div class="nego-col nego-col-asli" data-label="Harga Asli">${rupiah(n.product_price)}</div>
        <div class="nego-col nego-col-tawaran" data-label="Tawaran"><strong class="nego-offer-price">${rupiah(n.offer_price)}</strong></div>
        <div class="nego-col nego-col-pembeli" data-label="Pembeli">${esc(n.buyer_name)}</div>
        <div class="nego-col nego-col-status" data-label="Status">${statusBadge(n.status)}</div>
        <div class="nego-col nego-col-aksi" data-label="Aksi">
          ${n.status === 'pending'
            ? `
              <button class="nego-btn nego-btn-acc" onclick="putuskan(${n.id}, 'accept')">Terima</button>
              <button class="nego-btn nego-btn-rej" onclick="putuskan(${n.id}, 'reject')">Tolak</button>
            `
            : `<span class="nego-action-done">Selesai</span>`}
        </div>
      </div>
    `).join('');
  }

  window.putuskan = async (id, action) => {
    const teks = action === 'accept'
      ? 'Terima tawaran ini? Harga produk akan diperbarui.'
      : 'Tolak tawaran ini?';
    if (!confirm(teks)) return;

    try {
      const res = await api(`/seller/offers/${id}/decide`, {
        method: 'PATCH',
        body: { action }
      });
      toast(res.message || (action === 'accept' ? 'Tawaran diterima.' : 'Tawaran ditolak.'));
      loadNego();
    } catch (err) {
      toast(err.message || 'Gagal memproses tawaran.');
    }
  };

  loadNego();
}
