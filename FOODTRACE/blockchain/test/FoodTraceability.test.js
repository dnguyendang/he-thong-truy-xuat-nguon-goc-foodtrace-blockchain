const { expect } = require('chai');
const { ethers } = require('hardhat');

const h = (s) => ethers.id(s);
const q = (n) => BigInt(n) * 1000n;
const T = 1800000000;

describe('FoodTraceability', function () {
  let c, admin, a1, a2, b1, c1;

  beforeEach(async () => {
    [admin, a1, a2, b1, c1] = await ethers.getSigners();
    c = await ethers.deployContract('FoodTraceability');
    await c.registerEnterprise(a1.address, 'A1', true, T);
    await c.registerEnterprise(a2.address, 'A2', true, T);
    await c.registerEnterprise(b1.address, 'B1', false, T);
    await c.registerEnterprise(c1.address, 'C1', false, T);
  });

  async function transfer(id, from, to, batch, qty) {
    await c.connect(from).recordShipment(id, to.address, [batch], [q(qty)], h(id), T);
    await c.connect(to).confirmReceipt(id, [q(qty)], h(id + 'r'), T);
  }

  it('chỉ quản trị viên được đăng ký doanh nghiệp', async () => {
    await expect(c.connect(a1).registerEnterprise(admin.address, 'X', true, T)).to.be.reverted;
  });

  it('ghi nhận sản xuất và kiểm chứng hash', async () => {
    await expect(c.connect(a1).createProductionBatch('A111', q(100), h('A111'), T)).to.emit(c, 'BatchProduced');
    expect(await c.verifyBatchHash('A111', h('A111'))).to.equal(true);
    expect(await c.verifyBatchHash('A111', h('sua'))).to.equal(false);
    expect(await c.getBalance('A111', a1.address)).to.equal(q(100));
    await expect(c.connect(b1).createProductionBatch('X1', q(1), h('x'), T)).to.be.revertedWith('Khong co quyen san xuat ban dau');
  });

  it('xuất hàng chờ nhận và chỉ nhận một lần', async () => {
    await c.connect(a1).createProductionBatch('A111', q(100), h('A111'), T);
    await c.connect(a1).recordShipment('S1', b1.address, ['A111'], [q(60)], h('S1'), T);
    expect((await c.getShipment('S1')).status).to.equal(1n);
    expect(await c.getBalance('A111', b1.address)).to.equal(0n);
    await expect(c.connect(b1).createProcessedBatch('B1x', q(1), ['A111'], [q(1)], h('b'), T)).to.be.revertedWith('Khong du ton kho nguyen lieu');
    await expect(c.connect(c1).confirmReceipt('S1', [q(60)], h('r'), T)).to.be.revertedWith('Chi ben nhan duoc xac nhan');
    await c.connect(b1).confirmReceipt('S1', [q(55)], h('r'), T);
    expect(await c.getBalance('A111', b1.address)).to.equal(q(55));
    expect(await c.getBalance('A111', a1.address)).to.equal(q(40));
    await expect(c.connect(b1).confirmReceipt('S1', [q(55)], h('r'), T)).to.be.revertedWith('Phieu khong o trang thai cho nhan');
  });

  it('từ chối nhận hàng hoàn lại tồn kho', async () => {
    await c.connect(a1).createProductionBatch('A111', q(100), h('A111'), T);
    await c.connect(a1).recordShipment('S1', b1.address, ['A111'], [q(30)], h('S1'), T);
    await c.connect(b1).rejectShipment('S1', h('r'), T);
    expect((await c.getShipment('S1')).status).to.equal(3n);
    expect(await c.getBalance('A111', a1.address)).to.equal(q(100));
  });

  it('lưu quan hệ nguyên liệu nhiều cấp', async () => {
    await c.connect(a1).createProductionBatch('A111', q(100), h('1'), T);
    await c.connect(a2).createProductionBatch('A222', q(100), h('2'), T);
    await transfer('S1', a1, b1, 'A111', 100);
    await transfer('S2', a2, b1, 'A222', 50);
    await c.connect(b1).createProcessedBatch('B111', q(50), ['A111', 'A222'], [q(50), q(25)], h('3'), T);
    const inputs = await c.getBatchInputs('B111');
    expect(inputs.map((i) => i.batchId)).to.deep.equal(['A111', 'A222']);
    expect(inputs[1].quantity).to.equal(q(25));
    expect(await c.getBalance('A222', b1.address)).to.equal(q(25));
    expect(await c.getBatchOutputs('A111')).to.deep.equal(['B111']);
    await expect(c.connect(b1).createProcessedBatch('B112', q(10), ['A222'], [q(26)], h('4'), T)).to.be.reverted;
  });

  it('chặn sử dụng lô đã thu hồi', async () => {
    await c.connect(a1).createProductionBatch('A111', q(100), h('1'), T);
    await c.connect(a1).recallBatch('E1', 'A111', h('recall'), T);
    expect(await c.verifyEventHash('E1', h('recall'))).to.equal(true);
    await expect(c.connect(a1).recordShipment('S1', b1.address, ['A111'], [q(1)], h('s'), T)).to.be.revertedWith('Lo hang da bi thu hoi');
  });
});
