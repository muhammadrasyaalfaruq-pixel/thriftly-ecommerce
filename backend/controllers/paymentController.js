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

    // Get existing payment to know method
    const [payments] = await db.query('SELECT method FROM payments WHERE order_id = ?', [orderId]);
    const method = payments[0]?.method || 'transfer';

    // Simpan bukti. Pesanan tetap pending sampai admin memverifikasinya.
    await db.query(
      `INSERT INTO payments (order_id, method, amount, status, proof_image, paid_at)
       VALUES (?, ?, ?, 'pending', ?, NOW())
       ON DUPLICATE KEY UPDATE proof_image = VALUES(proof_image), status = 'pending', paid_at = NOW()`,
      [orderId, method, order[0].total_price, proofImage]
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
      `SELECT p.id, p.method, p.amount, p.status, p.proof_image, p.paid_at,
              o.status as order_status
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.order_id = ? AND o.buyer_id = ?`,
      [orderId, req.user.id]
    );
    if (!payment[0]) {
      return res.status(404).json({ message: 'Data pembayaran tidak ditemukan' });
    }
    // If order is paid/settlement but payment is still pending, sync the status
    const p = payment[0];
    if ((p.order_status === 'paid' || p.order_status === 'settlement') && p.status === 'pending') {
      p.status = 'held';
    }
    res.json(p);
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
      },
      enabled_payments: ['gopay', 'shopeepay', 'ovo', 'dana', 'linkaja', 'bca_va', 'bni_va', 'bri_va', 'mandiri_va', 'permata_va', 'qris'],
      callbacks: {
        finish: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/pages/payment.html?order_id=${order.id}&method=midtrans`
      }
    };

    const transaction = await snap.createTransaction(parameter);

    // Extract VA numbers for Virtual Account payments
    let vaNumbers = null;
    if (transaction.va_numbers && transaction.va_numbers.length > 0) {
      vaNumbers = transaction.va_numbers.map(va => ({
        bank: va.bank,
        va_number: va.va_number
      }));
    }

    res.json({
      token: transaction.token,
      redirect_url: transaction.redirect_url,
      va_numbers: vaNumbers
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
        }
      } else if (transactionStatus == 'settlement') {
        await conn.query("UPDATE payments SET status = 'held', paid_at = NOW() WHERE order_id = ?", [orderId]);
      } else if (transactionStatus == 'cancel' || transactionStatus == 'deny' || transactionStatus == 'expire') {
        await conn.query("UPDATE payments SET status = 'refunded' WHERE order_id = ?", [orderId]);
      } else if (transactionStatus == 'pending') {
        await conn.query("UPDATE payments SET status = 'pending' WHERE order_id = ?", [orderId]);
      }
      // Order status tetap 'pending_payment' sampai admin verifikasi bukti pembayaran.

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

// Manual check payment status from Midtrans (for testing without webhook)
exports.checkMidtransStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Verify order belongs to user
    const [orders] = await db.query(
      'SELECT o.id, o.order_code, o.status AS order_status, p.status AS payment_status FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE o.id = ? AND o.buyer_id = ?',
      [orderId, req.user.id]
    );
    if (!orders[0]) {
      return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
    }

    const order = orders[0];

    // Pesanan yang sudah lewat tahap bayar jangan diturunkan lagi
    if (order.order_status && order.order_status !== 'pending_payment') {
      return res.json({
        message: 'Pesanan sudah tidak menunggu pembayaran',
        midtrans_status: null,
        payment_status: order.payment_status,
        order_status: order.order_status
      });
    }

    // Get transaction status from Midtrans
    let statusResponse;
    try {
      statusResponse = await snap.transaction.status(`${order.order_code}-${order.id}`);
    } catch (err) {
      return res.json({
        message: 'Belum ada transaksi di Midtrans',
        midtrans_status: null,
        payment_status: order.payment_status || 'pending',
        order_status: 'pending_payment'
      });
    }
    const transactionStatus = statusResponse.transaction_status;
    const fraudStatus = statusResponse.fraud_status;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      let newPaymentStatus = 'pending';
      let newOrderStatus = 'pending_payment';

      if (transactionStatus == 'capture') {
        if (fraudStatus == 'challenge') {
          newPaymentStatus = 'pending';
        } else if (fraudStatus == 'accept') {
          newPaymentStatus = 'held';
          newOrderStatus = 'paid';
        }
      } else if (transactionStatus == 'settlement') {
        newPaymentStatus = 'held';
        newOrderStatus = 'paid';
      } else if (transactionStatus == 'cancel' || transactionStatus == 'deny' || transactionStatus == 'expire') {
        newPaymentStatus = 'refunded';
        newOrderStatus = 'cancelled';
      } else if (transactionStatus == 'pending') {
        newPaymentStatus = 'pending';
      }

      await conn.query("UPDATE payments SET status = ?, paid_at = CASE WHEN ? IN ('held','paid') THEN NOW() ELSE paid_at END WHERE order_id = ?",
        [newPaymentStatus, newPaymentStatus, orderId]);
      // Order status tetap 'pending_payment' sampai admin verifikasi bukti pembayaran.

      await conn.commit();

      res.json({
        message: 'Status dicek dari Midtrans',
        midtrans_status: transactionStatus,
        midtrans_fraud_status: fraudStatus,
        payment_status: newPaymentStatus,
        order_status: newOrderStatus
      });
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
