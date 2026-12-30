// Khởi chạy một cụm PostgreSQL riêng cho FOODTRACE (không đụng tới PostgreSQL đã cài trên máy).
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.FOODTRACE_PG_PORT || 5433);
const USER = 'foodtrace';
const DB = 'foodtrace';

function binDir(root) {
  const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform];
  return path.join(root, 'node_modules', '@embedded-postgres', `${platform}-${process.arch}`, 'native', 'bin');
}

// PostgreSQL trên Windows không chạy được từ đường dẫn có dấu tiếng Việt,
// nên ánh xạ thư mục dự án sang một ổ đĩa ảo tạm thời.
function asciiRoot() {
  if (process.platform !== 'win32' || /^[\x20-\x7e]+$/.test(ROOT)) return { root: ROOT, release() {} };
  const marker = path.join(ROOT, '.data', 'drive');
  const use = (letter) => ({
    root: `${letter}:\\`,
    release: () => { spawnSync('subst', [`${letter}:`, '/D']); fs.rmSync(marker, { force: true }); },
  });
  if (fs.existsSync(marker)) {
    const letter = fs.readFileSync(marker, 'utf8').trim();
    const probe = `${letter}:\\.data\\drive`;
    if (/^[A-Z]$/.test(letter) && fs.existsSync(probe) && fs.readFileSync(probe, 'utf8').trim() === letter) return use(letter);
  }
  for (const letter of 'ZYXWVUTSRQPONMLKJ') {
    if (!fs.existsSync(`${letter}:\\`)) {
      const r = spawnSync('subst', [`${letter}:`, ROOT]);
      if (r.status === 0) {
        fs.mkdirSync(path.dirname(marker), { recursive: true });
        fs.writeFileSync(marker, letter);
        return use(letter);
      }
    }
  }
  throw new Error('Không tìm được ổ đĩa trống để chạy PostgreSQL');
}

function exe(dir, name) {
  return path.join(dir, process.platform === 'win32' ? `${name}.exe` : name);
}

async function startPostgres() {
  if (process.env.DATABASE_URL) {
    return { url: process.env.DATABASE_URL, stop() {} };
  }
  const { root, release } = asciiRoot();
  const bin = binDir(root);
  const dataDir = path.join(root, '.data', 'postgres');
  const logFile = path.join(root, '.data', 'postgres.log');
  fs.mkdirSync(path.join(root, '.data'), { recursive: true });

  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[postgres] Khởi tạo cơ sở dữ liệu lần đầu...');
    const r = spawnSync(exe(bin, 'initdb'), ['-D', dataDir, '-U', USER, '-A', 'trust', '-E', 'UTF8', '--locale=C'], {
      stdio: 'ignore',
    });
    if (r.status !== 0) {
      release();
      throw new Error('initdb thất bại');
    }
  }

  const ctl = (...args) => spawnSync(exe(bin, 'pg_ctl'), [...args, '-D', dataDir], { stdio: 'ignore' }).status;
  const start = () => {
    if (ctl('start', '-w', '-l', logFile, '-o', `-p ${PORT} -c listen_addresses=127.0.0.1`) !== 0) {
      release();
      throw new Error(`Không khởi động được PostgreSQL. Xem ${path.join(ROOT, '.data', 'postgres.log')}`);
    }
  };

  const { Client } = require(path.join(ROOT, 'backend', 'node_modules', 'pg'));
  const base = `postgresql://${USER}@127.0.0.1:${PORT}`;
  const ensureDb = async () => {
    const client = new Client({ connectionString: `${base}/postgres` });
    client.on('error', () => {});
    await client.connect();
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB]);
    if (!found.rowCount) await client.query(`CREATE DATABASE ${DB}`);
    await client.end();
  };

  if (ctl('status') === 0) {
    try { await ensureDb(); } catch { ctl('stop', '-m', 'immediate'); start(); await ensureDb(); }
  } else {
    start();
    await ensureDb();
  }

  return {
    url: `${base}/${DB}`,
    stop() {
      spawnSync(exe(bin, 'pg_ctl'), ['stop', '-D', dataDir, '-m', 'fast'], { stdio: 'ignore' });
      release();
    },
  };
}

module.exports = { startPostgres, ROOT };
