import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { Transaction, Wallet } from 'ethers'

// Selalu mode lokal kecuali tes mengaturnya sendiri: nilai kosong mencegah dotenv mengisi dari server/.env
for (const k of ['RPC_URL', 'ANCHOR_PRIVATE_KEY', 'REGISTRY_ADDRESS', 'PRIVY_APP_ID', 'PRIVY_APP_SECRET', 'PRIVY_WALLET_ID']) process.env[k] = ''

const { privyApi, PrivySigner, privySigner } = await import('../src/privy.js')
const { config } = await import('../src/config.js')
const { chainEnabled, signerKind, privyConfigProblem } = await import('../src/chain.js')

// Privy tiruan: menandatangani dengan kunci uji, bentuk respons mengikuti docs Privy
const privyKey = Wallet.createRandom()
const otherKey = Wallet.createRandom()
const APP = { appId: 'app-test', appSecret: 'secret-test' }
let server, apiUrl, lastRequest, signWith = privyKey

before(async () => {
  server = http.createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    lastRequest = { method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null }
    const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    const auth = 'Basic ' + Buffer.from(`${APP.appId}:${APP.appSecret}`).toString('base64')
    if (req.headers.authorization !== auth || req.headers['privy-app-id'] !== APP.appId) return send(401, { error: 'Invalid app ID or app secret.' })
    if (req.method === 'GET' && req.url === '/v1/wallets/w1') return send(200, { id: 'w1', address: privyKey.address, chain_type: 'ethereum' })
    if (req.method === 'GET' && req.url === '/v1/wallets/sol') return send(200, { id: 'sol', address: 'So1ana', chain_type: 'solana' })
    if (req.method === 'POST' && req.url === '/v1/wallets/w1/rpc') {
      const t = lastRequest.body.params.transaction
      const signed = await signWith.signTransaction(Transaction.from({
        to: t.to, data: t.data, value: BigInt(t.value), chainId: BigInt(t.chain_id), nonce: t.nonce, gasLimit: BigInt(t.gas_limit), type: t.type,
        maxFeePerGas: BigInt(t.max_fee_per_gas), maxPriorityFeePerGas: BigInt(t.max_priority_fee_per_gas),
      }))
      return send(200, { method: 'eth_signTransaction', data: { signed_transaction: signed, encoding: 'rlp' } })
    }
    send(404, { error: 'not found' })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  apiUrl = `http://127.0.0.1:${server.address().port}`
})

after(() => server.close())

const tx = {
  to: '0x5FbDB2315678afecb367f032d93F642f64180aa3', data: '0x1234abcd', value: 0n, chainId: 84532n,
  nonce: 7, gasLimit: 100000n, maxFeePerGas: 2_000_000_000n, maxPriorityFeePerGas: 1_000_000n, type: 2,
}

test('Privy signs the exact transaction requested, with app credentials', async () => {
  signWith = privyKey
  const signer = await privySigner({ ...APP, walletId: 'w1', apiUrl })
  assert.equal(await signer.getAddress(), privyKey.address)

  const raw = await signer.signTransaction(tx)
  const req = lastRequest
  assert.equal(req.url, '/v1/wallets/w1/rpc')
  assert.equal(req.headers['privy-app-id'], 'app-test')
  assert.equal(req.body.method, 'eth_signTransaction')
  assert.deepEqual(req.body.params.transaction, {
    to: tx.to, data: tx.data, value: '0x0', chain_id: 84532, nonce: 7, gas_limit: '0x186a0', type: 2,
    max_fee_per_gas: '0x77359400', max_priority_fee_per_gas: '0xf4240',
  })

  const decoded = Transaction.from(raw)
  assert.equal(decoded.from, privyKey.address)
  assert.equal(decoded.nonce, 7)
  assert.equal(decoded.chainId, 84532n)
})

test('a signature from a different key is never accepted', async () => {
  signWith = otherKey
  try {
    const signer = new PrivySigner(privyApi({ ...APP, apiUrl }), 'w1', privyKey.address)
    await assert.rejects(signer.signTransaction(tx), { code: 'PRIVY_MISMATCH' })
  } finally {
    signWith = privyKey
  }
})

test('wrong credentials and non-Ethereum wallets are rejected with a clear code', async () => {
  await assert.rejects(privySigner({ appId: 'app-test', appSecret: 'wrong', walletId: 'w1', apiUrl }), { code: 'PRIVY_401' })
  await assert.rejects(privySigner({ ...APP, walletId: 'sol', apiUrl }), { code: 'PRIVY_WRONG_CHAIN_TYPE' })
  await assert.rejects(privySigner({ ...APP, walletId: 'w1', apiUrl: 'http://127.0.0.1:1' }), { code: 'PRIVY_UNREACHABLE' })
  await assert.rejects(new PrivySigner(privyApi({ ...APP, apiUrl }), 'w1', privyKey.address).signMessage('hi'))
})

test('Privy is used when fully configured, takes precedence over a key, and half-filled config is flagged', () => {
  const saved = structuredClone(config.chain)
  try {
    Object.assign(config.chain, { rpcUrl: 'http://127.0.0.1:8545', registryAddress: tx.to, privateKey: '' })
    assert.equal(signerKind(), null)
    assert.equal(chainEnabled(), false)

    config.chain.privateKey = Wallet.createRandom().privateKey
    assert.equal(signerKind(), 'key')

    Object.assign(config.chain.privy, { appId: 'app', appSecret: 'secret', walletId: 'w1' })
    assert.equal(signerKind(), 'privy')
    assert.equal(chainEnabled(), true)
    assert.equal(privyConfigProblem(), null)

    config.chain.privy.appSecret = ''
    assert.equal(signerKind(), null)
    assert.match(privyConfigProblem(), /must all be set/)
  } finally {
    Object.assign(config.chain, saved)
    Object.assign(config.chain.privy, saved.privy)
  }
})
