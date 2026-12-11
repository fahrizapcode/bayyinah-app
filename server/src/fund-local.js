// Mengisi saldo ETH penulis batch di node Hardhat lokal, dari akun #0 bawaan Hardhat.
// Hanya untuk Hardhat (chainId 31337): kunci akun #0 itu publik dan tidak boleh dipakai di jaringan lain.
// Pemakaian: npm --prefix server run fund-local [jumlah ETH, default 10]
import { JsonRpcProvider, Wallet, formatEther, parseEther } from 'ethers'
import { config } from './config.js'
import { signerKind } from './chain.js'
import { privySigner } from './privy.js'

const HARDHAT_ACCOUNT_0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const amount = parseEther(process.argv[2] || '10')

try {
  if (!config.chain.rpcUrl) throw new Error('RPC_URL is empty in server/.env (local Hardhat: http://127.0.0.1:8545)')
  const provider = new JsonRpcProvider(config.chain.rpcUrl)
  const { chainId } = await provider.getNetwork()
  if (chainId !== 31337n) throw new Error(`RPC_URL points at chain ${chainId}, not local Hardhat (31337). Use a faucet for testnets.`)

  const kind = signerKind()
  if (!kind) throw new Error('No anchorer configured: set PRIVY_* or ANCHOR_PRIVATE_KEY in server/.env')
  const to = kind === 'privy'
    ? await (await privySigner(config.chain.privy, provider)).getAddress()
    : new Wallet(config.chain.privateKey).address

  const funder = new Wallet(HARDHAT_ACCOUNT_0, provider)
  const tx = await funder.sendTransaction({ to, value: amount })
  await tx.wait()
  console.info(`Sent ${formatEther(amount)} ETH to ${to} (${kind === 'privy' ? 'Privy server wallet' : 'ANCHOR_PRIVATE_KEY'})`)
  console.info(`Balance now: ${formatEther(await provider.getBalance(to))} ETH`)
  provider.destroy()
} catch (err) {
  console.error(err.shortMessage || err.message)
  process.exit(1)
}
