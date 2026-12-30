const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(ROOT, '.data');

function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, 'jwt.secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(file, 'utf8').trim();
}

module.exports = {
  ROOT,
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://foodtrace@127.0.0.1:5433/foodtrace',
  rpcUrl: process.env.RPC_URL || 'http://127.0.0.1:8545',
  jwtSecret: jwtSecret(),
  jwtExpiresIn: '12h',
  uploadDir: path.join(ROOT, 'uploads'),
  frontendPort: 5173,
  contractArtifact: path.join(ROOT, 'blockchain', 'artifacts', 'contracts', 'FoodTraceability.sol', 'FoodTraceability.json'),
};
