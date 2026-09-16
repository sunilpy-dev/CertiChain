const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying CertiChain with account:", deployer.address);

  const CertiChain = await hre.ethers.getContractFactory("CertiChain");
  const certichain = await CertiChain.deploy(deployer.address);
  await certichain.waitForDeployment();

  const address = await certichain.getAddress();
  console.log("CertiChain deployed successfully to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
