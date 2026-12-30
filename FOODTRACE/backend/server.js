const express = require('express');
const cors = require('cors');
const config = require('./config');
const chain = require('./services/chainService');
const { initSchema, seedIfEmpty } = require('./services/seedService');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errors');

async function main() {
  await initSchema();
  await chain.init();
  await seedIfEmpty();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(config.uploadDir, { setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', routes);
  app.use('/api', (req, res) => res.status(404).json({ message: 'Không tìm thấy API.' }));
  app.use(errorHandler);
  app.listen(config.port, '127.0.0.1', () => console.log(`API chạy tại http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
