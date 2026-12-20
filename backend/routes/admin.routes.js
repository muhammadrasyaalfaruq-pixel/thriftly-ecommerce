const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// Semua route admin wajib Login dan wajib ber-role Admin
router.use('/admin', auth, isAdmin);

// 1. READ: Ambil semua kategori beserta nama induknya (parent)
router.get('/admin/categories', async (req, res) => {
  try {
    const query = `
      SELECT c.id, c.parent_id, c.name, c.slug, p.name AS parent_name
      FROM categories c
      LEFT JOIN categories p ON c.parent_id = p.id
      ORDER BY c.id DESC
    `;
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE: Tambah kategori baru
router.post('/admin/categories', async (req, res) => {
  try {
    const { name, parent_id } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Nama kategori wajib diisi' });
    }

    // Buat slug otomatis dari nama (contoh: "Jaket Pria" -> "jaket-pria")
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const parentId = parent_id ? Number(parent_id) : null;

    const [result] = await db.query(
      'INSERT INTO categories (name, slug, parent_id) VALUES (?, ?, ?)',
      [name.trim(), slug, parentId]
    );

    res.status(201).json({
      message: 'Kategori berhasil ditambahkan',
      id: result.insertId
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. UPDATE: Edit nama atau induk kategori
router.put('/admin/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, parent_id } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Nama kategori wajib diisi' });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const parentId = parent_id ? Number(parent_id) : null;

    // Jangan izinkan parent_id mengarah ke diri sendiri
    if (parentId && parentId === Number(id)) {
      return res.status(400).json({ message: 'Kategori tidak bisa menjadi induk untuk dirinya sendiri' });
    }

    const [result] = await db.query(
      'UPDATE categories SET name = ?, slug = ?, parent_id = ? WHERE id = ?',
      [name.trim(), slug, parentId, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }

    res.json({ message: 'Kategori berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE: Hapus kategori
router.delete('/admin/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Cek apakah ada sub-kategori yang bergantung ke kategori ini
    const [sub] = await db.query('SELECT id FROM categories WHERE parent_id = ? LIMIT 1', [id]);
    if (sub.length > 0) {
      return res.status(400).json({ message: 'Tidak bisa menghapus kategori yang masih memiliki sub-kategori' });
    }

    // Cek apakah ada produk yang memakai kategori ini
    const [prod] = await db.query('SELECT id FROM products WHERE category_id = ? LIMIT 1', [id]);
    if (prod.length > 0) {
      return res.status(400).json({ message: 'Tidak bisa menghapus kategori yang masih memiliki produk' });
    }

    const [result] = await db.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }

    res.json({ message: 'Kategori berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// === CRUD BRANDS (Tugas Dandi) ===

// 1. READ: Ambil semua brand
router.get('/admin/brands', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, slug FROM brands ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE: Tambah brand baru
router.post('/admin/brands', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: 'Nama brand wajib diisi' });

    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const [result] = await db.query('INSERT INTO brands (name, slug) VALUES (?, ?)', [name.trim(), slug]);

    res.status(201).json({ message: 'Brand berhasil ditambahkan', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. UPDATE: Edit brand
router.put('/admin/brands/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: 'Nama brand wajib diisi' });

    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const [result] = await db.query('UPDATE brands SET name = ?, slug = ? WHERE id = ?', [name.trim(), slug, id]);

    if (result.affectedRows === 0) return res.status(404).json({ message: 'Brand tidak ditemukan' });
    res.json({ message: 'Brand berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE: Hapus brand
router.delete('/admin/brands/:id', async (req, res) => {
  try {
    const { id } = req.params;
    // Cek apakah ada produk yang memakai brand ini
    const [prod] = await db.query('SELECT id FROM products WHERE brand_id = ? LIMIT 1', [id]);
    if (prod.length > 0) return res.status(400).json({ message: 'Tidak bisa menghapus brand yang masih memiliki produk' });

    const [result] = await db.query('DELETE FROM brands WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Brand tidak ditemukan' });
    res.json({ message: 'Brand berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 7. GET: Daftar pembayaran yang menunggu konfirmasi admin
router.get('/admin/payments/pending', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id AS payment_id, p.order_id, p.method, p.amount, p.status AS payment_status,
              p.proof_image, p.paid_at, o.order_code, o.status AS order_status,
              u.name AS buyer_name, s.name AS store_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       JOIN users u ON u.id = o.buyer_id
       JOIN stores s ON s.id = o.store_id
       WHERE p.status IN ('pending', 'held') AND p.proof_image IS NOT NULL
       ORDER BY p.id DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 8. PATCH: Verifikasi (Approve / Reject) pembayaran oleh admin
router.patch('/admin/payments/:paymentId/verify', async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { paymentId } = req.params;
    const { action } = req.body; // 'approve' atau 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Aksi tidak valid (gunakan approve atau reject)' });
    }

    await conn.beginTransaction();

    const [pay] = await conn.query('SELECT * FROM payments WHERE id = ? FOR UPDATE', [paymentId]);
    if (!pay[0]) {
      await conn.rollback();
      return res.status(404).json({ message: 'Data pembayaran tidak ditemukan' });
    }

    const payment = pay[0];

    if (action === 'approve') {
      // Ubah payment status jadi held (rekber ditahan) dan order jadi paid
      await conn.query("UPDATE payments SET status = 'held' WHERE id = ?", [paymentId]);
      await conn.query("UPDATE orders SET status = 'paid' WHERE id = ?", [payment.order_id]);
      await conn.commit();
      res.json({ message: 'Pembayaran disetujui. Pesanan kini berstatus Paid.' });
    } else {
      // Tolak pembayaran, reset bukti agar pembeli bisa upload ulang
      await conn.query("UPDATE payments SET status = 'pending', proof_image = NULL WHERE id = ?", [paymentId]);
      await conn.commit();
      res.json({ message: 'Pembayaran ditolak. Pembeli diminta upload ulang bukti.' });
    }
  } catch (err) {
    try { await conn.rollback(); } catch (e) {}
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});

// === MANAJEMEN USERS (Tugas Dandi) ===

// 9. GET: Ambil semua user
router.get('/admin/users', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 10. PATCH: Ubah role user
router.patch('/admin/users/:id/role', async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    if (!['buyer', 'seller', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Role tidak valid' });
    }
    const [result] = await db.query('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'User tidak ditemukan' });
    res.json({ message: 'Role user berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 11. DELETE: Hapus user
router.delete('/admin/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (Number(id) === req.user.id) {
      return res.status(400).json({ message: 'Tidak dapat menghapus akun sendiri' });
    }
    const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'User tidak ditemukan' });
    res.json({ message: 'User berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
