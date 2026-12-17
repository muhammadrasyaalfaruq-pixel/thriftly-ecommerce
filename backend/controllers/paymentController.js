const db = require('../config/db');
const Midtrans = require('midtrans-client');

// Inisialisasi Snap Midtrans
const snap = new Midtrans.Snap({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY
});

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

// Buat Midtrans Snap Token untuk pembayaran pesanan
exports.getSnapToken = async (req, res) => {
  try {
    const { orderId } = req.params;

    const [orders] = await db.query(
      `SELECT o.id, o.order_code, o.total_price, u.name, u.email, u.phone
       FROM orders o
       JOIN users u ON u.id = o.buyer_id
       WHERE o.id = ? AND o.buyer_id = ?`,
      [orderId, req.user.id]
    );

    if (!orders[0]) {
      return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
    }

    const order = orders[0];

    const parameter = {
      transaction_details: {
        order_id: `${order.order_code}-${order.id}`,
        gross_amount: order.total_price
      },
      customer_details: {
        first_name: order.name,
        email: order.email,
        phone: order.phone || '08123456789'
      }
    };

    const transaction = await snap.createTransaction(parameter);

    res.json({
      token: transaction.token,
      redirect_url: transaction.redirect_url
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal membuat token pembayaran: ' + err.message });
  }
};

// Webhook / Notification Handler dari Midtrans
exports.handleNotification = async (req, res) => {
  try {
    const statusResponse = await snap.transaction.notification(req.body);
    const orderIdParts = statusResponse.order_id.split('-');
    const orderId = orderIdParts[orderIdParts.length - 1];
    const transactionStatus = statusResponse.transaction_status;
    const fraudStatus = statusResponse.fraud_status;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      if (transactionStatus == 'capture') {
        if (fraudStatus == 'challenge') {
          await conn.query("UPDATE payments SET status = 'pending' WHERE order_id = ?", [orderId]);
        } else if (fraudStatus == 'accept') {
          await conn.query("UPDATE payments SET status = 'held', paid_at = NOW() WHERE order_id = ?", [orderId]);
          await conn.query("UPDATE orders SET status = 'paid' WHERE id = ?", [orderId]);
        }
      } else if (transactionStatus == 'settlement') {
        await conn.query("UPDATE payments SET status = 'held', paid_at = NOW() WHERE order_id = ?", [orderId]);
        await conn.query("UPDATE orders SET status = 'paid' WHERE id = ?", [orderId]);
      } else if (transactionStatus == 'cancel' || transactionStatus == 'deny' || transactionStatus == 'expire') {
        await conn.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [orderId]);
        await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [orderId]);
      } else if (transactionStatus == 'pending') {
        await conn.query("UPDATE payments SET status = 'pending' WHERE order_id = ?", [orderId]);
      }

      await conn.commit();
      res.status(200).json({ status: 'ok' });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ message: err.message });
    } finally {
      conn.release();
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};