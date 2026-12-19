// VERICRED — 12-Table Relational Data Model & Cryptographic Helpers
// Based on SRS Version 1.3 (Kelompok 2 — Universitas Airlangga)

export type UserRole = "ISSUER" | "HOLDER" | "ADMIN" | "VERIFIER";
export type UserStatus = "Active" | "Pending" | "Suspended";
export type CredentialStatus = "Valid" | "Pending Review" | "Revoked" | "Rejected" | "Draft";

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  google_id: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export interface IssuerProfileRecord {
  id: number;
  user_id: number;
  organization_name: string;
  organization_type: string;
  did: string;
  description: string;
  website: string;
  verification_status: "Verified" | "Pending" | "Suspended";
  verified_at: string;
}

export interface HolderProfileRecord {
  id: number;
  user_id: number;
  did: string;
  institution: string;
  study_program: string;
  identity_number: string;
  wallet_address: string;
  headline: string;
  bio: string;
}

export interface IssuanceBatchRecord {
  id: number;
  issuer_id: number;
  batch_code: string;
  title: string;
  description: string;
  issuance_type: "Single" | "Batch";
  total_credentials: number;
  status: "Issued" | "Pending Review" | "Approved" | "Rejected";
  merkle_root: string;
  proposer_name: string;
  approver_label: string;
  created_at: string;
  completed_at: string | null;
}

export interface CredentialRecord {
  id: number;
  vc_code: string;
  alias_code?: string; // e.g., ID_Valid_001 or ID_Revoked_002 from SRS Gherkin
  issuance_batch_id: number | null;
  issuer_id: number;
  holder_id: number;
  holder_name: string;
  holder_identity: string;
  holder_email: string;
  issuer_name: string;
  issuer_did: string;
  title: string;
  description: string;
  credential_type: string;
  level: string;
  evaluation_result: string;
  issued_at: string;
  expired_at: string;
  status: CredentialStatus;
  credential_hash: string;
  qr_code: string;
  ipfs_uri: string;
  blockchain_tx_hash: string;
  visibility: "Publik" | "Privat";
  zkp_redacted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequestRecord {
  id: number;
  credential_id: number | null;
  batch_id: number | null;
  reference_code: string;
  title: string;
  recipient_summary: string;
  proposer_name: string;
  approver_id: number;
  approver_role: string;
  approval_level: number;
  max_level: number;
  status: "Pending Review" | "Approved" | "Rejected";
  note: string;
  requested_at: string;
  responded_at: string | null;
}

export interface VerificationRecord {
  id: number;
  credential_id: number | null;
  vc_code: string;
  credential_title: string;
  verifier_id: number | null;
  verification_method: "QR Code" | "Hash ID";
  result: "VALID & TERVERIFIKASI" | "REVOKED (DICABUT)" | "TIDAK DITEMUKAN";
  ip_address: string;
  user_agent: string;
  verified_at: string;
}

export interface RevocationRecord {
  id: number;
  credential_id: number;
  vc_code: string;
  revoked_by: number;
  sk_number: string;
  reason: string;
  blockchain_tx_hash: string;
  revoked_at: string;
}

export interface PortfolioRecord {
  id: number;
  holder_id: number;
  title: string;
  description: string;
  slug: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface PortfolioCredentialRecord {
  portfolio_id: number;
  credential_id: number;
  display_order: number;
  is_highlighted: boolean;
}

export interface NotificationRecord {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: "ISSUANCE" | "APPROVAL" | "REVOCATION" | "SYSTEM";
  is_read: boolean;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  user_id: number | null;
  actor_name: string;
  actor_role: string;
  action: "Issuance" | "Batch Issuance" | "Approval" | "Revocation" | "Verification" | "User Management" | "Portfolio";
  entity_type: string;
  entity_id: string;
  details: string;
  ip_address: string;
  created_at: string;
}

export interface VericredDatabase {
  users: UserRecord[];
  issuer_profiles: IssuerProfileRecord[];
  holder_profiles: HolderProfileRecord[];
  issuance_batches: IssuanceBatchRecord[];
  credentials: CredentialRecord[];
  approval_requests: ApprovalRequestRecord[];
  verifications: VerificationRecord[];
  revocations: RevocationRecord[];
  portfolios: PortfolioRecord[];
  portfolio_credentials: PortfolioCredentialRecord[];
  notifications: NotificationRecord[];
  audit_logs: AuditLogRecord[];
}

// Deterministic Hash & Cryptographic Generators
export function deterministicHex(input: string, length = 64): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  let hex = "";
  let seedA = h1 >>> 0;
  let seedB = h2 >>> 0;
  while (hex.length < length) {
    seedA = Math.imul(seedA ^ (seedA >>> 15), 2246822507) >>> 0;
    seedB = Math.imul(seedB ^ (seedB >>> 13), 3266489909) >>> 0;
    hex += (seedA ^ seedB).toString(16).padStart(8, "0");
  }
  return "0x" + hex.slice(0, length);
}

export function generateIpfsCid(input: string): string {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const hex = deterministicHex(input, 48).slice(2);
  let out = "ipfs://Qm";
  for (let i = 0; i < 44; i++) {
    const code = parseInt(hex.slice((i % 22) * 2, (i % 22) * 2 + 2), 16) || i * 7;
    out += alphabet[(code + i * 13) % alphabet.length];
  }
  return out;
}

// Generates a 21x21 QR Code Matrix with authentic 7x7 Finder Patterns
export function getQrMatrix(seed: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr >= 0 && rr < size && cc >= 0 && cc < size) {
          reserved[rr][cc] = true;
          if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
            const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
            const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            matrix[rr][cc] = isBorder || isInner;
          }
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  const hash = deterministicHex(seed, 128).slice(2);
  let bitIdx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c]) {
        const nibble = parseInt(hash[bitIdx % hash.length], 16);
        matrix[r][c] = ((nibble + r * 3 + c * 5) & 1) === 1;
        bitIdx++;
      }
    }
  }
  return matrix;
}

