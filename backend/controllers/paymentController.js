const db = require('../config/db');

// Upload bukti bayar (foto transfer rekber)
exports.uploadProof = async (req, res) => {
  try {
    const { orderId } = req.params;
    const proofImage = req.file ? `/uploads/${req.file.filename}` : null;

    if (!proofImage) {
      return res.status(400).json({ message: 'File bukti bayar wajib diunggah' });
    }

    // Cek order ada dan milik user yang login
    const [order] = await db.query(
      'SELECT id, status, total_price FROM orders WHERE id = ? AND buyer_id = ?',
      [orderId, req.user.id]
    );
    if (!order[0]) {
      return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
    }
    if (order[0].status !== 'pending_payment') {
      return res.status(400).json({ message: 'Pesanan tidak menunggu pembayaran' });
    }

    // Simpan bukti. Pesanan tetap pending sampai admin memverifikasinya.
    await db.query(
      `INSERT INTO payments (order_id, method, amount, status, proof_image, paid_at)
       VALUES (?, 'transfer', ?, 'pending', ?, NOW())
       ON DUPLICATE KEY UPDATE proof_image = VALUES(proof_image), status = 'pending', paid_at = NOW()`,
      [orderId, order[0].total_price, proofImage]
    );

    res.json({
      message: 'Bukti pembayaran berhasil diunggah. Menunggu konfirmasi admin.',
      status: 'pending'
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Lihat status pembayaran pesanan
exports.getStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const [payment] = await db.query(
      `SELECT p.id, p.method, p.amount, p.status, p.proof_image, p.paid_at
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = ? AND o.buyer_id = ?`,
      [orderId, req.user.id]
    );
    if (!payment[0]) {
      return res.status(404).json({ message: 'Data pembayaran tidak ditemukan' });
    }
    res.json(payment[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};