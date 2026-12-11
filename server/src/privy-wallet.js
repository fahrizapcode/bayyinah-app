// Membuat server wallet Ethereum di Privy untuk menulis batch ke kontrak.
// Pemakaian: isi PRIVY_APP_ID dan PRIVY_APP_SECRET di server/.env, lalu
//   npm --prefix server run privy-wallet
import { config } from './config.js'
import { privyApi } from './privy.js'

const { appId, appSecret, walletId, apiUrl } = config.chain.privy

if (!appId || !appSecret) {
  console.error('Isi PRIVY_APP_ID dan PRIVY_APP_SECRET di server/.env dulu (dari dashboard.privy.io → App settings → Basics).')
  process.exit(1)
}

const request = privyApi({ appId, appSecret, apiUrl })

try {
  if (walletId) {
    const w = await request('GET', `/v1/wallets/${walletId}`)
    console.info(`PRIVY_WALLET_ID sudah diisi: ${w.id}`)
    console.info(`Alamat wallet        : ${w.address}`)
    console.info('\nKosongkan PRIVY_WALLET_ID kalau ingin membuat wallet baru.')
    process.exit(0)
  }

  const w = await request('POST', '/v1/wallets', { chain_type: 'ethereum', display_name: 'Bayyinah anchorer' })
  console.info('Server wallet Privy dibuat.\n')
  console.info(`  PRIVY_WALLET_ID=${w.id}`)
  console.info(`  Alamat         : ${w.address}\n`)
  console.info('Langkah berikutnya:')
  console.info('  1. Tambahkan PRIVY_WALLET_ID di atas ke server/.env (ANCHOR_PRIVATE_KEY boleh dikosongkan).')
  console.info('  2. Isi saldo ETH untuk gas ke alamat itu:')
  console.info('       Hardhat lokal : npm --prefix server run fund-local')
  console.info('       Base Sepolia  : kirim ETH testnet dari faucet ke alamat di atas')
  console.info(`  3. Deploy kontrak dengan wallet ini sebagai penulis batch:`)
  console.info(`       ANCHOR_ADDRESS=${w.address} lalu jalankan deploy di folder contracts/`)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
