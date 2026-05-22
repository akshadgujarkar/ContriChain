import hre from "hardhat";

async function main() {
  // Create contract factory
  const contriChain = await hre.ethers.getContractFactory("ContriChain");

  // Deploy contract
  const fairReward = await contriChain.deploy();

  // Wait for deployment
  await fairReward.waitForDeployment();

  // Get deployed address
  const deployedAddress = await fairReward.getAddress();

  console.log(`Fair address deployed to: ${deployedAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});