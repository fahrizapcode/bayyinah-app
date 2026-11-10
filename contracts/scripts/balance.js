// Menampilkan alamat dan saldo dompet deployer di jaringan yang dipilih (--network).
// Dipakai untuk memastikan ETH testnet dari faucet sudah masuk sebelum deploy.
const hre = require('hardhat')

async function main() {
  const signers = await hre.ethers.getSigners()
  if (signers.length === 0) {
    console.error('DEPLOYER_PRIVATE_KEY di contracts/.env masih kosong.')
    process.exitCode = 1
    return
  }
  const [deployer] = signers
  const balance = await hre.ethers.provider.getBalance(deployer.address)
  console.log(`Network : ${hre.network.name}`)
  console.log(`Alamat  : ${deployer.address}`)
  console.log(`Saldo   : ${hre.ethers.formatEther(balance)} ETH`)
  if (balance === 0n) console.log('\nSaldo masih 0. Isi dulu dari faucet sebelum deploy.')
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
