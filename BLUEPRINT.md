# VERICRED — System Blueprint & Architecture

> **Document Version**: 1.3.0 (Aligned with SRS v1.3 — Kelompok 2, Universitas Airlangga)  
> **System Name**: VERICRED (Verified Credential: Proof of Achievement)  
> **Design System**: Hallmark `studied-DNA` (`https://www.usehallmark.com/examples/tally/`)

---

## 1. Architecture Overview

VERICRED is a web-based cryptographic credential issuance, storage, portfolio curation, and public verification platform built with **Next.js 15 (App Router)**, **React 19**, and **TypeScript**.

```mermaid
flowchart TB
    subgraph Client["Next.js 15 App Router + React 19 Client"]
        Hero["Tally Marquee Hero\nLive Cryptographic Receipt"]
        Verifier["Public Verifier Portal\n(UC-08: ID / Hash / QR)"]
        Issuer["Issuer Workbench\n(UC-01, UC-02, UC-03, UC-04)"]
        Holder["Holder Vault & Portfolio\n(UC-05, UC-06, UC-07)"]
        Admin["Admin RBAC & Audit Console\n(UC-09, UC-10)"]
        Schema["12-Table Relational Explorer\n(SRS Section 4.1.2)"]
    end

    subgraph CryptoEngine["Cryptographic & Ledger Simulation Layer (vericred-data.ts)"]
        SHA256["Deterministic SHA-256 Engine\n(64-hex Document Hash)"]
        Chain["Immutable Ledger / Smart Contract State\n(TxHash + Block Height)"]
        IPFS["Decentralized Metadata CID\n(ipfs://Qm...)"]
        QR["Deterministic 21x21 SVG QR Generator"]
    end

    Issuer --> SHA256
    SHA256 --> Chain
    SHA256 --> IPFS
    Chain --> QR
    Verifier --> Chain
    Holder --> QR
    Admin --> Chain
```

---

## 2. Directory & Module Structure

```text
d:\Proyek\.Website\VERICRED
├── tokens.css                          # Hallmark studied-DNA design tokens (Tally OKLCH palette & typography)
├── .hallmark/
│   └── log.json                        # Hallmark design memory log
├── src/
│   ├── app/
│   │   ├── globals.css                 # Tally-matched structural & component styles (N5 nav, .bench, .invoice, Ft5 footer)
│   │   ├── layout.tsx                  # Root HTML layout + Geist, Geist Mono, Instrument Serif font loading
│   │   ├── page.tsx                    # Main VERICRED workbench entrypoint
│   │   ├── verifikasi/page.tsx         # Direct route for UC-08 (/verifikasi)
│   │   ├── issuer/[...slug]/page.tsx   # Direct routes for UC-01..UC-04 (/issuer/terbitkan-credential, /issuer/approval, etc.)
│   │   ├── holder/[...slug]/page.tsx   # Direct routes for UC-05..UC-07 (/holder/credential, /holder/portfolio)
│   │   ├── admin/[...slug]/page.tsx    # Direct routes for UC-09..UC-10 (/admin/pengguna, /admin/log-aktivitas)
│   │   └── p/[slug]/page.tsx           # Public portfolio link route for UC-07 (/p/[slug])
│   ├── components/
│   │   ├── VericredApp.tsx             # Interactive multi-role workbench & landing experience
│   │   └── QrCodeSvg.tsx               # Crisp SVG QR Code component
│   └── lib/
│       └── vericred-data.ts            # 12 relational tables, SRS seed data, and cryptographic hash/QR utilities
├── CHANGELOG.md                        # Release history
└── BLUEPRINT.md                        # System architecture & module documentation
```

---

## 3. Relational Database Schema (SRS Section 4.1.2 — 12 Tables)

| # | Table Name | Primary Key | Key Foreign Keys & Purpose |
|---|---|---|---|
| 1 | `users` | `id` | Core identity, email, `role` (`Issuer`, `Holder`, `Admin`), `status` (`Active`, `Inactive`, `Suspended`) |
| 2 | `issuer_profiles` | `id` | `user_id -> users.id`, official `institution_name`, `accreditation_code`, `public_key` |
| 3 | `holder_profiles` | `id` | `user_id -> users.id`, `nim_or_nik`, `full_name`, `program_study`, `headline` |
| 4 | `issuance_batches` | `id` | `issuer_id -> issuer_profiles.id`, `batch_code`, `total_records`, `valid_records`, `failed_records`, `status` |
| 5 | `credentials` | `id` | `credential_code`, `holder_id`, `issuer_id`, `batch_id`, `document_hash`, `tx_hash`, `ipfs_cid`, `status` |
| 6 | `approval_requests` | `id` | `credential_id -> credentials.id`, `approver_name`, `status` (`Pending`, `Approved`, `Rejected`), `rejection_reason` |
| 7 | `verifications` | `id` | `credential_id -> credentials.id`, `method` (`ID_LOOKUP`, `HASH_MATCH`, `QR_SCAN`), `result_status` |
| 8 | `revocations` | `id` | `credential_id -> credentials.id`, `revoked_by`, `revocation_reason`, `revocation_tx_hash` |
| 9 | `portfolios` | `id` | `holder_id -> holder_profiles.id`, `title`, `slug`, `visibility` (`Public`, `Private`) |
| 10 | `portfolio_credentials` | `id` | `portfolio_id -> portfolios.id`, `credential_id -> credentials.id`, `display_order` |
| 11 | `notifications` | `id` | `user_id -> users.id`, `title`, `message`, `type`, `is_read` |
| 12 | `audit_logs` | `id` | `actor_id -> users.id`, `action_category`, `action_name`, `target_entity`, `ip_address` |

---

## 4. SRS Use Case Mapping (UC-01 to UC-10)

- **UC-01 (`Menerbitkan Credential`)**: Single & CSV Batch issuance (`/issuer/terbitkan-credential`, `/issuer/batch-issuance`).
- **UC-02 (`Memberikan Persetujuan Credential`)**: Multi-party approval workflow (`/issuer/approval`).
- **UC-03 (`Mengelola Credential yang Diterbitkan`)**: Searchable & status-filtered registry (`/issuer/kelola-credential`).
- **UC-04 (`Mencabut Credential`)**: Immutable revocation with mandatory reason (`/issuer/kelola-credential/detail`).
- **UC-05 (`Melihat Credential Tersimpan`)**: Holder cryptographic vault (`/holder/credential`).
- **UC-06 (`Mengelola Digital Portfolio`)**: Curated portfolio management (`/holder/portfolio`).
- **UC-07 (`Membagikan Digital Portfolio`)**: Public/Private link sharing & QR generation (`/p/[slug]`).
- **UC-08 (`Memverifikasi Credential`)**: Public zero-login verification by ID, SHA-256 Hash, or QR (`/verifikasi`).
- **UC-09 (`Mengelola Data Pengguna`)**: Admin user & role management (`/admin/pengguna`).
- **UC-10 (`Memantau Aktivitas Sistem`)**: System audit trail monitoring (`/admin/log-aktivitas`).
