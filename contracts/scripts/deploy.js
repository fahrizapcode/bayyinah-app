// Deploy BayyinahRegistry.
// ANCHOR_ADDRESS = alamat dompet backend yang menulis batch (default: deployer).
// ADMIN_ADDRESS  = alamat admin yang bisa mengatur peran (default: deployer).
const hre = require('hardhat')

async function main() {
  const [deployer] = await hre.ethers.getSigners()
  const admin = process.env.ADMIN_ADDRESS || deployer.address
  const anchorer = process.env.ANCHOR_ADDRESS || deployer.address

  console.log(`Network   : ${hre.network.name} (chainId ${hre.network.config.chainId ?? 31337})`)
  console.log(`Deployer  : ${deployer.address}`)
  console.log(`Admin     : ${admin}`)
  console.log(`Anchorer  : ${anchorer}`)

  const Registry = await hre.ethers.getContractFactory('BayyinahRegistry')
  const registry = await Registry.deploy(admin, anchorer)
  await registry.waitForDeployment()
  const address = await registry.getAddress()

  console.log(`\nBayyinahRegistry deployed to: ${address}`)
  console.log(`Set REGISTRY_ADDRESS=${address} in server/.env`)

  if (['baseSepolia', 'base', 'arbitrumSepolia', 'arbitrumOne'].includes(hre.network.name) && (process.env.ETHERSCAN_API_KEY || process.env.ARBISCAN_API_KEY)) {
    console.log('\nWaiting 5 confirmations before verifying on the block explorer...')
    await registry.deploymentTransaction().wait(5)
    await hre.run('verify:verify', { address, constructorArguments: [admin, anchorer] })
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
