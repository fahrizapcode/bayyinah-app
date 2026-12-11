import { AbstractSigner, Transaction, getAddress, toQuantity } from 'ethers'

// Privy server wallet: private key dipegang Privy, bukan disimpan di server/.env.
// Server meminta Privy menandatangani transaksi (eth_signTransaction), lalu mengirimnya
// sendiri lewat RPC_URL. Karena Bayyinah yang mengirim, cara ini jalan di jaringan mana pun,
// termasuk Hardhat lokal, tanpa bergantung pada jaringan yang didukung Privy.
// Dokumentasi: https://docs.privy.io/wallets/using-wallets/ethereum/sign-a-transaction

const PRIVY_TIMEOUT_MS = 15000

export function privyApi({ appId, appSecret, apiUrl = 'https://api.privy.io' }) {
  const auth = 'Basic ' + Buffer.from(`${appId}:${appSecret}`).toString('base64')
  return async function request(method, path, body) {
    let res
    try {
      res = await fetch(apiUrl + path, {
        method,
        headers: { authorization: auth, 'privy-app-id': appId, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(PRIVY_TIMEOUT_MS),
      })
    } catch (err) {
      throw Object.assign(new Error(`Privy API unreachable: ${err.message}`), { code: 'PRIVY_UNREACHABLE' })
    }
    const text = await res.text()
    let json = {}
    try { json = JSON.parse(text) } catch { /* bukan JSON */ }
    if (!res.ok) {
      const detail = json.error || json.message || text.slice(0, 200)
      throw Object.assign(new Error(`Privy API ${res.status}: ${detail}`), { code: `PRIVY_${res.status}`, status: res.status })
    }
    return json
  }
}

// Signer ethers yang menandatangani lewat Privy. Contract.anchorBatch(...) dkk. tetap dipakai
// seperti biasa: ethers mengisi nonce, gas, dan chainId, lalu memanggil signTransaction di sini.
export class PrivySigner extends AbstractSigner {
  constructor(request, walletId, address, provider = null) {
    super(provider)
    this.request = request
    this.walletId = walletId
    this.address = getAddress(address)
  }

  connect(provider) {
    return new PrivySigner(this.request, this.walletId, this.address, provider)
  }

  async getAddress() {
    return this.address
  }

  async signTransaction(tx) {
    // ethers sudah melengkapi transaksi sebelum memanggil ini; lengkapi sendiri bila dipanggil langsung
    if (tx.nonce == null || tx.gasLimit == null || tx.chainId == null) tx = await this.populateTransaction(tx)
    // ethers mengirim objek Transaction (field-nya privat, tidak bisa di-spread); objek biasa diubah dulu
    const t = tx instanceof Transaction ? tx : Transaction.from({ ...tx, from: undefined })
    // tx.type bisa kosong; jenisnya ditentukan dari biaya gas yang diisi ethers (EIP-1559 atau gasPrice)
    const eip1559 = t.maxFeePerGas != null

    const transaction = {
      to: t.to,
      data: t.data,
      value: toQuantity(t.value),
      chain_id: Number(t.chainId),
      nonce: t.nonce,
      gas_limit: toQuantity(t.gasLimit),
      type: eip1559 ? 2 : 0,
    }
    if (eip1559) {
      transaction.max_fee_per_gas = toQuantity(t.maxFeePerGas)
      transaction.max_priority_fee_per_gas = toQuantity(t.maxPriorityFeePerGas)
    } else {
      transaction.gas_price = toQuantity(t.gasPrice)
    }

    const res = await this.request('POST', `/v1/wallets/${this.walletId}/rpc`, {
      method: 'eth_signTransaction',
      chain_type: 'ethereum',
      params: { transaction },
    })
    const raw = res?.data?.signed_transaction
    if (!raw) throw Object.assign(new Error('Privy returned no signed transaction'), { code: 'PRIVY_BAD_RESPONSE' })

    // Jangan kirim apa pun yang bukan persis transaksi yang kita minta
    const signed = Transaction.from(raw)
    const same = signed.from === this.address && signed.to === t.to && signed.data === t.data &&
      signed.value === t.value && signed.nonce === t.nonce && signed.chainId === t.chainId
    if (!same) throw Object.assign(new Error('Privy signed a different transaction than requested'), { code: 'PRIVY_MISMATCH' })
    return raw
  }

  async signMessage() {
    throw new Error('PrivySigner only signs transactions')
  }

  async signTypedData() {
    throw new Error('PrivySigner only signs transactions')
  }
}

// Mengambil alamat wallet dari Privy berdasarkan ID-nya
export async function privySigner({ appId, appSecret, walletId, apiUrl }, provider) {
  const request = privyApi({ appId, appSecret, apiUrl })
  const wallet = await request('GET', `/v1/wallets/${walletId}`)
  if (wallet.chain_type && wallet.chain_type !== 'ethereum') {
    throw Object.assign(new Error(`Privy wallet ${walletId} is ${wallet.chain_type}, not ethereum`), { code: 'PRIVY_WRONG_CHAIN_TYPE' })
  }
  return new PrivySigner(request, walletId, wallet.address, provider)
}