export const INITIAL_VERICRED_DB: VericredDatabase = {
  users: [
    {
      id: 1,
      name: "Direktorat Pendidikan Universitas Airlangga",
      email: "akademik@unair.ac.id",
      google_id: "google-oauth2|1092837465102938",
      role: "ISSUER",
      status: "Active",
      created_at: "2026-01-10 08:00:00",
      updated_at: "2026-10-01 09:30:00",
    },
    {
      id: 2,
      name: "Badan Sertifikasi Nasional Digital (BSND)",
      email: "registry@bsnd.go.id",
      google_id: "google-oauth2|2093847561928374",
      role: "ISSUER",
      status: "Active",
      created_at: "2026-01-12 10:15:00",
      updated_at: "2026-09-20 14:20:00",
    },
    {
      id: 3,
      name: "Rian Hidayat, S.Kom.",
      email: "rian.hidayat@alumni.unair.ac.id",
      google_id: "google-oauth2|3948576102938475",
      role: "HOLDER",
      status: "Active",
      created_at: "2026-01-15 13:00:00",
      updated_at: "2026-10-05 16:40:00",
    },
    {
      id: 4,
      name: "Budi Santoso",
      email: "budi.santoso@vokasi.unair.ac.id",
      google_id: "google-oauth2|4857691029384756",
      role: "HOLDER",
      status: "Active",
      created_at: "2026-02-01 09:00:00",
      updated_at: "2026-09-18 11:10:00",
    },
    {
      id: 5,
      name: "Budi Pratama",
      email: "budi.pratama-2021@ftmm.unair.ac.id",
      google_id: "google-oauth2|5768901234567890",
      role: "HOLDER",
      status: "Active",
      created_at: "2026-02-10 10:00:00",
      updated_at: "2026-09-25 15:00:00",
    },
    {
      id: 6,
      name: "Siti Aminah",
      email: "siti.aminah-2021@vokasi.unair.ac.id",
      google_id: "google-oauth2|6879012345678901",
      role: "HOLDER",
      status: "Active",
      created_at: "2026-02-11 11:20:00",
      updated_at: "2026-10-02 10:15:00",
    },
    {
      id: 7,
      name: "Cyber Academy ID",
      email: "issuer@cyberacademy.id",
      google_id: "google-oauth2|7980123456789012",
      role: "ISSUER",
      status: "Pending",
      created_at: "2026-10-06 14:10:00",
      updated_at: "2026-10-06 14:10:00",
    },
    {
      id: 8,
      name: "Altaf Muhammad Hermansyah (Admin Kelompok 2)",
      email: "altaf.hermansyah@vericred.id",
      google_id: "google-oauth2|8091234567890123",
      role: "ADMIN",
      status: "Active",
      created_at: "2026-01-01 00:00:00",
      updated_at: "2026-10-12 08:00:00",
    },
  ],

  issuer_profiles: [
    {
      id: 1,
      user_id: 1,
      organization_name: "Universitas Airlangga (Academic Registry)",
      organization_type: "Higher Education Institution",
      did: "did:ion:0x88f4c92a11b7e291",
      description: "Lembaga penerbit resmi Ijazah Digital, Transkrip Akademik, SKPI, dan Sertifikat Kompetensi Mahasiswa Universitas Airlangga.",
      website: "https://unair.ac.id",
      verification_status: "Verified",
      verified_at: "2026-01-10 09:00:00",
    },
    {
      id: 2,
      user_id: 2,
      organization_name: "Badan Sertifikasi Nasional Digital (BSND)",
      organization_type: "National Certification Body",
      did: "did:vericred:inst-0042",
      description: "Otoritas sertifikasi kompetensi profesi bidang teknologi informasi, keamanan siber, dan rekayasa perangkat lunak.",
      website: "https://bsnd.go.id",
      verification_status: "Verified",
      verified_at: "2026-01-12 11:00:00",
    },
    {
      id: 3,
      user_id: 7,
      organization_name: "Cyber Academy ID",
      organization_type: "Training & Bootcamp Provider",
      did: "did:vericred:inst-0109",
      description: "Penyelenggara pelatihan intensif keamanan jaringan dan pengujian penetrasi aplikasi web.",
      website: "https://cyberacademy.id",
      verification_status: "Pending",
      verified_at: "-",
    },
  ],

  holder_profiles: [
    {
      id: 1,
      user_id: 3,
      did: "did:vericred:id-09827361",
      institution: "Universitas Airlangga",
      study_program: "D4 Teknik Informatika",
      identity_number: "434251001",
      wallet_address: "0x94A2f81C4d9B77e1029384756A1B2C3D4E5F7B31",
      headline: "Cloud & Full-Stack Software Engineer · Verified Graduate",
      bio: "Koleksi resmi Soulbound Credential akademik dan sertifikasi profesi yang tercatat di jaringan Blockchain EVM L2.",
    },
    {
      id: 2,
      user_id: 4,
      did: "did:vericred:id-04419820",
      institution: "Universitas Airlangga",
      study_program: "S1 Sistem Informasi",
      identity_number: "210988",
      wallet_address: "0x31B8e94A2c7D11f0928374655B2C3D4E5F6A8812",
      headline: "Software Engineering Specialist (TI-KKNI-L6)",
      bio: "Pemegang sertifikasi kompetensi nasional pengembang piranti lunak.",
    },
    {
      id: 3,
      user_id: 5,
      did: "did:vericred:id-02109400",
      institution: "Universitas Airlangga",
      study_program: "Sarjana Terapan Teknik Informatika",
      identity_number: "NIM 210940",
      wallet_address: "0x77C1d23E9b4A00e1234567890C1D2E3F4A5B9901",
      headline: "Mahasiswa Tingkat Akhir · Teknik Informatika",
      bio: "Fokus pada keamanan sistem terdistribusi dan rekayasa perangkat lunak.",
    },
  ],

  issuance_batches: [
    {
      id: 1,
      issuer_id: 1,
      batch_code: "BATCH-2025-089A",
      title: "Ijazah Sarjana Terapan TI 2024",
      description: "Penerbitan massal ijazah kelulusan gelombang I Program Studi D4 Teknik Informatika (42 Penerima).",
      issuance_type: "Batch",
      total_credentials: 42,
      status: "Pending Review",
      merkle_root: "0x8a91f02b44c8e19d77a12c34b56d78e90f12a34b56c78d90e12f34a56b78c901",
      proposer_name: "Admin Akademik Vokasi",
      approver_label: "Dekan Fakultas Vokasi / Kaprodi TI",
      created_at: "2026-10-05 10:15:00",
      completed_at: null,
    },
    {
      id: 2,
      issuer_id: 1,
      batch_code: "BATCH-2025-088C",
      title: "Sertifikasi Profesi Cyber Sec",
      description: "Batch sertifikasi kompetensi keamanan siber mahasiswa angkatan 2024 (18 Penerima).",
      issuance_type: "Batch",
      total_credentials: 18,
      status: "Approved",
      merkle_root: "0x4c72e18a99b0d31f22e45a67b89c01d23e45f67a89b01c23d45e67f89a01b234",
      proposer_name: "Koordinator Lab Keamanan Siber",
      approver_label: "Dekan FT / Kaprodi",
      created_at: "2026-10-01 14:00:00",
      completed_at: "2026-10-02 16:30:00",
    },
  ],

  credentials: [
    {
      id: 1,
      vc_code: "VC-2024-9981-AB4",
      alias_code: "ID_Valid_001",
      issuance_batch_id: null,
      issuer_id: 2,
      holder_id: 4,
      holder_name: "Budi Santoso",
      holder_identity: "NIK Redacted (ZKP Selective Disclosure)",
      holder_email: "budi.santoso@vokasi.unair.ac.id",
      issuer_name: "Badan Sertifikasi Nasional Digital",
      issuer_did: "did:vericred:inst-0042",
      title: "Sertifikat Kompetensi Pengembang Piranti Lunak",
      description: "Sertifikasi kompetensi nasional jenjang ahli muda dalam perancangan arsitektur aplikasi web, struktur data kriptografis, dan pengujian perangkat lunak sesuai standar KKNI Level 6.",
      credential_type: "Professional Certification (VC-SCHEMA-401)",
      level: "Advanced Professional · TI-KKNI-L6",
      evaluation_result: "Lulus dengan Predikat Sangat Memuaskan (Akreditasi A)",
      issued_at: "2024-01-12",
      expired_at: "2027-01-12",
      status: "Valid",
      credential_hash: "0x7f83f94a5c8ef921dc4088c19f8b492941234938239048123904d2a882",
      qr_code: "https://vericred.unair.ac.id/verify/VC-2024-9981-AB4",
      ipfs_uri: "ipfs://QmX7f83f94a5c8ef921dc4088c19f8b492941234938239",
      blockchain_tx_hash: "0x91a8b42c7e190f33d821a77c45e01b99d23f44a67b89c01d23e45f67a89b02f1",
      visibility: "Publik",
      zkp_redacted: true,
      created_at: "2024-01-12 10:00:00",
      updated_at: "2024-10-24 14:32:00",
    },
    {
      id: 2,
      vc_code: "VC-2023-0881",
      issuance_batch_id: null,
      issuer_id: 1,
      holder_id: 3,
      holder_name: "Rian Hidayat, S.Kom.",
      holder_identity: "NIM 434251001",
      holder_email: "rian.hidayat@alumni.unair.ac.id",
      issuer_name: "Universitas Airlangga (Academic Registry)",
      issuer_did: "did:ion:0x88f4c92a11b7e291",
      title: "Ijazah Sarjana Komputer",
      description: "Bukti kelulusan resmi Program Sarjana Ilmu Komputer / Teknik Informatika dengan hak pemakaian gelar akademik Sarjana Komputer (S.Kom.).",
      credential_type: "Academic Degree (W3C VC v2.0)",
      level: "Sarjana / KKNI Level 6",
      evaluation_result: "IPK 3.89 / 4.00 (Dengan Pujian / Cum Laude)",
      issued_at: "2023-08-12",
      expired_at: "Seumur Hidup (Soulbound)",
      status: "Valid",
      credential_hash: "0x1284a90c4e11b72d8901f23a45b67c89d01e23f45a67b89c01d23e45f67a9bf1",
      qr_code: "https://vericred.unair.ac.id/verify/VC-2023-0881",
      ipfs_uri: "ipfs://QmVericredIjazahRianHidayat20230881Metadata",
      blockchain_tx_hash: "0x44f1c82d90a3b71e55d21c88a90b12c34d56e78f90a12b34c56d78e90f12a881",
      visibility: "Publik",
      zkp_redacted: true,
      created_at: "2023-08-12 09:00:00",
      updated_at: "2023-08-12 09:00:00",
    },
    {
      id: 3,
      vc_code: "VC-2023-9942",
      issuance_batch_id: 2,
      issuer_id: 2,
      holder_id: 3,
      holder_name: "Rian Hidayat, S.Kom.",
      holder_identity: "NIM 434251001",
      holder_email: "rian.hidayat@alumni.unair.ac.id",
      issuer_name: "BNSP Republik Indonesia · BSND",
      issuer_did: "did:vericred:inst-0042",
      title: "Sertifikat Kompetensi Cloud Engineer",
      description: "Sertifikasi kompetensi perancangan infrastruktur komputasi awan, orkestrasi kontainer, dan otomatisasi CI/CD berstandar nasional.",
      credential_type: "Professional Certification",
      level: "Associate Cloud Architect · KKNI L6",
      evaluation_result: "Kompeten (Skor Asesmen 94/100)",
      issued_at: "2023-11-04",
      expired_at: "2026-11-04",
      status: "Valid",
      credential_hash: "0x9942d81f3a77c01e45b12d89e01f23a45b67c89d01e23f45a67b89c01d239942",
      qr_code: "https://vericred.unair.ac.id/verify/VC-2023-9942",
      ipfs_uri: "ipfs://QmVericredCloudEngineerRian20239942Metadata",
      blockchain_tx_hash: "0x72b9e01a34c56d78e90f12a34b56c78d90e12f34a56b78c90d12e34f56a79942",
      visibility: "Publik",
      zkp_redacted: true,
      created_at: "2023-11-04 11:20:00",
      updated_at: "2023-11-04 11:20:00",
    },
    {
      id: 4,
      vc_code: "VC-2024-1102",
      issuance_batch_id: null,
      issuer_id: 2,
      holder_id: 3,
      holder_name: "Rian Hidayat, S.Kom.",
      holder_identity: "NIM 434251001",
      holder_email: "rian.hidayat@alumni.unair.ac.id",
      issuer_name: "Cyber Academy ID",
      issuer_did: "did:vericred:inst-0109",
      title: "Pelatihan Advanced Cybersecurity",
      description: "Penyelesaian bootcamp intensif 120 jam meliputi analisis kerentanan aplikasi web, kriptografi terapan, dan respons insiden keamanan.",
      credential_type: "Training & Workshop",
      level: "Advanced Practitioner",
      evaluation_result: "Lulus Terbaik (Top 5% Peserta)",
      issued_at: "2024-01-15",
      expired_at: "Seumur Hidup (Soulbound)",
      status: "Valid",
      credential_hash: "0x1102c74e8a91b23d45f67a89b01c23d45e67f89a01b23c45d67e89f01a231102",
      qr_code: "https://vericred.unair.ac.id/verify/VC-2024-1102",
      ipfs_uri: "ipfs://QmVericredCybersecRian20241102Metadata",
      blockchain_tx_hash: "0x55d1a23b45c67d89e01f23a45b67c89d01e23f45a67b89c01d23e45f67a81102",
      visibility: "Privat",
      zkp_redacted: true,
      created_at: "2024-01-15 15:00:00",
      updated_at: "2024-01-15 15:00:00",
    },
    {
      id: 5,
      vc_code: "71a8...3b12",
      issuance_batch_id: null,
      issuer_id: 1,
      holder_id: 5,
      holder_name: "Budi Pratama (NIM 210940)",
      holder_identity: "NIM 210940",
      holder_email: "budi.pratama-2021@ftmm.unair.ac.id",
      issuer_name: "Universitas Airlangga (Academic Registry)",
      issuer_did: "did:ion:0x88f4c92a11b7e291",
      title: "Transkrip Akademik Digital",
      description: "Transkrip nilai akademik resmi semester 1 s/d 8 sebanyak 146 SKS telah diverifikasi oleh Bagian Akademik Universitas Airlangga.",
      credential_type: "Academic Transcript (W3C VC v2.0)",
      level: "Sarjana Terapan · D4",
      evaluation_result: "Total 146 SKS · IPK 3.76",
      issued_at: "2025-02-24",
      expired_at: "Seumur Hidup (Soulbound)",
      status: "Valid",
      credential_hash: "0x71a8f901c23d45e67f89a01b23c45d67e89f01a23b45c67d89e01f23a45b3b12",
      qr_code: "https://vericred.unair.ac.id/verify/71a8...3b12",
      ipfs_uri: "ipfs://QmVericredTranscriptBudiPratama210940",
      blockchain_tx_hash: "0x88c2d34e56f78a90b12c34d56e78f90a12b34c56d78e90f12a34b56c78d93b12",
      visibility: "Publik",
      zkp_redacted: true,
      created_at: "2025-02-24 10:30:00",
      updated_at: "2025-02-24 10:30:00",
    },
    {
      id: 6,
      vc_code: "99c2...41de",
      alias_code: "ID_Revoked_002",
      issuance_batch_id: null,
      issuer_id: 1,
      holder_id: 6,
      holder_name: "Siti Aminah (NIM 210877)",
      holder_identity: "NIM 210877",
      holder_email: "siti.aminah-2021@vokasi.unair.ac.id",
      issuer_name: "Universitas Airlangga · Badan Sertifikasi Nasional",
      issuer_did: "did:vericred:inst-0042",
      title: "Surat Keterangan Pendamping Ijazah (SKPI)",
      description: "Dokumen pendamping ijazah yang memuat pencapaian ekstrakurikuler dan sertifikasi kompetensi pendamping.",
      credential_type: "Academic Supplement (SKPI)",
      level: "KKNI Level 6",
      evaluation_result: "Dibatalkan / Dicabut melalui SK Resmi",
      issued_at: "2024-01-12",
      expired_at: "Dicabut pada 14 Oktober 2024",
      status: "Revoked",
      credential_hash: "0x7f4e92a83c1199dcba55f419d8b124cf71302be19c30887a92e5246d1bf18b74",
      qr_code: "https://vericred.unair.ac.id/verify/99c2...41de",
      ipfs_uri: "ipfs://QmVericredRevokedSkpiSitiAminah210877",
      blockchain_tx_hash: "0x39b1f44e82a90c12d34e56f78a90b12c34d56e78f90a12b34c56d78e90f141de",
      visibility: "Publik",
      zkp_redacted: true,
      created_at: "2024-01-12 08:00:00",
      updated_at: "2024-10-14 10:15:00",
    },
  ],

  approval_requests: [
    {
      id: 1,
      credential_id: null,
      batch_id: 1,
      reference_code: "BATCH-2025-089A",
      title: "Ijazah Sarjana Terapan TI 2024 (Batch 42 Mahasiswa)",
      recipient_summary: "42 Recipient · Angkatan 2021/2024",
      proposer_name: "Admin Akademik Vokasi",
      approver_id: 1,
      approver_role: "Dekan Fakultas Vokasi / Kaprodi TI",
      approval_level: 1,
      max_level: 2,
      status: "Pending Review",
      note: "Seluruh berkas yudisium 42 mahasiswa telah diverifikasi SIAKAD. Menunggu sign-off Dekan/Kaprodi.",
      requested_at: "2026-10-05 10:15:00",
      responded_at: null,
    },
    {
      id: 2,
      credential_id: null,
      batch_id: 2,
      reference_code: "BATCH-2025-088C",
      title: "Pengajuan Sertifikat Kompetensi Cyber Sec",
      recipient_summary: "18 Recipient · Lab Keamanan Siber",
      proposer_name: "Koordinator Lab Cyber Sec",
      approver_id: 1,
      approver_role: "Dekan FT / Kaprodi",
      approval_level: 2,
      max_level: 2,
      status: "Approved",
      note: "Telah disetujui pada Level 1 (Kaprodi) dan Level 2 (Dekan). Siap ditandatangani ke Ledger.",
      requested_at: "2026-10-01 14:00:00",
      responded_at: "2026-10-02 16:30:00",
    },
  ],

  verifications: [
    {
      id: 1,
      credential_id: 1,
      vc_code: "VC-2024-9981-AB4",
      credential_title: "Sertifikat Kompetensi Pengembang Piranti Lunak",
      verifier_id: null,
      verification_method: "Hash ID",
      result: "VALID & TERVERIFIKASI",
      ip_address: "103.24.56.112",
      user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
      verified_at: "2026-10-13 07:55:12",
    },
    {
      id: 2,
      credential_id: 6,
      vc_code: "99c2...41de",
      credential_title: "Surat Keterangan Pendamping Ijazah (SKPI)",
      verifier_id: null,
      verification_method: "QR Code",
      result: "REVOKED (DICABUT)",
      ip_address: "114.122.89.41",
      user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      verified_at: "2026-10-13 06:40:09",
    },
  ],

  revocations: [
    {
      id: 1,
      credential_id: 6,
      vc_code: "99c2...41de",
      revoked_by: 1,
      sk_number: "SK Rektor No. 042/SK/REV/2024",
      reason: "Pelanggaran Integritas Akademik / Pembatalan Administratif Terpusat sesuai hasil rapat komisi etik akademik.",
      blockchain_tx_hash: "0x0981revoked7f4e92a83c1199dcba55f419d8b124cf71302be19c30887a90981",
      revoked_at: "2024-10-14 10:15:00",
    },
  ],

  portfolios: [
    {
      id: 1,
      holder_id: 3,
      title: "Portofolio Digital — Rian Hidayat, S.Kom.",
      description: "Kumpulan kredensial akademik dan sertifikasi kompetensi terverifikasi milik Rian Hidayat (Universitas Airlangga).",
      slug: "rian-hidayat",
      is_public: true,
      created_at: "2026-01-16 10:00:00",
      updated_at: "2026-10-10 12:00:00",
    },
  ],

  portfolio_credentials: [
    { portfolio_id: 1, credential_id: 2, display_order: 1, is_highlighted: true },
    { portfolio_id: 1, credential_id: 3, display_order: 2, is_highlighted: true },
    { portfolio_id: 1, credential_id: 4, display_order: 3, is_highlighted: false },
  ],

  notifications: [
    {
      id: 1,
      user_id: 1,
      title: "Antrean Approval Baru: BATCH-2025-089A",
      message: "42 kredensial Ijazah Sarjana Terapan TI 2024 menunggu persetujuan Level 2.",
      type: "APPROVAL",
      is_read: false,
      created_at: "2026-10-05 10:16:00",
    },
    {
      id: 2,
      user_id: 3,
      title: "Credential Soulbound Diterbitkan",
      message: "Sertifikat Kompetensi Cloud Engineer (VC-2023-9942) telah dicatat pada L2 EVM Testnet.",
      type: "ISSUANCE",
      is_read: true,
      created_at: "2023-11-04 11:21:00",
    },
  ],

  audit_logs: [
    {
      id: 1,
      user_id: 1,
      actor_name: "Universitas Airlangga (Issuer)",
      actor_role: "ISSUER",
      action: "Revocation",
      entity_type: "credentials",
      entity_id: "99c2...41de",
      details: "Mencabut credential SKPI Siti Aminah berdasarkan SK Rektor No. 042/SK/REV/2024 (On-Chain Index #0981).",
      ip_address: "103.19.112.14",
      created_at: "2024-10-14 10:15:00",
    },
    {
      id: 2,
      user_id: 1,
      actor_name: "Universitas Airlangga (Issuer)",
      actor_role: "ISSUER",
      action: "Issuance",
      entity_type: "credentials",
      entity_id: "71a8...3b12",
      details: "Menerbitkan Transkrip Akademik Digital untuk Budi Pratama (NIM 210940) ke IPFS & L2 EVM Testnet.",
      ip_address: "103.19.112.14",
      created_at: "2025-02-24 10:30:00",
    },
    {
      id: 3,
      user_id: 1,
      actor_name: "Dekan FT / Kaprodi (Approver)",
      actor_role: "ISSUER",
      action: "Approval",
      entity_type: "issuance_batches",
      entity_id: "BATCH-2025-088C",
      details: "Menyetujui Multi-Level Approval Level 2 untuk Batch Sertifikasi Profesi Cyber Sec (18 Recipient).",
      ip_address: "103.19.112.20",
      created_at: "2026-10-02 16:30:00",
    },
    {
      id: 4,
      user_id: null,
      actor_name: "Public Verifier (Tanpa Akun)",
      actor_role: "VERIFIER",
      action: "Verification",
      entity_type: "verifications",
      entity_id: "VC-2024-9981-AB4",
      details: "Pemeriksaan kriptografi publik terhadap Sertifikat Kompetensi Pengembang Piranti Lunak: VALID & TERVERIFIKASI.",
      ip_address: "103.24.56.112",
      created_at: "2026-10-13 07:55:12",
    },
    {
      id: 5,
      user_id: 8,
      actor_name: "Altaf Muhammad Hermansyah",
      actor_role: "ADMIN",
      action: "User Management",
      entity_type: "users",
      entity_id: "USR-002",
      details: "Memvalidasi legalitas organisasi Badan Sertifikasi Nasional Digital (BSND) menjadi Active Issuer.",
      ip_address: "103.19.112.02",
      created_at: "2026-09-20 14:20:00",
    },
  ],
};

