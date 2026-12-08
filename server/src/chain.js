import { Contract, JsonRpcProvider, Wallet, id as keccakText } from 'ethers'
import { config } from './config.js'

const ABI = [
  'function anchorBatch(bytes32 root, uint32 recordCount) returns (uint256)',
  'function setBadge(bytes32 ppiuId, uint8 newStatus, bytes32 reasonHash)',
  'function verifyRecord(uint256 batchId, bytes32 recordHash, bytes32[] proof) view returns (bool)',
  'function batchCount() view returns (uint256)',
  'function batchIdByRoot(bytes32 root) view returns (uint256)',
  'event BatchAnchored(uint256 indexed batchId, bytes32 indexed root, uint32 recordCount, uint64 anchoredAt)',
]

const EXPLORERS = {
  8453: 'https://basescan.org',
  84532: 'https://sepolia.basescan.org',
  42161: 'https://arbiscan.io',
  421614: 'https://sepolia.arbiscan.io',
}
const NETWORKS = { 8453: 'Base', 84532: 'Base Sepolia', 42161: 'Arbitrum One', 421614: 'Arbitrum Sepolia', 31337: 'Hardhat (local)' }

let client = null

// Tanpa RPC_URL, ANCHOR_PRIVATE_KEY, dan REGISTRY_ADDRESS, server berjalan dalam mode lokal:
// batch tetap dibuat dan bisa dicek, tapi tidak dikirim ke blockchain.
export function chainEnabled() {
  const c = config.chain
  return Boolean(c.rpcUrl && c.privateKey && c.registryAddress)
}

// Batas tunggu RPC supaya node yang mati atau macet tidak menggantung permintaan API
const RPC_TIMEOUT_MS = 5000

function withTimeout(promise, ms = RPC_TIMEOUT_MS) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`RPC did not answer within ${ms / 1000}s`), { code: 'TIMEOUT' })), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

async function getClient() {
  if (client) return client
  const provider = new JsonRpcProvider(config.chain.rpcUrl)
  let network
  try {
    network = await withTimeout(provider.getNetwork())
  } catch (err) {
    // Hentikan provider supaya tidak terus mencoba di latar belakang
    provider.destroy()
    throw err
  }
  const wallet = new Wallet(config.chain.privateKey, provider)
  const contract = new Contract(config.chain.registryAddress, ABI, wallet)
  client = { provider, wallet, contract, chainId: Number(network.chainId) }
  return client
}

// Endpoint chainInfo bersifat publik, dan URL RPC hosting sering memuat API key:
// tampilkan kode errornya saja, bukan pesan lengkap yang bisa memuat URL.
const errorText = (err) => String(err?.code || 'UNKNOWN_ERROR')

// mode: 'local' (chain belum dikonfigurasi), 'onchain', atau 'unreachable'
// (dikonfigurasi tapi node RPC tidak menjawab, misalnya Hardhat belum dijalankan)
export async function chainInfo() {
  if (!chainEnabled()) return { mode: 'local', network: null, chainId: null, registry: null, explorer: null }
  try {
    const c = await getClient()
    // Pastikan node masih hidup, bukan hanya pernah terhubung (Hardhat bisa dimatikan kapan saja)
    await withTimeout(c.provider.getBlockNumber())
    return { mode: 'onchain', network: NETWORKS[c.chainId] || `chain ${c.chainId}`, chainId: c.chainId, registry: config.chain.registryAddress, anchorer: c.wallet.address, explorer: EXPLORERS[c.chainId] || null }
  } catch (err) {
    return { mode: 'unreachable', network: null, chainId: null, registry: config.chain.registryAddress, explorer: null, error: errorText(err) }
  }
}

export const explorerTx = (chainId, txHash) => (EXPLORERS[chainId] && txHash ? `${EXPLORERS[chainId]}/tx/${txHash}` : null)

export async function anchorRoot(root, count) {
  const c = await getClient()
  const tx = await c.contract.anchorBatch(root, count)
  const receipt = await tx.wait()
  const log = receipt.logs.map((l) => { try { return c.contract.interface.parseLog(l) } catch { return null } }).find((l) => l?.name === 'BatchAnchored')
  return { chainId: c.chainId, txHash: receipt.hash, blockNumber: receipt.blockNumber, chainBatchId: log ? Number(log.args.batchId) : null }
}

// Nomor batch di kontrak untuk root ini (0 bila belum pernah ditulis)
export async function findBatchByRoot(root) {
  const c = await getClient()
  return { chainId: c.chainId, chainBatchId: Number(await c.contract.batchIdByRoot(root)) }
}

export async function pushBadge(ppiuChainId, badgeCode, note) {
  const c = await getClient()
  const tx = await c.contract.setBadge(ppiuChainId, badgeCode, keccakText(note))
  const receipt = await tx.wait()
  return { txHash: receipt.hash }
}

export async function verifyOnChain(chainBatchId, recordHash, proof) {
  const c = await getClient()
  return c.contract.verifyRecord(chainBatchId, recordHash, proof)
}
