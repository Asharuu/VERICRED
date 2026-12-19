# VERICRED: Proof of Achievement

Proyek UTS Kelompok 2 Mata Kuliah **Rekayasa Kebutuhan Perangkat Lunak (RKPL)** — Program Studi Teknik Informatika, Universitas Airlangga (UNAIR).

**VERICRED (Verified Credential: Proof of Achievement)** adalah prototipe aplikasi web untuk menerbitkan, mengelola, menyimpan, membagikan, dan memverifikasi *credential* digital (*Soulbound Credential*) sebagai bukti pencapaian akademik maupun profesional. Implementasi ini selaras dengan dokumen **Software Requirements Specification (SRS) Version 1.3** ([UTS_Kelompok 2_VERICRED.pdf](UTS_Kelompok%202_VERICRED.pdf)), dibangun menggunakan **Next.js 15 (App Router)**, **React 19**, **TypeScript**, dan **Tailwind CSS v4**, lengkap dengan simulasi lapisan kriptografi serta basis data relasional 12 tabel di sisi klien.

---

## Identitas Kelompok 2

| No | NIM | Nama Lengkap |
| :---: | :---: | :--- |
| 1 | `434251001` | Altaf Muhammad Hermansyah |
| 2 | `434251014` | Ahmad Maulana Nugroho |
| 3 | `434251023` | Azuan Syahril |
| 4 | `434251024` | Hanif Ahmad Sangaji |
| 5 | `434251026` | **Ahmad Shafy Al Rahman** |

| Atribut | Keterangan |
| :--- | :--- |
| **Program Studi** | Teknik Informatika — Universitas Airlangga (UNAIR) |
| **Mata Kuliah** | Rekayasa Kebutuhan Perangkat Lunak (RKPL) |
| **Jenis Proyek** | Proyek UTS Kelompok 2 (SRS v1.3 & Prototipe Web) |
| **Dokumen Spesifikasi** | [UTS_Kelompok 2_VERICRED.pdf](UTS_Kelompok%202_VERICRED.pdf) · [BLUEPRINT.md](BLUEPRINT.md) · [CHANGELOG.md](CHANGELOG.md) |

---

## Fitur Utama (Pemetaan SRS UC-01 s/d UC-10)

| Kode | Use Case | Rute Langsung | Keterangan Implementasi |
| :--- | :--- | :--- | :--- |
| **UC-01** | **Menerbitkan Credential (Satuan & Batch CSV)** | `/issuer/terbitkan-credential`, `/issuer/batch-issuance` | Formulir penerbitan satuan dengan generasi *hash* 64-hex deterministik, IPFS CID, dan QR SVG 21×21, serta impor *batch* CSV dengan validasi kesalahan per baris. |
| **UC-02** | **Memberikan Persetujuan Credential** | `/issuer/approval` | Antrean *Multi-Level Approval* bagi otoritas institusi (Kaprodi/Dekan) untuk menyetujui (*mint* `TxHash`) atau menolak pengajuan dengan alasan penolakan wajib. |
| **UC-03** | **Mengelola Credential yang Diterbitkan** | `/issuer/kelola-credential` | Tabel registri *credential* terbitan Issuer dengan fitur pencarian dan filter status (`Valid`, `Pending Review`, `Revoked`, `Rejected`, `Draft`). |
| **UC-04** | **Mencabut Credential** | `/issuer/kelola-credential` | Pencabutan *credential* dengan nomor SK dan alasan wajib; mencatat transaksi pencabutan ke tabel `revocations` dan `audit_logs`. |
| **UC-05** | **Melihat Credential Tersimpan** | `/holder/credential` | Vault milik Holder untuk melihat seluruh *credential* yang diterima beserta metadata kriptografi, QR Code SVG, dan unduhan JSON Proof. |
| **UC-06** | **Mengelola Digital Portfolio** | `/holder/portfolio` | Penyusunan kurasi *Digital Portfolio* dari *credential* berstatus valid dan penolakan *credential* yang telah dicabut. |
| **UC-07** | **Membagikan Digital Portfolio** | `/p/[slug]` | Pengaturan visibilitas portofolio (`Publik` / `Privat`), salin tautan cepat, QR Code portofolio, serta pratinjau tampilan publik. |
| **UC-08** | **Memverifikasi Credential** | `/verifikasi` | Portal verifikasi publik tanpa login menggunakan VC-ID, SHA-256 Document Hash, atau simulasi pindai QR Code untuk memeriksa status keaslian (`VALID` / `REVOKED` / `TIDAK DITEMUKAN`). |
| **UC-09** | **Mengelola Data Pengguna** | `/admin/pengguna` | Direktori manajemen akun & institusi berbasis RBAC (`ISSUER`, `HOLDER`, `ADMIN`, `VERIFIER`) dengan validasi duplikasi email dan pengaturan status akun. |
| **UC-10** | **Memantau Aktivitas Sistem** | `/admin/log-aktivitas` | Pemantauan jejak audit (`audit_logs`) yang dapat difilter berdasarkan kategori aksi (`Issuance`, `Batch Issuance`, `Approval`, `Revocation`, `Verification`, `User Management`, `Portfolio`). |

