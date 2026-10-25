# Bayyinah

Verifikasi bukti pemesanan umrah per jamaah. Bayyinah mengecek tiket, hotel Makkah, hotel Madinah, dan visa setiap jamaah ke sumber aslinya, mencatat setiap perubahan status sebagai hash di blockchain **Arbitrum**, dan menampilkannya ke jamaah dan keluarga. Bayyinah tidak pernah memegang dana jamaah.

```
.
├── src/         Frontend (React + Vite), bahasa Indonesia & Inggris
├── server/      Backend API (Node + Express + SQLite bawaan Node)
├── contracts/   Smart contract BayyinahRegistry (Solidity + Hardhat)
└── public/      Gambar dan logo
```

## Kebutuhan

- Node.js **22.13 atau lebih baru** (backend memakai `node:sqlite` bawaan Node)
- npm

## 1. Menjalankan secara lokal (tanpa blockchain)

Cara tercepat untuk mencoba semua alur.

```bash
npm run setup
```

```bash
cp server/.env.example server/.env
```

Di `server/.env`, kosongkan `RPC_URL`, `ANCHOR_PRIVATE_KEY`, dan `REGISTRY_ADDRESS`. Server lalu berjalan dalam **mode lokal**: batch Merkle tetap dibuat dan bisa dicek, tapi tidak dikirim ke chain.

```bash
npm run dev
```

Buka http://localhost:5173. Perintah ini menjalankan API di port 4000 dan web di port 5173 sekaligus. Database SQLite dibuat otomatis di `server/data/` dan diisi data contoh.

**Akun contoh** (mode demo mengisi kode OTP dan 2FA secara otomatis):

| Peran | Masuk di | Akun |
|---|---|---|
| Jamaah | `/cek` | kode `BYN-D8A7` (Ibu Siti) atau `BYN-2D0F` (Pak Darman); lihat tombol kode contoh di halaman |
| PPIU | `/mitra/masuk` | `admin@alhijrah-wisata.co.id` / `contoh-demo` |
| Verifikator | `/verifikator/masuk` | `verifikator@bayyinah.id` / `contoh-demo` |

Rahasia TOTP akun contoh ada di `server/src/seed.js`, kalau ingin memakai aplikasi autentikator sungguhan.

Untuk mengembalikan data ke kondisi awal:

```bash
npm --prefix server run reset
```

## 2. Menjalankan dengan blockchain lokal (Hardhat)

Mensimulasikan Arbitrum di komputer sendiri. Tidak perlu dompet atau ETH.

**Terminal 1**, jalankan node Hardhat dan biarkan tetap terbuka:

```bash
npm --prefix contracts run node
```

**Terminal 2**, deploy kontrak:

```bash
npm --prefix contracts run deploy:local
```

Salin alamat `BayyinahRegistry deployed to: 0x...` ke `server/.env`:

```env
RPC_URL=http://127.0.0.1:8545
# Akun #0 bawaan Hardhat (publik, hanya untuk node lokal)
ANCHOR_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
REGISTRY_ADDRESS=0x...
```

Lalu reset database dan jalankan aplikasi:

```bash
npm --prefix server run reset
```

```bash
npm run dev
```

Saat start, log API menampilkan `Chain: Hardhat (local)` dan batch pertama langsung ditulis ke kontrak. Di konsol verifikator ada panel **Batch on-chain** dengan tombol **Tulis batch sekarang**. Di halaman status jamaah, tombol **Cek keaslian** memverifikasi catatan langsung ke kontrak.

> Setiap kali node Hardhat di-restart, chain-nya kosong lagi. Deploy ulang kontrak, perbarui `REGISTRY_ADDRESS`, lalu reset database.

## 3. Deploy ke Arbitrum Sepolia (testnet)

