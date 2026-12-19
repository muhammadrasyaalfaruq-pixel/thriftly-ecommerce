// THRIFTLY - alamat.js : halaman alamat pengiriman (Premium UI)

const isi = document.getElementById('isi');
const modal = document.getElementById('modal-alamat');
const form = document.getElementById('form-alamat');
let editingId = null;

async function muat() {
  if (!Auth.token) {
    isi.innerHTML = `
      <div class="addresses-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
        <h2>Masuk dulu</h2>
        <p>Kamu perlu login untuk mengelola alamat pengiriman.</p>
        <button class="btn" id="btn-masuk">Log in</button>
      </div>`;
    document.getElementById('btn-masuk').onclick = () => openAuth('login');
    return;
  }

  try {
    const rows = await api('/addresses');
    renderAddresses(rows);
  } catch (err) {
    isi.innerHTML = `<div class="addresses-empty"><p>${esc(err.message)}</p></div>`;
  }
}

function renderAddresses(rows) {
  if (!rows.length) {
    isi.innerHTML = `
      <div class="addresses-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
        <h2>Belum ada alamat</h2>
        <p>Tambahkan alamat pengiriman pertama kamu untuk mempercepat checkout.</p>
        <button class="btn" id="btn-tambah-kosong">Tambah Alamat</button>
      </div>`;
    document.getElementById('btn-tambah-kosong').onclick = () => bukaModal();
    return;
  }

  isi.innerHTML = rows.map((a) => `
    <article class="address-card ${a.is_default ? 'is-primary' : ''}" data-id="${a.id}">
      <div class="address-main">
        <div class="address-header">
          <h3>${esc(a.recipient_name)}</h3>
          ${a.is_default ? '<span class="address-badge primary">Utama</span>' : ''}
        </div>
        <p class="address-phone">${esc(a.phone)}</p>
        <p class="address-detail muted">${esc(a.street)}, ${esc(a.city)}, ${esc(a.province)} ${esc(a.postal_code)}</p>
      </div>
      <div class="address-actions">
        ${!a.is_default ? `<button class="btn btn-ghost btn-sm" data-action="utama" data-id="${a.id}">Jadikan utama</button>` : ''}
        <button class="btn btn-ghost btn-sm danger" data-action="hapus" data-id="${a.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          Hapus
        </button>
        <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${a.id}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Edit
        </button>
      </div>
    </article>
  `).join('');

  // Event listeners untuk actions
  isi.querySelectorAll('[data-action]').forEach(btn => {
    btn.onclick = async (e) => {
      const action = e.currentTarget.dataset.action;
      const id = e.currentTarget.dataset.id;
      if (action === 'utama') await setPrimary(id);
      else if (action === 'hapus') await hapusAlamat(id);
      else if (action === 'edit') bukaModal(id);
    };
  });
}

async function setPrimary(id) {
  try {
    await api(`/addresses/${id}/default`, { method: 'PATCH' });
    toast('Alamat utama diganti');
    muat();
  } catch (err) { toast(err.message); }
}

async function hapusAlamat(id) {
  if (!confirm('Hapus alamat ini?')) return;
  try {
    await api('/addresses/' + id, { method: 'DELETE' });
    toast('Alamat dihapus');
    muat();
  } catch (err) { toast(err.message); }
}

function bukaModal(id = null) {
  editingId = id;
  const title = document.getElementById('modal-title');
  const btnSimpan = document.getElementById('btn-simpan');
  const errEl = document.getElementById('form-error');

  if (id) {
    title.textContent = 'Edit Alamat';
    btnSimpan.textContent = 'Update Alamat';
    // Isi form dengan data existing - akan diisi setelah fetch
    fetchAddress(id);
  } else {
    title.textContent = 'Tambah Alamat Baru';
    btnSimpan.textContent = 'Simpan Alamat';
    form.reset();
  }
  errEl.textContent = '';
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  // Focus first input
  setTimeout(() => form.querySelector('input').focus(), 100);
}

async function fetchAddress(id) {
  try {
    const rows = await api('/addresses');
    const addr = rows.find(a => a.id == id);
    if (!addr) return;
    form.recipient_name.value = addr.recipient_name;
    form.phone.value = addr.phone;
    form.street.value = addr.street;
    form.city.value = addr.city;
    form.province.value = addr.province;
    form.postal_code.value = addr.postal_code;
    form.is_default.checked = addr.is_default;
  } catch (err) { toast(err.message); }
}

function tutupModal() {
  modal.style.display = 'none';
  document.body.style.overflow = '';
  editingId = null;
}

// Close modal handlers
document.getElementById('modal-close').onclick = tutupModal;
document.getElementById('btn-batal-modal').onclick = tutupModal;
modal.onclick = (e) => { if (e.target === modal) tutupModal(); };

// Form submit
form.onsubmit = async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('form-error');
  errEl.textContent = '';

  if (!Auth.token) return openAuth('login');

  const body = Object.fromEntries(new FormData(form));
  body.is_default = form.is_default.checked;

  try {
    if (editingId) {
      await api(`/addresses/${editingId}`, { method: 'PUT', body });
      toast('Alamat diperbarui');
    } else {
      await api('/addresses', { method: 'POST', body });
      toast('Alamat ditambahkan');
    }
    tutupModal();
    muat();
  } catch (err) {
    errEl.textContent = err.message;
  }
};

// Tombol tambah di header
document.getElementById('btn-tambah').onclick = () => bukaModal();

muat();