export const SAMPLE_CSV_BATCH = `nama_penerima,nim_identitas,email,judul_credential,kategori,level_kkni,predikat
Altaf Muhammad Hermansyah,434251001,altaf.434251001@vokasi.unair.ac.id,Sertifikat Kelulusan & Kompetensi Arsitektur Web,Academic & Professional,KKNI Level 6,Sangat Memuaskan (Distinction)
Ahmad Maulana Nugroho,434251014,maulana.434251014@vokasi.unair.ac.id,Sertifikat Kelulusan & Kompetensi Arsitektur Web,Academic & Professional,KKNI Level 6,Sangat Memuaskan (Distinction)
Azuan Syahril,434251023,azuan.434251023@vokasi.unair.ac.id,Sertifikat Kelulusan & Kompetensi Arsitektur Web,Academic & Professional,KKNI Level 6,Sangat Memuaskan (Distinction)
Hanif Ahmad Sangaji,434251024,hanif.434251024@vokasi.unair.ac.id,Sertifikat Kelulusan & Kompetensi Arsitektur Web,Academic & Professional,KKNI Level 6,Sangat Memuaskan (Distinction)
Ahmad Shafy Al Rahman,434251026,shafy.434251026@vokasi.unair.ac.id,Sertifikat Kelulusan & Kompetensi Arsitektur Web,Academic & Professional,KKNI Level 6,Sangat Memuaskan (Distinction)`;

export const SAMPLE_CSV_WITH_ERROR = `nama_penerima,nim_identitas,email,judul_credential,kategori,level_kkni,predikat
Altaf Muhammad Hermansyah,434251001,altaf.434251001@vokasi.unair.ac.id,Sertifikat Kompetensi Cloud Native,Professional Certification,KKNI Level 6,Lulus Kompeten
,434251014,email_salah_tanpa_at,Sertifikat Kompetensi Cloud Native,Professional Certification,KKNI Level 6,Lulus Kompeten
Azuan Syahril,434251023,azuan.434251023@vokasi.unair.ac.id,,Professional Certification,KKNI Level 6,Lulus Kompeten`;
