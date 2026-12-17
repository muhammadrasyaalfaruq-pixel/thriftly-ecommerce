const db = require('../config/db');

// Buyer membuat tawaran harga
exports.create = async (req, res) => {
  try {
    const { product_id, offer_price } = req.body;

    if (!product_id || !offer_price) {
      return res.status(400).json({
        message: 'Produk dan harga tawaran wajib diisi'
      });
    }

    const hargaTawaran = Number(offer_price);

    if (!Number.isInteger(hargaTawaran) || hargaTawaran <= 0) {
      return res.status(400).json({
        message: 'Harga tawaran harus berupa angka positif'
      });
    }

    const [products] = await db.query(
      `SELECT p.id, p.price, p.is_negotiable, s.user_id AS seller_id
       FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE p.id = ? AND p.status = 'active'`,
      [product_id]
    );

    if (!products[0]) {
      return res.status(404).json({
        message: 'Produk tidak ditemukan atau sudah tidak tersedia'
      });
    }

    const product = products[0];

    if (!product.is_negotiable) {
      return res.status(400).json({
        message: 'Produk ini tidak bisa dinegosiasikan'
      });
    }

    if (product.seller_id === req.user.id) {
      return res.status(400).json({
        message: 'Seller tidak bisa menawar produknya sendiri'
      });
    }

    if (hargaTawaran >= product.price) {
      return res.status(400).json({
        message: 'Harga tawaran harus lebih rendah dari harga produk'
      });
    }

    const [pending] = await db.query(
      `SELECT id FROM offers
       WHERE product_id = ? AND buyer_id = ? AND status = 'pending'`,
      [product_id, req.user.id]
    );

    if (pending.length) {
      return res.status(400).json({
        message: 'Kamu masih memiliki tawaran yang menunggu keputusan'
      });
    }

    const [result] = await db.query(
      `INSERT INTO offers (product_id, buyer_id, offer_price, status)
       VALUES (?, ?, ?, 'pending')`,
      [product_id, req.user.id, hargaTawaran]
    );

    res.status(201).json({
      message: 'Tawaran berhasil dikirim',
      offer_id: result.insertId
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Buyer melihat tawaran miliknya
exports.mine = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT o.id, o.product_id, o.offer_price, o.status, o.created_at,
              p.name AS product_name, p.price AS product_price,
              s.name AS store_name
       FROM offers o
       JOIN products p ON p.id = o.product_id
       JOIN stores s ON s.id = p.store_id
       WHERE o.buyer_id = ?
       ORDER BY o.id DESC`,
      [req.user.id]
    );

    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Seller melihat tawaran untuk produknya
exports.forSeller = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT o.id, o.product_id, o.offer_price, o.status, o.created_at,
              p.name AS product_name, p.price AS product_price,
              u.name AS buyer_name, u.email AS buyer_email
       FROM offers o
       JOIN products p ON p.id = o.product_id
       JOIN stores s ON s.id = p.store_id
       JOIN users u ON u.id = o.buyer_id
       WHERE s.user_id = ?
       ORDER BY o.id DESC`,
      [req.user.id]
    );

    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Seller menerima atau menolak tawaran
exports.decide = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const offerId = Number(req.params.id);
    const { action } = req.body;

    if (!Number.isInteger(offerId) || offerId <= 0 || !['accept', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'ID tawaran atau aksi tidak valid' });
    }

    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT o.id, o.product_id, o.status, p.price, p.store_id,
              s.user_id AS seller_id
       FROM offers o
       JOIN products p ON p.id = o.product_id
       JOIN stores s ON s.id = p.store_id
       WHERE o.id = ? FOR UPDATE`,
      [offerId]
    );

    const offer = rows[0];
    if (!offer) {
      await conn.rollback();
      return res.status(404).json({ message: 'Tawaran tidak ditemukan' });
    }
    if (offer.seller_id !== req.user.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Tawaran ini bukan milik toko kamu' });
    }
    if (offer.status !== 'pending') {
      await conn.rollback();
      return res.status(400).json({ message: 'Tawaran ini sudah diproses' });
    }

    if (action === 'accept') {
      const [offerDetail] = await conn.query('SELECT offer_price FROM offers WHERE id = ?', [offerId]);
      await conn.query("UPDATE offers SET status = 'rejected' WHERE product_id = ? AND status = 'pending'", [offer.product_id]);
      await conn.query("UPDATE offers SET status = 'accepted' WHERE id = ?", [offerId]);
      await conn.query('UPDATE products SET price = ? WHERE id = ?', [offerDetail[0].offer_price, offer.product_id]);
      await conn.commit();
      return res.json({ message: 'Tawaran diterima dan harga produk diperbarui' });
    }

    await conn.query("UPDATE offers SET status = 'rejected' WHERE id = ?", [offerId]);
    await conn.commit();
    return res.json({ message: 'Tawaran ditolak' });
  } catch (err) {
    try { await conn.rollback(); } catch (rollbackError) {}
    res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
};

module.exports = exports;