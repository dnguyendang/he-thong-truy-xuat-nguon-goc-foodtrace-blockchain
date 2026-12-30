const fs = require('fs');
const { ethers } = require('ethers');
const config = require('../config');
const db = require('../config/db');

// Cụm từ khôi phục mặc định công khai của Hardhat, chỉ dùng cho mạng thử nghiệm cục bộ.
const HARDHAT_MNEMONIC = 'test test test test test test test test test test test junk';

let provider;
let contract;
let address;
const wallets = new Map();

const TX_OPTS = { gasLimit: 3_000_000n, gasPrice: 2_000_000_000n, type: 0 };

function wallet(index) {
  if (!wallets.has(index)) {
    const w = ethers.HDNodeWallet.fromPhrase(HARDHAT_MNEMONIC, undefined, `m/44'/60'/0'/0/${index}`).connect(provider);
    wallets.set(index, w);
  }
  return wallets.get(index);
}

const addressOf = (index) => wallet(index).address;

async function ensureFunded(index) {
  if (index < 50) return;
  const bal = await provider.getBalance(addressOf(index));
  if (bal < ethers.parseEther('1')) {
    await provider.send('hardhat_setBalance', [addressOf(index), ethers.toQuantity(ethers.parseEther('1000'))]);
  }
}

async function send(walletIndex, method, args) {
  await ensureFunded(walletIndex);
  const signer = wallet(walletIndex);
  const nonce = await provider.getTransactionCount(signer.address, 'latest');
  try {
    const tx = await contract.connect(signer)[method](...args, { ...TX_OPTS, nonce });
    const receipt = await tx.wait();
    return { txHash: receipt.hash, blockNumber: receipt.blockNumber, gasUsed: Number(receipt.gasUsed), from: signer.address };
  } catch (err) {
    const reason = err.reason || err.shortMessage || err.message;
    const e = new Error(`Blockchain từ chối giao dịch: ${reason}`);
    e.status = 400;
    throw e;
  }
}

async function init() {
  provider = new ethers.JsonRpcProvider(config.rpcUrl, 31337, { staticNetwork: true, cacheTimeout: -1, pollingInterval: 50 });
  const artifact = JSON.parse(fs.readFileSync(config.contractArtifact, 'utf8'));
  const admin = wallet(0);
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, admin);
  const deployed = await factory.deploy({ gasLimit: 6_000_000n, gasPrice: 2_000_000_000n, type: 0, nonce: 0 });
  await deployed.waitForDeployment();
  address = await deployed.getAddress();
  contract = new ethers.Contract(address, artifact.abi, provider);

  const journal = await db.many('SELECT * FROM chain_journal ORDER BY id');
  if (journal.length) {
    console.log(`Khôi phục ${journal.length} giao dịch Blockchain...`);
    for (const row of journal) {
      const r = await send(row.wallet_index, row.method, row.args);
      if (r.txHash !== row.tx_hash) {
        await db.query('UPDATE chain_journal SET tx_hash=$1 WHERE id=$2', [r.txHash, row.id]);
        await db.query('UPDATE blockchain_transactions SET tx_hash=$1, block_number=$2 WHERE tx_hash=$3', [r.txHash, r.blockNumber, row.tx_hash]);
        await db.query('UPDATE batches SET tx_hash=$1 WHERE tx_hash=$2', [r.txHash, row.tx_hash]);
        await db.query('UPDATE batch_events SET tx_hash=$1 WHERE tx_hash=$2', [r.txHash, row.tx_hash]);
        await db.query('UPDATE shipments SET tx_hash=$1 WHERE tx_hash=$2', [r.txHash, row.tx_hash]);
        await db.query('UPDATE shipments SET receipt_tx_hash=$1 WHERE receipt_tx_hash=$2', [r.txHash, row.tx_hash]);
      }
    }
  }
  console.log(`Smart contract FoodTraceability: ${address}`);
}

// Ghi giao dịch lên chuỗi và lưu nhật ký trong cùng transaction DB.
async function record(client, { walletIndex, enterpriseId = null, method, args, refCode = '', dataHash = '', at = new Date() }) {
  const plain = JSON.parse(JSON.stringify(args, (k, v) => (typeof v === 'bigint' ? v.toString() : v)));
  const r = await send(walletIndex, method, plain);
  await client.query('INSERT INTO chain_journal (wallet_index, method, args, tx_hash) VALUES ($1,$2,$3,$4)', [
    walletIndex, method, JSON.stringify(plain), r.txHash,
  ]);
  await client.query(
    `INSERT INTO blockchain_transactions (tx_hash, block_number, method, from_address, enterprise_id, ref_code, data_hash, gas_used, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [r.txHash, r.blockNumber, method, r.from, enterpriseId, refCode, dataHash, r.gasUsed, at],
  );
  return r;
}

async function info() {
  const [block, batches, shipments] = await Promise.all([provider.getBlockNumber(), contract.batchCount(), contract.shipmentCount()]);
  return {
    network: 'Hardhat Local Network',
    chainId: 31337,
    rpcUrl: config.rpcUrl,
    contractAddress: address,
    adminAddress: addressOf(0),
    blockNumber: block,
    batchCount: Number(batches),
    shipmentCount: Number(shipments),
  };
}

async function transactionDetail(hash) {
  const [tx, receipt] = await Promise.all([provider.getTransaction(hash), provider.getTransactionReceipt(hash)]);
  if (!tx || !receipt) return null;
  const parsed = contract.interface.parseTransaction({ data: tx.data, value: tx.value });
  const logs = receipt.logs.map((l) => {
    const p = contract.interface.parseLog(l);
    const args = {};
    p.fragment.inputs.forEach((inp, i) => { args[inp.name] = String(p.args[i]); });
    return { event: p.name, args };
  });
  return {
    hash: tx.hash,
    from: tx.from,
    to: tx.to,
    nonce: tx.nonce,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    status: receipt.status === 1 ? 'SUCCESS' : 'FAILED',
    gasUsed: Number(receipt.gasUsed),
    method: parsed ? parsed.name : null,
    events: logs,
  };
}

module.exports = { init, record, addressOf, info, transactionDetail, contract: () => contract };
