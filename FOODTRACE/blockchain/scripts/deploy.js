const hre = require('hardhat');

async function main() {
  const contract = await hre.ethers.deployContract('FoodTraceability');
  await contract.waitForDeployment();
  console.log('FoodTraceability deployed to', await contract.getAddress());
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
