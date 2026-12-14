const db = require('../config/db');

// 1. Ambil data toko milik user yang login
exports.getMyStore = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM stores WHERE user_id = ?', [req.user.id]);
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 2. Buat toko baru
exports.createStore = async (req, res) => {
  try {
    const { name, bio, city } = req.body;
    if (!name || !city) return res.status(400).json({ message: 'Nama dan kota wajib diisi' });

    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    
    const [result] = await db.query(
      'INSERT INTO stores (user_id, name, slug, bio, city) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, name, slug, bio, city]
    );
    res.status(201).json({ message: 'Toko berhasil dibuat', id: result.insertId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 3. Tambah produk baru dengan upload foto
exports.addProduct = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { category_id, brand_id, name, price, size, condition_label, description, is_negotiable } = req.body;
    const [store] = await conn.query('SELECT id FROM stores WHERE user_id = ?', [req.user.id]);
    
    if (!store[0]) return res.status(403).json({ message: 'Kamu belum punya toko' });

    await conn.beginTransaction();
    
    const [prod] = await conn.query(
      `INSERT INTO products (store_id, category_id, brand_id, name, price, size, condition_label, description, is_negotiable, status, stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1)`,
       [store[0].id, category_id, brand_id || null, name, price, size, condition_label, description, is_negotiable === '1' ? 1 : 0]        
    );

    if (req.files && req.files.length > 0) {
      for (let i = 0; i < req.files.length; i++) {
        await conn.query(
          'INSERT INTO product_images (product_id, image_url, is_primary) VALUES (?, ?, ?)',
          [prod.insertId, `/uploads/${req.files[i].filename}`, i === 0]
        );
      }
    }

    await conn.commit();
    res.status(201).json({ message: 'Produk berhasil ditambah', id: prod.insertId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
};

// 4. Daftar pesanan masuk ke toko
exports.getOrders = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT o.*, u.name AS buyer_name,
              (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) AS item_count
       FROM orders o
       JOIN stores s ON s.id = o.store_id
       JOIN users u ON u.id = o.buyer_id
       WHERE s.user_id = ? ORDER BY o.id DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Update resi dan status kirim
exports.updateTracking = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { tracking_number } = req.body;
    
    await db.query(
      'UPDATE orders SET tracking_number = ?, status = "shipped" WHERE id = ?',
      [tracking_number, orderId]
    );
    res.json({ message: 'Resi berhasil diupdate, status pesanan: Dikirim' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
  if (!category_id) {
  return res.status(400).json({ message: 'Kategori produk wajib dipilih' });
}
};