1. **Siapkan dompet khusus** untuk Bayyinah (misalnya dari MetaMask), lalu ekspor private key-nya. Jangan pakai dompet pribadi.
2. **Isi ETH testnet Arbitrum Sepolia** dari faucet, misalnya lewat halaman faucet di [docs Arbitrum](https://docs.arbitrum.io/for-devs/dev-tools-and-resources/chain-info). Biaya deploy dan menulis batch di testnet sangat kecil.
3. **Isi konfigurasi kontrak:**

   ```bash
   cp contracts/.env.example contracts/.env
   ```

   Isi `DEPLOYER_PRIVATE_KEY`. Opsional: isi `ARBISCAN_API_KEY` supaya kode kontrak otomatis terverifikasi di Arbiscan.

4. **Deploy:**

   ```bash
   npm --prefix contracts run deploy:arbitrum-sepolia
   ```

5. **Sambungkan backend.** Di `server/.env`:

   ```env
   RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
   ANCHOR_PRIVATE_KEY=0x...   # kunci dompet yang punya ANCHOR_ROLE (default: deployer)
   REGISTRY_ADDRESS=0x...     # alamat dari langkah 4
   ```

6. Reset database dan jalankan `npm run dev`. Tautan transaksi di konsol verifikator dan di riwayat lencana akan membuka `sepolia.arbiscan.io`.

Untuk **Arbitrum One (mainnet)**, langkahnya sama dengan `npm --prefix contracts run deploy:arbitrum` dan `RPC_URL=https://arb1.arbitrum.io/rpc`. Pakai dompet terpisah untuk admin (`ADMIN_ADDRESS`) dan untuk backend penulis batch (`ANCHOR_ADDRESS`), supaya kunci di server tidak bisa mengubah peran.

## Cara kerja on-chain

1. Setiap perubahan status bukti (diunggah, terverifikasi, ditolak) dan setiap perubahan lencana PPIU menjadi satu **catatan**. Catatan berisi ID samaran jamaah (HMAC dengan salt rahasia), ID grup, jenis bukti, status, dan hash SHA-256 file bukti. Nama, nomor paspor, dan nomor HP **tidak pernah** masuk ke catatan.
2. Hash catatan (`keccak256`) dikumpulkan setiap `ANCHOR_INTERVAL_MINUTES` (default 60 menit) menjadi satu **Merkle root**, lalu ditulis ke `BayyinahRegistry.anchorBatch()` dalam **satu transaksi**. Biaya per jamaah jadi nyaris nol.
3. Perubahan lencana PPIU juga dikirim ke `setBadge()`, sehingga riwayatnya (termasuk pencabutan) tersimpan sebagai event.
4. Siapa pun bisa memanggil `verifyRecord(batchId, recordHash, proof)` di kontrak untuk membuktikan bahwa sebuah catatan memang ada di batch itu. Endpoint `GET /api/records/:hash` memberikan bukti Merkle-nya.

Kontrak: [contracts/contracts/BayyinahRegistry.sol](contracts/contracts/BayyinahRegistry.sol) · Penulis batch: [server/src/anchor.js](server/src/anchor.js) · Pohon Merkle: [server/src/merkle.js](server/src/merkle.js)

## API

| Metode & path | Akses | Fungsi |
|---|---|---|
| `GET /api/health` | publik | Status server dan mode chain |
| `GET /api/ppius` | publik | Daftar travel aktif dan lencananya |
| `GET /api/ppius/:id` | publik | Halaman lencana: grup aktif (tanpa data pribadi) dan riwayat lencana |
| `POST /api/ppius/register` | publik | Pendaftaran PPIU baru (status `pending`) |
| `GET /api/records/:hash` | publik | Catatan, batch, bukti Merkle, dan hasil cek ke kontrak |
| `POST /api/auth/login` → `POST /api/auth/2fa` | publik | Masuk PPIU/verifikator dengan kata sandi + TOTP |
| `POST /api/pilgrim/otp` → `POST /api/pilgrim/session` | publik | Masuk jamaah dengan OTP WhatsApp |
| `GET /api/pilgrim/me` | jamaah | Status 4 bukti, linimasa, setoran, keluarga |
| `POST /api/pilgrim/me/family`, `/me/reports` | jamaah | Tambah keluarga, laporkan data salah |
| `GET /api/ppiu/overview` | PPIU | Lencana dan semua grup |
| `POST /api/ppiu/groups` | PPIU | Buat grup keberangkatan |
| `GET /api/ppiu/groups/:id` | PPIU | Detail grup dan jamaah |
| `POST /api/ppiu/groups/:id/proofs` | PPIU | Unggah bukti (multipart; kontrak hotel wajib berupa file) |
| `POST /api/ppiu/pilgrims/:id/send-link` | PPIU | Kirim tautan status lewat WhatsApp |
| `GET /api/verifier/queue` | verifikator | Antrean bukti yang menunggu dicek |
| `POST /api/verifier/review` | verifikator | Setujui atau tolak bukti |
| `GET /api/verifier/audit` | verifikator | Jejak verifikasi |
| `GET /api/verifier/batches`, `POST /api/verifier/batches/anchor` | verifikator | Lihat batch on-chain, tulis batch sekarang |

## Tes

```bash
npm test
```

Menjalankan tes API backend (selalu mode lokal) dan tes smart contract.

## Yang masih tiruan di versi ini

- **WhatsApp:** pesan (OTP, tautan status, notifikasi) disimpan di tabel `outbox` dan ditulis ke log server, belum dikirim sungguhan.
- **Cek ke maskapai dan Nusuk:** kolom "Di sumber" di konsol verifikator masih terisi otomatis. Di pilot, verifikator mengeceknya manual sesuai PRD.
- **QR lencana:** gambar QR masih tiruan.
- **Impor Excel daftar jamaah** belum ada.
- **Mode demo** (`DEMO_MODE=true`) mengirim kode OTP dan 2FA di respons API. Set `false` di produksi, beserta `JWT_SECRET` dan `PSEUDONYM_SALT` yang acak.
- `DEMO_TODAY` mengunci tanggal "hari ini" supaya data contoh konsisten. Kosongkan untuk memakai tanggal asli.

> Catatan: PRD menyebut Stellar sebagai kandidat chain awal. Implementasi ini memakai Arbitrum. Desain batching Merkle-nya tidak terikat ke satu chain, jadi tetap bisa dipindah bila diperlukan.
