const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, spawnSync } = require('child_process');
const { startPostgres, ROOT } = require('./postgres');

const children = [];
let pg = null;
let stopping = false;

function run(name, cwd, args, env = {}, quiet = false) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', quiet ? 'ignore' : 'pipe', 'pipe'] });
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) if (l.trim()) out.write(`[${name}] ${l}\n`);
    });
  };
  if (child.stdout) pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`[${name}] đã dừng (mã ${code})`);
      shutdown(1);
    }
  });
  children.push(child);
  return child;
}

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1');
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => resolve(false));
  });
}

async function waitPort(port, timeout = 180000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await portOpen(port)) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Hết thời gian chờ cổng ${port}`);
}

function kill(child) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else child.kill('SIGTERM');
}

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  console.log('\nĐang dừng FOODTRACE...');
  children.reverse().forEach(kill);
  if (pg) pg.stop();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGHUP', () => shutdown(0));

async function main() {
  for (const dir of ['backend', 'blockchain', 'frontend']) {
    if (!fs.existsSync(path.join(ROOT, dir, 'node_modules'))) {
      console.error('Chưa cài đặt thư viện. Hãy chạy: npm run setup');
      process.exit(1);
    }
  }
  for (const p of [8545, 5000, 5173]) {
    if (await portOpen(p)) {
      console.error(`Cổng ${p} đang được sử dụng. Hãy tắt ứng dụng đang dùng cổng này rồi thử lại.`);
      process.exit(1);
    }
  }

  const chainDir = path.join(ROOT, 'blockchain');
  const hardhat = path.join(chainDir, 'node_modules', 'hardhat', 'internal', 'cli', 'bootstrap.js');
  const artifact = path.join(chainDir, 'artifacts', 'contracts', 'FoodTraceability.sol', 'FoodTraceability.json');
  if (!fs.existsSync(artifact)) {
    console.log('[blockchain] Biên dịch smart contract...');
    const r = spawnSync(process.execPath, [hardhat, 'compile'], { cwd: chainDir, stdio: 'inherit' });
    if (r.status !== 0) process.exit(1);
  }

  const envFile = path.join(ROOT, 'backend', '.env');
  if (fs.existsSync(envFile)) require(path.join(ROOT, 'backend', 'node_modules', 'dotenv')).config({ path: envFile });
  pg = await startPostgres();
  console.log('[postgres] Sẵn sàng');

  run('blockchain', chainDir, [hardhat, 'node', '--hostname', '127.0.0.1', '--port', '8545'], {}, true);
  await waitPort(8545);
  console.log('[blockchain] Hardhat node chạy tại http://127.0.0.1:8545');

  const backDir = path.join(ROOT, 'backend');
  run('backend', backDir, ['server.js'], { DATABASE_URL: pg.url });
  await waitPort(5000);

  const frontDir = path.join(ROOT, 'frontend');
  run('frontend', frontDir, [path.join(frontDir, 'node_modules', 'vite', 'bin', 'vite.js'), '--host', '0.0.0.0', '--port', '5173', '--strictPort']);
  await waitPort(5173);

  console.log('\n==============================================');
  console.log(' FOODTRACE đã sẵn sàng: http://localhost:5173');
  console.log(' Nhấn Ctrl+C để dừng.');
  console.log('==============================================\n');
}

main().catch((err) => {
  console.error(err);
  shutdown(1);
});
