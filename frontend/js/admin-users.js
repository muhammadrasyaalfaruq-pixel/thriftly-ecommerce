// THRIFTLY - admin-users.js : Manajemen pengguna oleh admin (Dandi)

if (renderPanel('admin', 'pengguna')) {
  let users = [];

  async function loadUsers() {
    try {
      users = await api('/admin/users');
      renderUsers();
    } catch (err) {
      toast('Gagal memuat user: ' + err.message);
    }
  }

  function renderUsers() {
    const tbody = document.getElementById('tbl-users');
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999">Belum ada user</td></tr>';
      return;
    }
    tbody.innerHTML = users.map((user) => `
      <tr>
        <td>#${user.id}</td>
        <td>${esc(user.name)}</td>
        <td>${esc(user.email)}</td>
        <td>
          <select class="role-select" onchange="changeRole(${user.id}, this.value)" ${user.id === Auth.user.id ? 'disabled' : ''}>
            ${['buyer', 'seller', 'admin'].map((role) => `<option value="${role}" ${user.role === role ? 'selected' : ''}>${role}</option>`).join('')}
          </select>
        </td>
        <td>${user.created_at ? new Date(user.created_at).toLocaleDateString('id-ID') : '-'}</td>
        <td><button class="btn danger" onclick="deleteUser(${user.id})" ${user.id === Auth.user.id ? 'disabled' : ''}>Hapus</button></td>
      </tr>
    `).join('');
  }

  window.changeRole = async (id, role) => {
    try {
      const result = await api(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } });
      toast(result.message);
      loadUsers();
    } catch (err) {
      toast('Gagal mengubah role: ' + err.message);
      loadUsers();
    }
  };

  window.deleteUser = async (id) => {
    if (!confirm('Hapus user ini?')) return;
    try {
      const result = await api(`/admin/users/${id}`, { method: 'DELETE' });
      toast(result.message);
      loadUsers();
    } catch (err) {
      toast('Gagal menghapus user: ' + err.message);
    }
  };

  loadUsers();
}
