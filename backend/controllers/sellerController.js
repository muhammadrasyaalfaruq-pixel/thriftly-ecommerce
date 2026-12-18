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
    if (!category_id) return res.status(400).json({ message: 'Kategori produk wajib dipilih' });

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

// 4. Daftar produk milik toko
exports.getProducts = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.name, p.price, p.stock, p.status, p.created_at,
              (SELECT image_url FROM product_images WHERE product_id = p.id
               ORDER BY is_primary DESC, id LIMIT 1) AS image_url
       FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE s.user_id = ?
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 5. Daftar pesanan masuk ke toko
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
    if (!tracking_number?.trim()) return res.status(400).json({ message: 'Nomor resi wajib diisi' });

    const [result] = await db.query(
      `UPDATE orders o
       JOIN stores s ON s.id = o.store_id
       SET o.tracking_number = ?, o.status = 'shipped'
       WHERE o.id = ? AND s.user_id = ? AND o.status = 'paid'`,
      [tracking_number.trim(), orderId, req.user.id]
    );
    if (!result.affectedRows) {
      return res.status(400).json({ message: 'Pesanan tidak ditemukan atau belum siap dikirim' });
    }
    res.json({ message: 'Resi berhasil diupdate, status pesanan: Dikirim' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};