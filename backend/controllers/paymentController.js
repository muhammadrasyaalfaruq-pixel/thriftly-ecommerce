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

    // Simpan bukti di tabel payments
    await db.query(
      'UPDATE payments SET proof_image = ?, status = "pending", paid_at = NOW() WHERE order_id = ?',
      [proofImage, orderId]
    );

    // Update status order jadi "paid" (langsung tanpa verifikasi admin, atau pending jika butuh verifikasi)
    // Untuk UTS, langsung "paid" aja
    await db.query(
      'UPDATE orders SET status = "paid" WHERE id = ?',
      [orderId]
    );

    res.json({ 
      message: 'Bukti pembayaran berhasil diunggah. Pesanan diproses.',
      status: 'paid'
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
      'SELECT id, method, amount, status, proof_image, paid_at FROM payments WHERE order_id = ?',
      [orderId]
    );
    if (!payment[0]) {
      return res.status(404).json({ message: 'Data pembayaran tidak ditemukan' });
    }
    res.json(payment[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};