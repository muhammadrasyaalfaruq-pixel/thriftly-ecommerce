const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/offerController');

// Buyer mengirim tawaran harga
router.post('/offers', auth, c.create);

// Buyer melihat semua tawaran miliknya
router.get('/offers/mine', auth, c.mine);

// Seller melihat tawaran untuk produk tokonya
router.get('/seller/offers', auth, c.forSeller);

// Seller menerima atau menolak tawaran
router.patch('/seller/offers/:id/decide', auth, c.decide);

module.exports = router;