Selain seluruh *use case* di atas, halaman utama (`/`) menyediakan **Command Palette** (`Ctrl + K` / `⌘ + K`) untuk berpindah antar portal dan **12-Table Relational Schema Explorer** yang memvisualisasikan seluruh entitas basis data SRS secara langsung.

---

## Teknologi yang Digunakan

| Komponen | Teknologi |
| :--- | :--- |
| **Framework & Runtime** | Next.js `^15.3.0` (App Router), React `^19.1.0`, TypeScript `^5.8.2` |
| **Styling & Design Tokens** | Tailwind CSS `^4.1.0` (`@tailwindcss/postcss`), `lucide-react` `^1.16.0`, token CSS OKLCH di [tokens.css](tokens.css) (`Geist`, `Geist Mono`, `Instrument Serif`) |
| **Lapisan Kriptografi & Data** | Simulasi sisi klien di [src/lib/vericred-data.ts](src/lib/vericred-data.ts): *deterministic hash* 64-hex (`deterministicHex`), IPFS CID (`generateIpfsCid`), generator matriks QR 21×21 (`getQrMatrix`), dan *seed data* 12 tabel relasional |

> **Catatan Arsitektur:** Seluruh proses pencatatan *ledger*, IPFS CID, dan penyimpanan 12 tabel relasional pada versi prototipe akademik ini berjalan secara deterministik di sisi klien (*in-memory state*), sehingga seluruh alur UC-01 s/d UC-10 dapat didemonstrasikan langsung tanpa ketergantungan server *database* atau node *blockchain* eksternal.

---

## Arsitektur & ERD (12 Tabel Relasional — SRS Bab 4.1.2)

```mermaid
erDiagram
    users ||--o| issuer_profiles : "profil_issuer"
    users ||--o| holder_profiles : "profil_holder"
    users ||--o{ notifications : "menerima"
    users ||--o{ audit_logs : "mencatat"
    issuer_profiles ||--o{ issuance_batches : "membuat"
    issuer_profiles ||--o{ credentials : "menerbitkan"
    holder_profiles ||--o{ credentials : "memiliki"
    holder_profiles ||--o{ portfolios : "menyusun"
    issuance_batches ||--o{ credentials : "mengelompokkan"
    credentials ||--o{ approval_requests : "diajukan"
    credentials ||--o{ verifications : "diverifikasi"
    credentials ||--o| revocations : "dicabut"
    portfolios ||--o{ portfolio_credentials : "memuat"
    credentials ||--o{ portfolio_credentials : "ditampilkan"
```

Daftar lengkap 12 entitas pada [src/lib/vericred-data.ts](src/lib/vericred-data.ts):
`users`, `issuer_profiles`, `holder_profiles`, `issuance_batches`, `credentials`, `approval_requests`, `verifications`, `revocations`, `portfolios`, `portfolio_credentials`, `notifications`, dan `audit_logs`.

---

## Struktur Direktori

