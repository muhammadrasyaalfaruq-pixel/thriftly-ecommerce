const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/sellerController');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../uploads')),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

router.get('/seller/store', auth, c.getMyStore);
router.post('/seller/store', auth, c.createStore);
router.post('/seller/products', auth, upload.array('images', 5), c.addProduct);
router.get('/seller/products', auth, c.getProducts);
router.get('/seller/orders', auth, c.getOrders);
router.patch('/seller/orders/:orderId/tracking', auth, c.updateTracking);

module.exports = router;