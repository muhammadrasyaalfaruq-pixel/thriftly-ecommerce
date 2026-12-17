const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/paymentController');
const multer = require('multer');
const path = require('path');

// Setup multer untuk upload foto bukti
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Upload bukti bayar (foto transfer)
router.post('/orders/:orderId/payment', auth, upload.single('proof'), c.uploadProof);

// Lihat status pembayaran
router.get('/orders/:orderId/payment', auth, c.getStatus);

// Webhook Notification dari Midtrans
router.post('/midtrans-notification', c.handleNotification);

module.exports = router;

// Ambil Midtrans Snap Token untuk pembayaran online
router.get('/orders/:orderId/midtrans-token', auth, c.getSnapToken);