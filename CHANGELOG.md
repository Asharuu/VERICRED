# Changelog

All notable changes to the **VERICRED (Verified Credential: Proof of Achievement)** web application are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v1.3.0] - 2026-10-13

### Added
- **Tally Studied-DNA Design System (`tokens.css`, `src/app/globals.css`)**:
  - Implemented Hallmark `studied-DNA` tokens extracted from `https://www.usehallmark.com/examples/tally/` (`--color-paper-0: oklch(98.4% 0.005 258)`, `--color-accent: oklch(54.0% 0.220 268)`, `--color-companion: oklch(82.0% 0.180 130)`, `Geist`, `Geist Mono`, `Instrument Serif`).
  - Built Floating Pill Navigation (`N5`), Marquee Hero with radial grid mask & tilted live cryptographic receipt card (`.invoice`), infinite proof marquee, two-column Workbench (`.bench`), 3-column Proof Ledger (`.stats__grid`), 3-column Architecture Cards with Tier-A CSS Art (`.art-meter`, `.art-tiers`, `.art-invoice`), Role-based RBAC Bento Grid (`.pricing__grid`), Editorial Pull Quote, Dark Grid Callout Panel (`.cta__panel`), and Statement Footer (`Ft5`).
- **Complete 12-Table Relational Data Model (`src/lib/vericred-data.ts`)**:
  - Modeled all 12 database entities from SRS Section 4.1.2: `users`, `issuer_profiles`, `holder_profiles`, `issuance_batches`, `credentials`, `approval_requests`, `verifications`, `revocations`, `portfolios`, `portfolio_credentials`, `notifications`, and `audit_logs`.
  - Added deterministic SHA-256 hash generator (`computeDeterministicHash`), blockchain `TxHash` generator (`computeDeterministicTxHash`), IPFS CID generator (`computeDeterministicIpfsCid`), and 21×21 deterministic SVG QR Matrix generator (`getQrMatrix`).
- **All 10 SRS Use Cases & Gherkin Scenarios (`src/components/VericredApp.tsx`)**:
  - **UC-01 (`Menerbitkan Credential`)**: Single issuance form with real-time SHA-256 & QR generation, mandatory field validation, and CSV Batch Issuance (`BATCH-2025-089A`) with row-level error detection.
  - **UC-02 (`Memberikan Persetujuan Credential`)**: Multi-party approval queue supporting **Setujui** (transitions status to `Active` and mints `TxHash`) and **Tolak** (requires mandatory `rejection_reason`).
  - **UC-03 (`Mengelola Credential yang Diterbitkan`)**: Searchable and status-filterable (`Active`, `Pending Approval`, `Revoked`) issuer registry table.
  - **UC-04 (`Mencabut Credential`)**: On-chain credential revocation modal requiring mandatory `revocation_reason`, appending to `revocations` and `audit_logs`.
  - **UC-05 (`Melihat Credential Tersimpan`)**: Holder Achievement Vault displaying cryptographic proof metadata, SVG QR code, and JSON Proof download.
  - **UC-06 (`Mengelola Digital Portfolio`)**: Portfolio builder allowing Holders to create/update portfolios and toggle `Active` credentials while blocking `Revoked` credentials.
  - **UC-07 (`Membagikan Digital Portfolio`)**: Visibility controller (`Public` / `Private`), one-click URL copy, QR modal, and live Public vs Private access preview.
  - **UC-08 (`Memverifikasi Credential`)**: Public instant verification engine supporting Credential ID (`VC-2024-9981-AB4` / `ID_Valid_001`), Document Hash (`71a8...3b12`, `99c2...41de` / `ID_Revoked_002`), and simulated QR Scanner with tamper-evidence comparison.
  - **UC-09 (`Mengelola Data Pengguna`)**: Admin RBAC user & institution directory with creation modal, duplicate email guard, and account activation/deactivation toggle.
  - **UC-10 (`Memantau Aktivitas Sistem`)**: Immutable `audit_logs` monitor filterable by event category (`ISSUANCE`, `APPROVAL`, `VERIFICATION`, `REVOCATION`, `USER_MGMT`, `SECURITY`) and date.
- **Direct SRS Gherkin Routes (`src/app/...`)**:
  - Added route handlers for `/verifikasi`, `/issuer/[...slug]`, `/holder/[...slug]`, `/admin/[...slug]`, and `/p/[slug]`.
- **Command Palette (`⌘K`)**:
  - Added keyboard-accessible quick jumper (`Ctrl+K` / `⌘K`) to switch between all 10 SRS Use Cases and inspect sample credentials.

### Fixed
- **Browser Extension Hydration Attribute Mismatch (`src/app/layout.tsx`)**:
  - Added `suppressHydrationWarning` to `<html>` and `<body>` in `RootLayout` to prevent React 19 hydration warnings caused by browser extensions injecting custom attributes (`__processed_*__="true"`).

