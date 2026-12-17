// THRIFTLY - offers.js : daftar tawaran milik buyer

const listOffers = document.getElementById('list-offers');

const OFFER_STATUS = {
  pending: 'Menunggu keputusan seller',
  accepted: 'Diterima',
  rejected: 'Ditolak',
  expired: 'Kedaluwarsa',
};

function formatTanggal(tanggal) {
  return new Date(tanggal).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function loadMyOffers() {
  if (!Auth.token) {
    listOffers.innerHTML = `
      <div class="kosong">
        <p>Masuk dulu untuk melihat tawaranmu.</p>
        <button class="btn" id="btn-masuk">Log in</button>
      </div>`;
    document.getElementById('btn-masuk').onclick = () => openAuth('login');
    return;
  }

  try {
    const offers = await api('/offers/mine');

    if (!offers.length) {
      listOffers.innerHTML = `
        <div class="kosong">
          <p>Belum ada tawaran.</p>
          <a class="btn" href="${ROOT}pages/products.html">Cari produk</a>
        </div>`;
      return;
    }

    listOffers.innerHTML = offers.map((offer) => `
      <article class="panel-card" style="margin-bottom:1rem;">
        <h3>${esc(offer.product_name)}</h3>
        <p class="muted">Toko: ${esc(offer.store_name)}</p>
        <p>Harga produk: <b>${rupiah(offer.product_price)}</b></p>
        <p>Tawaran kamu: <b>${rupiah(offer.offer_price)}</b></p>
        <p>Status: <span class="badge ${esc(offer.status)}">${OFFER_STATUS[offer.status] || esc(offer.status)}</span></p>
        <p class="muted">Dikirim: ${formatTanggal(offer.created_at)}</p>
      </article>
    `).join('');
  } catch (err) {
    listOffers.innerHTML = `<div class="kosong"><p>${esc(err.message)}</p></div>`;
  }
}

loadMyOffers();