```text
VERICRED/
├── .hallmark/
│   └── log.json                       # Catatan sistem desain
├── src/
│   ├── app/
│   │   ├── admin/[...slug]/page.tsx   # Rute Admin RBAC & Audit (UC-09, UC-10)
│   │   ├── holder/[...slug]/page.tsx  # Rute Holder Vault & Portfolio (UC-05, UC-06)
│   │   ├── issuer/[...slug]/page.tsx  # Rute Issuer Workbench (UC-01..UC-04)
│   │   ├── p/[slug]/page.tsx          # Pratinjau Portofolio Publik (UC-07)
│   │   ├── verifikasi/page.tsx        # Portal Verifikasi Publik (UC-08)
│   │   ├── globals.css                # Gaya komponen dan layout utama
│   │   ├── layout.tsx                 # Root layout & font Google
│   │   └── page.tsx                   # Beranda & workbench interaktif
│   ├── components/
│   │   ├── QrCodeSvg.tsx              # Renderer SVG QR Code 21x21
│   │   └── VericredApp.tsx            # Aplikasi multi-portal & Command Palette
│   └── lib/
│       └── vericred-data.ts           # Model 12 tabel, seed data SRS, utilitas hash & QR
├── BLUEPRINT.md                       # Dokumentasi arsitektur & pemetaan SRS
├── CHANGELOG.md                       # Riwayat rilis v1.3.0
├── UTS_Kelompok 2_VERICRED.pdf        # Dokumen SRS v1.3 resmi Kelompok 2 (73 halaman)
├── tokens.css                         # Token desain OKLCH & tipografi
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

---

## Panduan Instalasi & Menjalankan di Lokal

### Prasyarat
- **Node.js** 20+ dan **npm** (selaras dengan `@types/node` `^22.14.0` dan `package-lock.json`).

### Langkah Menjalankan
1. Clone repositori dan masuk ke direktori proyek:
   ```bash
   git clone https://github.com/Asharuu/VERICRED.git
   cd VERICRED
   ```
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan server pengembangan lokal:
   ```bash
   npm run dev
   ```
4. Buka aplikasi di browser pada `http://localhost:3000`.

### Perintah Tambahan (`package.json`)
```bash
npm run build   # Build produksi Next.js
npm run start   # Jalankan hasil build produksi
npm run lint    # Periksa linting Next.js
```

---

## Data Uji & Skenario Pengujian (Seed SRS)

Aplikasi memuat data *seed* bawaan di [src/lib/vericred-data.ts](src/lib/vericred-data.ts) untuk langsung menguji skenario verifikasi dan persetujuan tanpa perlu registrasi:

| Jenis Uji | Kode / Rute | Status / Keterangan |
| :--- | :--- | :--- |
| **Verifikasi Valid (UC-08)** | `VC-2024-9981-AB4` atau `ID_Valid_001` | **VALID & TERVERIFIKASI** — Sertifikat Kompetensi Pengembang Piranti Lunak (Budi Santoso, BSND) |
| **Verifikasi Ijazah (UC-08)** | `VC-2023-0881` | **VALID & TERVERIFIKASI** — Ijazah Sarjana Komputer (Rian Hidayat, Universitas Airlangga) |
| **Verifikasi Transkrip (UC-08)** | `71a8...3b12` | **VALID & TERVERIFIKASI** — Transkrip Akademik Digital (Budi Pratama) |
| **Verifikasi Dicabut (UC-08)** | `99c2...41de` atau `ID_Revoked_002` | **REVOKED (DICABUT)** — SKPI Siti Aminah (SK Rektor No. 042/SK/REV/2024) |
| **Antrean Approval (UC-02)** | `BATCH-2025-089A` | **Pending Review** — Batch 42 Ijazah Sarjana Terapan TI 2024 |
| **Portofolio Publik (UC-07)** | `/p/rian-hidayat` | Pratinjau portofolio publik milik Rian Hidayat, S.Kom. |
| **Pintasan Cepat** | `Ctrl + K` / `⌘ + K` | Membuka Command Palette untuk lompat ke UC-01 s/d UC-10 |
