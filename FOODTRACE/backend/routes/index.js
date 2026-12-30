const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const auth = require('../controllers/authController');
const admin = require('../controllers/adminController');
const ent = require('../controllers/enterpriseController');
const trace = require('../controllers/traceController');

// Công khai
router.post('/auth/login', auth.login);
router.get('/auth/demo-accounts', auth.demoAccounts);
router.get('/public/samples', trace.samples);
router.get('/public/qr', trace.qrCatalog);
router.get('/public/trace/:code', trace.trace);
router.get('/public/trace/:code/verify', trace.verify);
router.get('/public/trace/:code/qr', trace.qr);
router.get('/public/chain', trace.chainInfo);
router.get('/public/chain/tx/:hash', trace.transaction);

// Đã đăng nhập
router.use(authenticate);
router.get('/auth/me', auth.me);
router.post('/auth/password', auth.changePassword);
router.post('/upload', upload.single('image'), trace.upload);
router.get('/trace/:code/impact', trace.impact);
router.post('/batches/:id/recall', trace.recall);
router.get('/map/enterprises', trace.enterprisesMap);
router.get('/chain/transactions', trace.transactions);

// Quản trị viên
const a = require('express').Router();
a.use(requireRole('ADMIN'));
a.get('/dashboard', admin.dashboard);
a.get('/enterprises', admin.enterprises);
a.post('/enterprises', admin.createEnterprise);
a.put('/enterprises/:id', admin.updateEnterprise);
a.post('/enterprises/:id/toggle', admin.toggleEnterprise);
a.get('/users', admin.users);
a.post('/users', admin.createUser);
a.put('/users/:id', admin.updateUser);
a.get('/products', admin.products);
a.post('/products', admin.createProduct);
a.put('/products/:id', admin.updateProduct);
a.get('/batches', admin.batches);
a.post('/tamper/:code', admin.tamper);
a.get('/settings', admin.settings);
a.put('/settings', admin.saveSettings);
router.use('/admin', a);

// Doanh nghiệp
const e = require('express').Router();
e.use(requireRole('ENTERPRISE'));
e.get('/dashboard', ent.dashboard);
e.get('/products', ent.products);
e.get('/partners', ent.partners);
e.get('/inventory', ent.inventory);
e.get('/batches', ent.batches);
e.get('/batches/:id', ent.batchDetail);
e.post('/batches/production', ent.produce);
e.post('/batches/processed', ent.process);
e.post('/batches/:id/adjust', ent.adjust);
e.get('/shipments', ent.shipments);
e.post('/shipments', ent.ship);
e.post('/shipments/:id/accept', ent.accept);
e.post('/shipments/:id/reject', ent.reject);
e.get('/history', ent.history);
router.use('/enterprise', e);

module.exports = router;
