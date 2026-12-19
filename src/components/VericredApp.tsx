"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  QrCode,
  FilePlus2,
  FolderKanban,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Search,
  Upload,
  UserCheck,
  History,
  Database,
  ExternalLink,
  Share2,
  Lock,
  Globe,
  RefreshCw,
  FileSpreadsheet,
  Sparkles,
  Printer,
  ChevronRight,
  Ban,
  Eye,
  KeyRound,
  Terminal,
  Check,
} from "lucide-react";
import {
  INITIAL_VERICRED_DB,
  VericredDatabase,
  CredentialRecord,
  SAMPLE_CSV_BATCH,
  SAMPLE_CSV_WITH_ERROR,
  deterministicHex,
  generateIpfsCid,
} from "@/lib/vericred-data";
import { QrCodeSvg } from "@/components/QrCodeSvg";

export type WorkbenchPortal = "verifier" | "issuer" | "holder" | "admin" | "schemas";
export type IssuerSubTab = "manage" | "single" | "batch" | "approval";
export type HolderSubTab = "credentials" | "portfolio" | "public_preview";
export type AdminSubTab = "users" | "logs";

interface VericredAppProps {
  initialPortal?: WorkbenchPortal;
  initialIssuerTab?: IssuerSubTab;
  initialHolderTab?: HolderSubTab;
  initialAdminTab?: AdminSubTab;
}

const STORAGE_KEY = "vericred_srs_db_v1_3";

export function VericredApp({
  initialPortal = "verifier",
  initialIssuerTab = "manage",
  initialHolderTab = "credentials",
  initialAdminTab = "users",
}: VericredAppProps) {
  const [db, setDb] = useState<VericredDatabase>(INITIAL_VERICRED_DB);
  const [hydrated, setHydrated] = useState(false);

  // Active portal & subtabs inside Workbench
  const [activePortal, setActivePortal] = useState<WorkbenchPortal>(initialPortal);
  const [issuerTab, setIssuerTab] = useState<IssuerSubTab>(initialIssuerTab);
  const [holderTab, setHolderTab] = useState<HolderSubTab>(initialHolderTab);
  const [adminTab, setAdminTab] = useState<AdminSubTab>(initialAdminTab);

  // Active simulated Google Sign-In session
  const [currentRole, setCurrentRole] = useState<"PUBLIC" | "ISSUER" | "HOLDER" | "ADMIN">("ISSUER");

  // Command palette (⌘K)
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [cmdkQuery, setCmdkQuery] = useState("");

  // Notification toast message (only for explicit user confirmations/errors per Hallmark)
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    tone: "success" | "danger" | "warning";
  } | null>(null);

  const notify = (text: string, tone: "success" | "danger" | "warning" = "success") => {
    setBannerMessage({ text, tone });
  };

  // Load & persist DB in localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.credentials)) {
          setDb(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore storage errors
    }
  }, [db, hydrated]);

  // ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdkOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ───────── 1. PUBLIC VERIFIER STATE (UC-08) ─────────
  const [verifyMode, setVerifyMode] = useState<"hash" | "qr">("hash");
  const [verifyInput, setVerifyInput] = useState("VC-2024-9981-AB4");
  const [verifiedTarget, setVerifiedTarget] = useState<string>("VC-2024-9981-AB4");
  const [qrScanning, setQrScanning] = useState(false);
  const [showRevocationLogModal, setShowRevocationLogModal] = useState(false);

  const verificationLookup = useMemo(() => {
    const q = verifiedTarget.trim().toLowerCase();
    if (!q) return null;
    const found = db.credentials.find(
      (c) =>
        c.vc_code.toLowerCase() === q ||
        c.credential_hash.toLowerCase() === q ||
        (c.alias_code && c.alias_code.toLowerCase() === q)
    );
    if (!found) {
      return { found: null, revocation: null };
    }
    const revocation = db.revocations.find((r) => r.credential_id === found.id) || null;
    return { found, revocation };
  }, [db.credentials, db.revocations, verifiedTarget]);

  const handleRunVerification = (queryOverride?: string, method: "Hash ID" | "QR Code" = "Hash ID") => {
    const target = (queryOverride !== undefined ? queryOverride : verifyInput).trim();
    if (!target) {
      notify("Masukkan Hash ID atau VC-ID terlebih dahulu untuk melakukan verifikasi.", "warning");
      return;
    }
    setVerifyInput(target);
    setVerifiedTarget(target);

    const q = target.toLowerCase();
    const matched = db.credentials.find(
      (c) =>
        c.vc_code.toLowerCase() === q ||
        c.credential_hash.toLowerCase() === q ||
        (c.alias_code && c.alias_code.toLowerCase() === q)
    );

    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const resultStatus: "VALID & TERVERIFIKASI" | "REVOKED (DICABUT)" | "TIDAK DITEMUKAN" = !matched
      ? "TIDAK DITEMUKAN"
      : matched.status === "Revoked"
      ? "REVOKED (DICABUT)"
      : "VALID & TERVERIFIKASI";

    setDb((prev) => ({
      ...prev,
      verifications: [
        {
          id: prev.verifications.length + 1,
          credential_id: matched ? matched.id : null,
          vc_code: matched ? matched.vc_code : target,
          credential_title: matched ? matched.title : "Dokumen Tidak Terdaftar",
          verifier_id: null,
          verification_method: method,
          result: resultStatus,
          ip_address: "103.24.56.112",
          user_agent: "VERICRED Web Verifier v1.3",
          verified_at: now,
        },
        ...prev.verifications,
      ],
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: null,
          actor_name: "Public Verifier (Tanpa Akun)",
          actor_role: "VERIFIER",
          action: "Verification",
          entity_type: "verifications",
          entity_id: matched ? matched.vc_code : target,
          details: `Verifikasi publik via ${method} terhadap [${target}] -> Hasil: ${resultStatus}.`,
          ip_address: "103.24.56.112",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));
  };

  // ───────── 2. ISSUER PORTAL STATE (UC-01, UC-02, UC-03, UC-04) ─────────
  const [issuerSearch, setIssuerSearch] = useState("");
  const [issuerStatusFilter, setIssuerStatusFilter] = useState<string>("ALL");
  const [selectedCredentialDetail, setSelectedCredentialDetail] = useState<CredentialRecord | null>(null);
  const [revokeModalTarget, setRevokeModalTarget] = useState<CredentialRecord | null>(null);
  const [revokeSkNumber, setRevokeSkNumber] = useState("SK Rektor No. 088/UN3/REV/2026");
  const [revokeReason, setRevokeReason] = useState(
    "Kesalahan data administratif / Ketidaksesuaian berkas yudisium penerima."
  );

  // Single Issuance Form (UC-01)
  const [singleForm, setSingleForm] = useState({
    title: "",
    credential_type: "Academic Degree (W3C VC v2.0)",
    holder_name: "",
    holder_identity: "",
    holder_email: "",
    level: "Sarjana Terapan · KKNI Level 6",
    evaluation_result: "",
    description: "",
    expired_at: "Seumur Hidup (Soulbound)",
    require_approval: false,
  });

  const handleSingleIssuanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !singleForm.title.trim() ||
      !singleForm.holder_name.trim() ||
      !singleForm.holder_email.trim() ||
      !singleForm.evaluation_result.trim()
    ) {
      notify("Data credential belum lengkap", "danger");
      return;
    }

    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const today = now.slice(0, 10);
    const newId = db.credentials.length + 1;
    const vcCode = `VC-2026-${String(1000 + newId * 37).slice(-4)}`;
    const seed = `${vcCode}-${singleForm.holder_email}-${singleForm.title}-${now}`;
    const credHash = deterministicHex(seed, 60);
    const txHash = deterministicHex("tx-" + seed, 64);
    const ipfsUri = generateIpfsCid(seed);

    const status = singleForm.require_approval ? "Pending Review" : "Valid";

    const newCred: CredentialRecord = {
      id: newId,
      vc_code: vcCode,
      issuance_batch_id: null,
      issuer_id: 1,
      holder_id: 3,
      holder_name: singleForm.holder_name.trim(),
      holder_identity: singleForm.holder_identity.trim() || "NIM Terverifikasi",
      holder_email: singleForm.holder_email.trim(),
      issuer_name: "Universitas Airlangga (Academic Registry)",
      issuer_did: "did:ion:0x88f4c92a11b7e291",
      title: singleForm.title.trim(),
      description:
        singleForm.description.trim() ||
        `Bukti pencapaian resmi ${singleForm.title.trim()} yang diterbitkan sebagai Soulbound Credential pada platform VERICRED.`,
      credential_type: singleForm.credential_type,
      level: singleForm.level,
      evaluation_result: singleForm.evaluation_result.trim(),
      issued_at: today,
      expired_at: singleForm.expired_at,
      status,
      credential_hash: credHash,
      qr_code: `https://vericred.unair.ac.id/verify/${vcCode}`,
      ipfs_uri: ipfsUri,
      blockchain_tx_hash: singleForm.require_approval ? "Menunggu Multi-Level Approval" : txHash,
      visibility: "Publik",
      zkp_redacted: true,
      created_at: now,
      updated_at: now,
    };

    setDb((prev) => ({
      ...prev,
      credentials: [newCred, ...prev.credentials],
      approval_requests: singleForm.require_approval
        ? [
            {
              id: prev.approval_requests.length + 1,
              credential_id: newId,
              batch_id: null,
              reference_code: vcCode,
              title: `Pengajuan ${newCred.title} — ${newCred.holder_name}`,
              recipient_summary: `1 Recipient (${newCred.holder_name})`,
              proposer_name: "Admin Akademik / Operator Issuer",
              approver_id: 1,
              approver_role: "Dekan Fakultas / Kaprodi",
              approval_level: 1,
              max_level: 2,
              status: "Pending Review",
              note: "Pengajuan penerbitan credential satuan menunggu pemeriksaan berkas.",
              requested_at: now,
              responded_at: null,
            },
            ...prev.approval_requests,
          ]
        : prev.approval_requests,
      portfolio_credentials: [
        ...prev.portfolio_credentials,
        {
          portfolio_id: 1,
          credential_id: newId,
          display_order: prev.portfolio_credentials.length + 1,
          is_highlighted: true,
        },
      ],
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: 1,
          actor_name: "Universitas Airlangga (Issuer)",
          actor_role: "ISSUER",
          action: "Issuance",
          entity_type: "credentials",
          entity_id: vcCode,
          details: singleForm.require_approval
            ? `Mengajukan credential [${newCred.title}] untuk ${newCred.holder_name} ke antrean Multi-Level Approval.`
            : `Menerbitkan credential [${newCred.title}] (${vcCode}) untuk ${newCred.holder_name} ke IPFS & L2 EVM Testnet.`,
          ip_address: "103.19.112.14",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    notify(
      singleForm.require_approval
        ? `Credential berhasil diajukan ke antrean Multi-Level Approval (${vcCode})`
        : `Credential berhasil diterbitkan (${vcCode})`,
      "success"
    );

    setSingleForm({
      title: "",
      credential_type: "Academic Degree (W3C VC v2.0)",
      holder_name: "",
      holder_identity: "",
      holder_email: "",
      level: "Sarjana Terapan · KKNI Level 6",
      evaluation_result: "",
      description: "",
      expired_at: "Seumur Hidup (Soulbound)",
      require_approval: false,
    });
    setIssuerTab(singleForm.require_approval ? "approval" : "manage");
  };

  // Batch Issuance CSV State (UC-01 Alternatif)
  const [csvRawText, setCsvRawText] = useState(SAMPLE_CSV_BATCH);
  const [batchTitle, setBatchTitle] = useState("Sertifikat Kelulusan & Kompetensi Arsitektur Web 2026");

  const parsedBatchRows = useMemo(() => {
    const lines = csvRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) return [];
    return lines.slice(1).map((line, idx) => {
      const cols = line.split(",").map((c) => c.trim());
      const [nama_penerima = "", nim_identitas = "", email = "", judul_credential = "", kategori = "", level_kkni = "", predikat = ""] = cols;
      const errors: string[] = [];
      if (!nama_penerima) errors.push("Nama penerima kosong");
      if (!nim_identitas) errors.push("NIM/Identitas kosong");
      if (!email || !email.includes("@")) errors.push("Format email tidak valid");
      if (!judul_credential) errors.push("Judul credential kosong");
      return {
        rowNumber: idx + 2,
        nama_penerima,
        nim_identitas,
        email,
        judul_credential,
        kategori: kategori || "Academic & Professional",
        level_kkni: level_kkni || "KKNI Level 6",
        predikat: predikat || "Sangat Memuaskan",
        valid: errors.length === 0,
        errors,
      };
    });
  }, [csvRawText]);

  const handleBatchFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || "");
      setCsvRawText(content);
    };
    reader.readAsText(file);
  };

  const handleExecuteBatchIssuance = () => {
    if (parsedBatchRows.length === 0) {
      notify("Data credential belum lengkap: berkas CSV kosong.", "danger");
      return;
    }
    const invalidRows = parsedBatchRows.filter((r) => !r.valid);
    if (invalidRows.length > 0) {
      notify(
        `Proses dibatalkan: terdapat ${invalidRows.length} baris data yang error pada unggahan batch. Perbaiki baris yang ditandai merah.`,
        "danger"
      );
      return;
    }

    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const today = now.slice(0, 10);
    const batchId = db.issuance_batches.length + 1;
    const batchCode = `BATCH-2026-09${batchId}B`;
    const merkleRoot = deterministicHex(csvRawText + now, 64);

    const mintedCredentials: CredentialRecord[] = parsedBatchRows.map((row, idx) => {
      const credId = db.credentials.length + idx + 1;
      const vcCode = `VC-2026-B${batchId}${String(idx + 1).padStart(2, "0")}`;
      const seed = `${vcCode}-${row.email}-${row.judul_credential}-${now}`;
      return {
        id: credId,
        vc_code: vcCode,
        issuance_batch_id: batchId,
        issuer_id: 1,
        holder_id: 3,
        holder_name: `${row.nama_penerima} (${row.nim_identitas})`,
        holder_identity: `NIM ${row.nim_identitas}`,
        holder_email: row.email,
        issuer_name: "Universitas Airlangga (Academic Registry)",
        issuer_did: "did:ion:0x88f4c92a11b7e291",
        title: row.judul_credential,
        description: `Diterbitkan melalui Batch Issuance (${batchCode}) dengan Merkle Root ${merkleRoot.slice(0, 18)}…`,
        credential_type: row.kategori,
        level: row.level_kkni,
        evaluation_result: row.predikat,
        issued_at: today,
        expired_at: "Seumur Hidup (Soulbound)",
        status: "Valid",
        credential_hash: deterministicHex(seed, 60),
        qr_code: `https://vericred.unair.ac.id/verify/${vcCode}`,
        ipfs_uri: generateIpfsCid(seed),
        blockchain_tx_hash: deterministicHex("tx-" + seed, 64),
        visibility: "Publik",
        zkp_redacted: true,
        created_at: now,
        updated_at: now,
      };
    });

    setDb((prev) => ({
      ...prev,
      issuance_batches: [
        {
          id: batchId,
          issuer_id: 1,
          batch_code: batchCode,
          title: batchTitle || `Batch Issuance (${mintedCredentials.length} Penerima)`,
          description: `Penerbitan massal CSV sebanyak ${mintedCredentials.length} credential.`,
          issuance_type: "Batch",
          total_credentials: mintedCredentials.length,
          status: "Issued",
          merkle_root: merkleRoot,
          proposer_name: "Operator Akademik Universitas Airlangga",
          approver_label: "Otomatis / Merkle Proof On-Chain",
          created_at: now,
          completed_at: now,
        },
        ...prev.issuance_batches,
      ],
      credentials: [...mintedCredentials, ...prev.credentials],
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: 1,
          actor_name: "Universitas Airlangga (Issuer)",
          actor_role: "ISSUER",
          action: "Batch Issuance",
          entity_type: "issuance_batches",
          entity_id: batchCode,
          details: `Seluruh credential berhasil diproses (${mintedCredentials.length} penerima) dengan Merkle Root ${merkleRoot.slice(0, 22)}…`,
          ip_address: "103.19.112.14",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    notify(`Seluruh credential berhasil diproses (${mintedCredentials.length} credential diterbitkan dalam ${batchCode})`, "success");
    setIssuerTab("manage");
  };

  // Multi-Level Approval Action (UC-02)
  const [approvalNotes, setApprovalNotes] = useState<Record<number, string>>({});

  const handleApprovalDecision = (reqId: number, decision: "Approved" | "Rejected") => {
    const targetReq = db.approval_requests.find((r) => r.id === reqId);
    if (!targetReq) return;
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const noteText =
      approvalNotes[reqId]?.trim() ||
      (decision === "Approved"
        ? "Seluruh dokumen dan identitas penerima telah tervalidasi. Disetujui untuk rilis ke Ledger."
        : "Data pendukung belum lengkap, dikembalikan ke pengusul.");

    setDb((prev) => ({
      ...prev,
      approval_requests: prev.approval_requests.map((r) =>
        r.id === reqId
          ? {
              ...r,
              status: decision,
              approval_level: decision === "Approved" ? r.max_level : r.approval_level,
              note: noteText,
              responded_at: now,
            }
          : r
      ),
      issuance_batches: prev.issuance_batches.map((b) =>
        b.id === targetReq.batch_id
          ? {
              ...b,
              status: decision === "Approved" ? "Approved" : "Rejected",
              completed_at: now,
            }
          : b
      ),
      credentials: prev.credentials.map((c) =>
        c.id === targetReq.credential_id
          ? {
              ...c,
              status: decision === "Approved" ? "Valid" : "Rejected",
              blockchain_tx_hash:
                decision === "Approved" ? deterministicHex(`approved-${c.vc_code}-${now}`, 64) : "Pengajuan Ditolak",
              updated_at: now,
            }
          : c
      ),
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: 1,
          actor_name: "Dekan / Pihak Berwenang (Approver)",
          actor_role: "ISSUER",
          action: "Approval",
          entity_type: "approval_requests",
          entity_id: targetReq.reference_code,
          details:
            decision === "Approved"
              ? `Menyetujui pengajuan [${targetReq.title}] -> Credential berstatus Approved.`
              : `Menolak pengajuan [${targetReq.title}] -> Credential ditolak dan dikembalikan. Catatan: ${noteText}`,
          ip_address: "103.19.112.20",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    if (decision === "Approved") {
      notify("Credential berstatus Approved", "success");
    } else {
      notify("Credential ditolak dan dikembalikan", "warning");
    }
  };

  // Credential Revocation Action (UC-04)
  const handleConfirmRevoke = () => {
    if (!revokeModalTarget) return;
    if (!revokeSkNumber.trim() || !revokeReason.trim()) {
      notify("Masukkan Nomor SK dan Alasan Pencabutan terlebih dahulu.", "danger");
      return;
    }
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const txHash = deterministicHex(`revoke-${revokeModalTarget.vc_code}-${now}`, 64);

    setDb((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === revokeModalTarget.id
          ? {
              ...c,
              status: "Revoked",
              expired_at: `Dicabut pada ${now.slice(0, 10)}`,
              updated_at: now,
            }
          : c
      ),
      revocations: [
        {
          id: prev.revocations.length + 1,
          credential_id: revokeModalTarget.id,
          vc_code: revokeModalTarget.vc_code,
          revoked_by: 1,
          sk_number: revokeSkNumber.trim(),
          reason: revokeReason.trim(),
          blockchain_tx_hash: txHash,
          revoked_at: now,
        },
        ...prev.revocations,
      ],
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: 1,
          actor_name: "Universitas Airlangga (Issuer)",
          actor_role: "ISSUER",
          action: "Revocation",
          entity_type: "credentials",
          entity_id: revokeModalTarget.vc_code,
          details: `Mencabut credential [${revokeModalTarget.title}] milik ${revokeModalTarget.holder_name} dengan SK: ${revokeSkNumber.trim()} — ${revokeReason.trim()}`,
          ip_address: "103.19.112.14",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    setRevokeModalTarget(null);
    notify("Credential berhasil dicabut (Revoked)", "danger");
  };

  const handleCancelRevoke = () => {
    setRevokeModalTarget(null);
    notify("Pencabutan dibatalkan", "warning");
  };

  // ───────── 3. HOLDER PORTAL STATE (UC-05, UC-06, UC-07) ─────────
  const [selectedHolderId, setSelectedHolderId] = useState<number>(3); // Default: Rian Hidayat, S.Kom.
  const [holderSearch, setHolderSearch] = useState("");
  const [holderSort, setHolderSort] = useState<"newest" | "oldest">("newest");

  const holderCredentials = useMemo(() => {
    return db.credentials
      .filter((c) => c.holder_id === selectedHolderId)
      .filter((c) => {
        if (!holderSearch.trim()) return true;
        const q = holderSearch.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.issuer_name.toLowerCase().includes(q) ||
          c.vc_code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        holderSort === "newest"
          ? b.issued_at.localeCompare(a.issued_at)
          : a.issued_at.localeCompare(b.issued_at)
      );
  }, [db.credentials, selectedHolderId, holderSearch, holderSort]);

  const handleToggleCredentialVisibility = (credId: number) => {
    const target = db.credentials.find((c) => c.id === credId);
    if (!target) return;
    const nextVis: "Publik" | "Privat" = target.visibility === "Publik" ? "Privat" : "Publik";
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);

    setDb((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === credId ? { ...c, visibility: nextVis, updated_at: now } : c
      ),
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: selectedHolderId,
          actor_name: target.holder_name,
          actor_role: "HOLDER",
          action: "Portfolio",
          entity_type: "credentials",
          entity_id: target.vc_code,
          details: `Mengubah visibilitas credential [${target.title}] pada Digital Portfolio menjadi ${nextVis}.`,
          ip_address: "114.125.40.19",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    notify(`Pengaturan visibilitas berhasil disimpan (${target.title} -> ${nextVis})`, "success");
  };

  const handleToggleZkpRedacted = (credId: number) => {
    setDb((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.id === credId ? { ...c, zkp_redacted: !c.zkp_redacted } : c
      ),
    }));
    notify("Pengaturan Selective Disclosure (Zero-Knowledge Privacy) berhasil disimpan", "success");
  };

  const handleSharePortfolio = () => {
    if (holderCredentials.length === 0) {
      notify("Portofolio Anda masih kosong", "warning");
      return;
    }
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : "https://vericred.unair.ac.id"}/p/rian-hidayat`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    notify("Tautan berhasil disalin", "success");
  };

  // ───────── 4. ADMIN PORTAL STATE (UC-09, UC-10) ─────────
  const [adminUserSearch, setAdminUserSearch] = useState("");
  const [adminLogFilter, setAdminLogFilter] = useState<string>("ALL");
  const [adminLogDateFilter, setAdminLogDateFilter] = useState<string>("");
  const [selectedAuditLog, setSelectedAuditLog] = useState<VericredDatabase["audit_logs"][0] | null>(null);

  const handleToggleUserStatus = (userId: number) => {
    const targetUser = db.users.find((u) => u.id === userId);
    if (!targetUser) return;
    const nextStatus = targetUser.status === "Active" ? "Suspended" : "Active";
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);

    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, status: nextStatus, updated_at: now } : u
      ),
      issuer_profiles: prev.issuer_profiles.map((ip) =>
        ip.user_id === userId
          ? {
              ...ip,
              verification_status: nextStatus === "Active" ? "Verified" : "Suspended",
              verified_at: nextStatus === "Active" ? now : ip.verified_at,
            }
          : ip
      ),
      audit_logs: [
        {
          id: prev.audit_logs.length + 1,
          user_id: 8,
          actor_name: "Altaf Muhammad Hermansyah (Admin)",
          actor_role: "ADMIN",
          action: "User Management",
          entity_type: "users",
          entity_id: `USR-00${userId}`,
          details: `Mengubah status akun [${targetUser.name}] dari ${targetUser.status} menjadi ${nextStatus}.`,
          ip_address: "103.19.112.02",
          created_at: now,
        },
        ...prev.audit_logs,
      ],
    }));

    notify(`Status akun berhasil diubah (${targetUser.name} -> ${nextStatus})`, "success");
  };

  // ───────── 5. SCHEMA EXPLORER STATE ─────────
  const [selectedSchemaTable, setSelectedSchemaTable] = useState<keyof VericredDatabase>("credentials");

  const handleResetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setDb(INITIAL_VERICRED_DB);
    notify("Database simulasi VERICRED berhasil di-reset ke kondisi awal SRS v1.3.", "success");
  };

  // Filtered Issuer Credentials
  const filteredIssuerCredentials = useMemo(() => {
    return db.credentials.filter((c) => {
      const matchesStatus = issuerStatusFilter === "ALL" || c.status === issuerStatusFilter;
      if (!matchesStatus) return false;
      if (!issuerSearch.trim()) return true;
      const q = issuerSearch.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.holder_name.toLowerCase().includes(q) ||
        c.vc_code.toLowerCase().includes(q) ||
        c.credential_hash.toLowerCase().includes(q)
      );
    });
  }, [db.credentials, issuerSearch, issuerStatusFilter]);

  // Filtered Audit Logs
  const filteredAuditLogs = useMemo(() => {
    return db.audit_logs.filter((log) => {
      if (adminLogFilter !== "ALL" && log.action !== adminLogFilter) return false;
      if (adminLogDateFilter && !log.created_at.startsWith(adminLogDateFilter)) return false;
      return true;
    });
  }, [db.audit_logs, adminLogFilter, adminLogDateFilter]);

  // Metrics for Issuer & Workbench
  const totalValidCount = db.credentials.filter((c) => c.status === "Valid").length + 137; // 142 total like SRS wireframe
  const pendingApprovalCount = db.approval_requests.filter((a) => a.status === "Pending Review").length;
  const revokedCount = db.credentials.filter((c) => c.status === "Revoked").length;

  const jumpToWorkbench = (portal: WorkbenchPortal, subTab?: string) => {
    setActivePortal(portal);
    if (portal === "issuer" && subTab) setIssuerTab(subTab as IssuerSubTab);
    if (portal === "holder" && subTab) setHolderTab(subTab as HolderSubTab);
    if (portal === "admin" && subTab) setAdminTab(subTab as AdminSubTab);
    const el = document.getElementById("workbench");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      {/* ───────── N5 FLOATING PILL NAVIGATION (Tally DNA) ───────── */}
      <nav className="nav" aria-label="Navigasi Utama VERICRED">
        <a href="#top" className="nav__brand" aria-label="VERICRED Home">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="6" height="18" rx="1.5" fill="currentColor" />
            <rect x="11" y="8" width="6" height="13" rx="1.5" fill="currentColor" opacity="0.6" />
            <rect x="19" y="13" width="3" height="8" rx="1" fill="currentColor" opacity="0.35" />
          </svg>
          <span>VERICRED</span>
          <span className="nav__brand-badge">SRS v1.3</span>
        </a>

        <div className="nav__links">
          <button
            type="button"
            className={`nav__link ${activePortal === "verifier" ? "is-active" : ""}`}
            onClick={() => jumpToWorkbench("verifier")}
          >
            Verifier Publik
          </button>
          <button
            type="button"
            className={`nav__link ${activePortal === "issuer" ? "is-active" : ""}`}
            onClick={() => jumpToWorkbench("issuer", "manage")}
          >
            Issuer Portal
          </button>
          <button
            type="button"
            className={`nav__link ${activePortal === "holder" ? "is-active" : ""}`}
            onClick={() => jumpToWorkbench("holder", "credentials")}
          >
            Holder Portal
          </button>
          <button
            type="button"
            className={`nav__link ${activePortal === "admin" ? "is-active" : ""}`}
            onClick={() => jumpToWorkbench("admin", "users")}
          >
            Admin &amp; Audit
          </button>
          <button
            type="button"
            className={`nav__link ${activePortal === "schemas" ? "is-active" : ""}`}
            onClick={() => jumpToWorkbench("schemas")}
          >
            12 Tabel DB
          </button>
        </div>

        <button
          type="button"
          className="nav__cmdk"
          onClick={() => setCmdkOpen(true)}
          aria-label="Buka Pencarian Cepat (Ctrl+K)"
        >
          <Search size={13} />
          <span>Cari Hash / UC…</span>
          <kbd>⌘K</kbd>
        </button>

        <button
          type="button"
          className="nav__cta"
          onClick={() => jumpToWorkbench("issuer", "single")}
        >
          <span>Terbitkan</span>
          <span aria-hidden="true">→</span>
        </button>
      </nav>

      {/* ───────── HERO · MARQUEE HERO (Tally DNA) ───────── */}
      <section className="hero" id="top">
        <div className="container">
          <div className="hero__live" role="status" aria-live="polite">
            <span className="dot" aria-hidden="true" />
            <span>
              LIVE · L2 EVM TESTNET · <strong>{totalValidCount}</strong> SOULBOUND CREDENTIALS TERBIT
            </span>
          </div>

          <div className="hero__layout">
            <div>
              <h1 className="hero__h1">
                Bukti pencapaian digital yang <span className="accent-mark">terverifikasi</span> secara kriptografis.
              </h1>
              <p className="hero__sub">
                VERICRED menghubungkan penerbitan Soulbound Credential oleh{" "}
                <strong>Issuer</strong>, pengelolaan portofolio oleh <strong>Holder</strong>, dan
                pemeriksaan keaslian instan oleh <strong>Verifier</strong> melalui QR Code atau
                Hash ID — tanpa akun, tanpa biaya gas, dan bebas pemalsuan.
              </p>
              <div className="hero__ctas">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => jumpToWorkbench("verifier")}
                >
                  <ShieldCheck size={17} />
                  <span>Verifikasi Credential</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => jumpToWorkbench("issuer", "single")}
                >
                  <FilePlus2 size={17} />
                  <span>Buka Issuer Portal</span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => jumpToWorkbench("holder", "portfolio")}
                >
                  <FolderKanban size={17} />
                  <span>Digital Portfolio</span>
                </button>
              </div>
              <div className="hero__fineprint">
                <span>w3c vc v2.0</span>
                <span>ed25519 signature</span>
                <span>ipfs + l2 evm testnet</span>
                <span>tanpa registrasi untuk verifier</span>
              </div>
            </div>

            {/* Live Cryptographic Credential Receipt Card (Tally .invoice DNA) */}
            <aside className="invoice" aria-label="Pratinjau Verifikasi Credential Langsung">
              <div className="invoice__head">
                <div>
                  <div className="invoice__title">VC-2024-9981-AB4</div>
                  <div
                    style={{
                      fontSize: "var(--text-xs)",
                      color: "var(--color-ink-2)",
                      marginTop: "2px",
                    }}
                  >
                    Badan Sertifikasi Nasional Digital · KKNI L6
                  </div>
                </div>
                <span className="invoice__tag">VALID · ON-CHAIN</span>
              </div>

              <div className="invoice__rows">
                <div className="invoice__row">
                  <span>Kredensial</span>
                  <strong>Pengembang Piranti Lunak</strong>
                </div>
                <div className="invoice__row">
                  <span>Pemilik (Soulbound)</span>
                  <strong>Budi Santoso</strong>
                </div>
                <div className="invoice__row">
                  <span>Issuer DID</span>
                  <strong>did:vericred:inst-0042</strong>
                </div>
                <div className="invoice__row">
                  <span>Hash SHA-256</span>
                  <strong>0x7f83f94a…d2a882</strong>
                </div>
                <div className="invoice__row" style={{ color: "oklch(38% 0.14 145)" }}>
                  <span>Selective Disclosure</span>
                  <strong>ZKP Redacted ✓</strong>
                </div>
              </div>

              <div className="invoice__total">
                <span>Status Kriptografi</span>
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: "var(--text-base)",
                    fontWeight: 600,
                    color: "var(--color-ink-0)",
                  }}
                >
                  Ed25519Signature2020
                </span>
              </div>

              <div className="invoice__bar" aria-hidden="true">
                <i />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  marginTop: "12px",
                }}
              >
                <span
                  style={{
                    fontSize: "10px",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--color-ink-2)",
                  }}
                >
                  Uji cepat di konsol verifikasi:
                </span>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      handleRunVerification("VC-2024-9981-AB4", "Hash ID");
                      jumpToWorkbench("verifier");
                    }}
                  >
                    Cek Valid
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => {
                      handleRunVerification("99c2...41de", "Hash ID");
                      jumpToWorkbench("verifier");
                    }}
                  >
                    Cek Revoked
                  </button>
                </div>
              </div>
            </aside>
          </div>

          {/* Marquee Strip */}
          <div className="hero__marquee" aria-hidden="true">
            <div className="hero__marquee__track">
              <span>SOULBOUND · CREDENTIAL</span>
              <span>MULTI-LEVEL · APPROVAL</span>
              <span>BATCH · CSV · ISSUANCE</span>
              <span>PUBLIC · QR · VERIFICATION</span>
              <span>SELECTIVE · DISCLOSURE · ZKP</span>
              <span>ON-CHAIN · REVOCATION · REGISTRY</span>
              <span>SOULBOUND · CREDENTIAL</span>
              <span>MULTI-LEVEL · APPROVAL</span>
              <span>BATCH · CSV · ISSUANCE</span>
              <span>PUBLIC · QR · VERIFICATION</span>
              <span>SELECTIVE · DISCLOSURE · ZKP</span>
              <span>ON-CHAIN · REVOCATION · REGISTRY</span>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── INSTITUTIONS / ECOSYSTEM STRIP ───────── */}
      <section className="logos" aria-label="Ekosistem Institusi VERICRED">
        <div className="container">
          <div className="logos__label">
            Infrastruktur Proof of Achievement untuk Institusi Akademik &amp; Sertifikasi
          </div>
          <div className="logos__row">
            <div>Universitas Airlangga</div>
            <div>fakultas/vokasi</div>
            <div>BSND · Nasional</div>
            <div>BNSP · RI</div>
            <div>L2 EVM Testnet</div>
            <div>IPFS / Arweave</div>
          </div>
        </div>
      </section>

      {/* ───────── INTERACTIVE WORKBENCH CONSOLE (#workbench) ───────── */}
      <section className="workbench" id="workbench">
        <div className="container">
          <div className="section-head">
            <h2 className="section-head__title">
              Satu konsol terpadu untuk <span className="accent-mark">seluruh</span> siklus credential.
            </h2>
            <p className="section-head__desc">
              Pilih portal di panel kiri untuk menjalankan seluruh 10 Use Case SRS VERICRED secara
              interaktif — mulai dari verifikasi publik tanpa login, penerbitan satuan &amp; batch
              CSV, persetujuan bertingkat (Multi-Level Approval), pencabutan (Revocation), hingga
              pengelolaan Digital Portfolio dan Audit Log Admin.
            </p>
          </div>

          {/* Notification Banner inside Workbench if any action was triggered */}
          {bannerMessage && (
            <div
              role="status"
              aria-live="polite"
              style={{
                marginBottom: "var(--space-md)",
                padding: "12px 16px",
                borderRadius: "var(--radius-md)",
                border: "var(--rule-soft)",
                background:
                  bannerMessage.tone === "danger"
                    ? "var(--color-danger-tint)"
                    : bannerMessage.tone === "warning"
                    ? "color-mix(in oklch, var(--color-warning) 20%, var(--color-paper-0))"
                    : "color-mix(in oklch, var(--color-success) 18%, var(--color-paper-0))",
                color:
                  bannerMessage.tone === "danger"
                    ? "var(--color-danger)"
                    : "var(--color-ink-0)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                fontWeight: 500,
                fontSize: "var(--text-sm)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {bannerMessage.tone === "danger" ? (
                  <AlertTriangle size={18} />
                ) : (
                  <CheckCircle2 size={18} />
                )}
                <span>{bannerMessage.text}</span>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setBannerMessage(null)}
              >
                Tutup
              </button>
            </div>
          )}

          <div className="bench" role="region" aria-label="VERICRED Application Workbench">
            {/* LEFT SIDEBAR RAIL */}
            <aside className="bench__rail">
              <div>
                <div className="bench__brand">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="3" y="3" width="6" height="18" rx="1.5" />
                      <rect x="11" y="9" width="6" height="12" rx="1.5" opacity="0.55" />
                      <rect x="19" y="14" width="3" height="7" rx="1" opacity="0.3" />
                    </svg>
                    <span>VERICRED Registry</span>
                  </div>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "10px",
                      color: "oklch(36% 0.14 145)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    ● NODE: ACTIVE
                  </span>
                </div>

                <div className="bench__section-label">1 · Akses Publik (Tanpa Akun)</div>
                <div className="bench__nav">
                  <button
                    type="button"
                    className={`bench__navitem ${activePortal === "verifier" ? "is-active" : ""}`}
                    onClick={() => setActivePortal("verifier")}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <QrCode size={15} />
                      <span>Verifier Portal</span>
                    </span>
                    <span className="bench__navitem-badge">UC-08</span>
                  </button>
                </div>

                <div className="bench__section-label">2 · Portal Terautentikasi (SSO)</div>
                <div className="bench__nav">
                  <button
                    type="button"
                    className={`bench__navitem ${activePortal === "issuer" ? "is-active" : ""}`}
                    onClick={() => {
                      setActivePortal("issuer");
                      setCurrentRole("ISSUER");
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <ShieldCheck size={15} />
                      <span>Issuer Portal</span>
                    </span>
                    <span className="bench__navitem-badge">UC 01–04</span>
                  </button>

                  <button
                    type="button"
                    className={`bench__navitem ${activePortal === "holder" ? "is-active" : ""}`}
                    onClick={() => {
                      setActivePortal("holder");
                      setCurrentRole("HOLDER");
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <FolderKanban size={15} />
                      <span>Holder Portal</span>
                    </span>
                    <span className="bench__navitem-badge">UC 05–07</span>
                  </button>

                  <button
                    type="button"
                    className={`bench__navitem ${activePortal === "admin" ? "is-active" : ""}`}
                    onClick={() => {
                      setActivePortal("admin");
                      setCurrentRole("ADMIN");
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <UserCheck size={15} />
                      <span>Admin &amp; Audit Log</span>
                    </span>
                    <span className="bench__navitem-badge">UC 09–10</span>
                  </button>
                </div>

                <div className="bench__section-label">3 · Artefak Pemodelan SRS</div>
                <div className="bench__nav">
                  <button
                    type="button"
                    className={`bench__navitem ${activePortal === "schemas" ? "is-active" : ""}`}
                    onClick={() => setActivePortal("schemas")}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <Database size={15} />
                      <span>Schemas &amp; 12 Tabel</span>
                    </span>
                    <span className="bench__navitem-badge">BAB 4</span>
                  </button>
                </div>
              </div>

              {/* Simulated Google Sign-In & Ledger Status Card at bottom of rail */}
              <div
                style={{
                  background: "var(--color-paper-0)",
                  border: "var(--rule-hair)",
                  borderRadius: "var(--radius-md)",
                  padding: "12px",
                  fontSize: "var(--text-xs)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontFamily: "var(--font-mono)",
                    fontSize: "10px",
                    textTransform: "uppercase",
                    color: "var(--color-ink-2)",
                  }}
                >
                  <span>Google Sign-In (OAuth 2.0)</span>
                  <KeyRound size={12} />
                </div>
                <div style={{ fontWeight: 600, color: "var(--color-ink-0)" }}>
                  {activePortal === "verifier"
                    ? "Mode Publik (Tanpa Login)"
                    : activePortal === "issuer"
                    ? "Universitas Airlangga (Issuer)"
                    : activePortal === "holder"
                    ? "Rian Hidayat, S.Kom. (Holder)"
                    : activePortal === "admin"
                    ? "Altaf M. Hermansyah (Admin)"
                    : "Inspector Arsitektur SRS"}
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "10px",
                    color: "var(--color-ink-2)",
                  }}
                >
                  {activePortal === "verifier"
                    ? "Akses terbuka · W3C VC v2.0"
                    : activePortal === "issuer"
                    ? "did:ion:0x88f4c92a11b7e291"
                    : activePortal === "holder"
                    ? "did:vericred:id-09827361"
                    : "Role: SYSTEM_ADMIN"}
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={handleResetDemoData}
                  style={{ width: "100%", marginTop: "4px" }}
                >
                  <RefreshCw size={12} />
                  <span>Reset Data Demo</span>
                </button>
              </div>
            </aside>

            {/* RIGHT MAIN WORKSPACE */}
            <div className="bench__main">
              {/* ════════════════════════════════════════════════════════════════════
                  PORTAL 1: PUBLIC VERIFIER PORTAL (UC-08 — Appendix C 5.3.3, 5.3.4, 5.3.5)
                 ════════════════════════════════════════════════════════════════════ */}
              {activePortal === "verifier" && (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "var(--text-xs)",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          color: "var(--color-accent)",
                        }}
                      >
                        ● PUBLIC NODE · AKSES PUBLIK (TANPA AKUN) · UC-08
                      </div>
                      <h3
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: "var(--text-xl)",
                          fontWeight: 600,
                          margin: "4px 0 4px",
                        }}
                      >
                        Verifikasi Keaslian Credential VERICRED
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "var(--text-sm)",
                          color: "var(--color-ink-1)",
                        }}
                      >
                        Layanan publik cepat &amp; aman untuk memeriksa validitas sertifikat dan
                        credential digital berbasis kriptografi tanpa perlu login.
                      </p>
                    </div>

                    <div className="subtabs" role="tablist">
                      <button
                        type="button"
                        className={`subtab ${verifyMode === "hash" ? "is-active" : ""}`}
                        onClick={() => setVerifyMode("hash")}
                      >
                        <Search size={13} />
                        <span># Pencarian Hash ID</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${verifyMode === "qr" ? "is-active" : ""}`}
                        onClick={() => setVerifyMode("qr")}
                      >
                        <QrCode size={13} />
                        <span>Pindai QR Code</span>
                      </button>
                    </div>
                  </div>

                  {/* Input / Scanner Box */}
                  {verifyMode === "hash" ? (
                    <div className="panel-card">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRunVerification(verifyInput, "Hash ID");
                        }}
                        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
                      >
                        <label className="field__label" htmlFor="verify-hash-input">
                          Masukkan Hash ID (SHA-256) atau Kode Credential (VC-ID)
                        </label>
                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                          <input
                            id="verify-hash-input"
                            className="field__input"
                            style={{
                              flex: "1 1 280px",
                              fontFamily: "var(--font-mono)",
                            }}
                            value={verifyInput}
                            onChange={(e) => setVerifyInput(e.target.value)}
                            placeholder="e.g. VC-2024-9981-AB4 atau ID_Valid_001"
                          />
                          <button type="submit" className="btn btn--primary">
                            <Search size={16} />
                            <span>Periksa Keaslian</span>
                          </button>
                        </div>

                        {/* Pintasan Cepat / Demo Presets (Matches Appendix C 5.3.4) */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                            marginTop: "4px",
                          }}
                        >
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                              color: "var(--color-ink-2)",
                              textTransform: "uppercase",
                            }}
                          >
                            Pintasan Demo SRS:
                          </span>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => handleRunVerification("VC-2024-9981-AB4", "Hash ID")}
                          >
                            ✓ VC-2024-9981-AB4 (Valid · BSND)
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => handleRunVerification("VC-2023-0881", "Hash ID")}
                          >
                            ✓ VC-2023-0881 (Ijazah Rian Hidayat)
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() => handleRunVerification("99c2...41de", "Hash ID")}
                          >
                            ✕ 99c2...41de (Revoked · SK Rektor)
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => handleRunVerification("ID_Tidak_Valid_999", "Hash ID")}
                          >
                            ? Hash Tidak Terdaftar
                          </button>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div
                      className="panel-card"
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                        gap: "var(--space-lg)",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          background: "var(--color-paper-0)",
                          border: "2px dashed color-mix(in oklch, var(--color-ink-0) 20%, transparent)",
                          borderRadius: "var(--radius-lg)",
                          padding: "var(--space-xl)",
                          textAlign: "center",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "12px",
                        }}
                      >
                        <div
                          style={{
                            width: "96px",
                            height: "96px",
                            borderRadius: "var(--radius-md)",
                            border: "2px solid var(--color-accent)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: "var(--color-accent-tint)",
                            color: "var(--color-accent)",
                          }}
                        >
                          <QrCode size={44} />
                        </div>
                        <div style={{ fontWeight: 600 }}>
                          {qrScanning
                            ? "Memindai aliran kamera & mengekstrak payload W3C VC…"
                            : "Arahkan Kamera ke QR Code Dokumen"}
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "var(--text-xs)",
                            color: "var(--color-ink-2)",
                            maxWidth: "34ch",
                          }}
                        >
                          Pastikan kode QR berada di dalam bingkai bidik atau unggah tangkapan
                          layar sertifikat digital.
                        </p>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            onClick={() => {
                              setQrScanning(true);
                              setTimeout(() => {
                                setQrScanning(false);
                                handleRunVerification("VC-2024-9981-AB4", "QR Code");
                                setVerifyMode("hash");
                              }, 500);
                            }}
                          >
                            <QrCode size={14} />
                            <span>Simulasi Scan QR Valid</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() => {
                              setQrScanning(true);
                              setTimeout(() => {
                                setQrScanning(false);
                                handleRunVerification("99c2...41de", "QR Code");
                                setVerifyMode("hash");
                              }, 500);
                            }}
                          >
                            <QrCode size={14} />
                            <span>Simulasi Scan QR Revoked</span>
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        <div style={{ fontWeight: 600, fontSize: "var(--text-base)" }}>
                          3 Langkah Mudah Verifikasi (Standar W3C VC)
                        </div>
                        <div className="panel-card--white" style={{ padding: "12px", borderRadius: "var(--radius-sm)" }}>
                          <strong>1. Scan / Input Identitas Hash</strong>
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-1)" }}>
                            Mengekstrak nilai Hash ID unik dari QR Code atau input pencarian.
                          </div>
                        </div>
                        <div className="panel-card--white" style={{ padding: "12px", borderRadius: "var(--radius-sm)" }}>
                          <strong>2. Validasi Kriptografis &amp; Signature Issuer</strong>
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-1)" }}>
                            Memastikan tanda tangan digital Ed25519 instansi penerbit belum pernah dimodifikasi.
                          </div>
                        </div>
                        <div className="panel-card--white" style={{ padding: "12px", borderRadius: "var(--radius-sm)" }}>
                          <strong>3. Pantau Status Valid / Dicabut (Revoked)</strong>
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-1)" }}>
                            Sinkronisasi instan terhadap Revocation Registry di jaringan L2 EVM Testnet.
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ───────── CREDENTIAL VERIFICATION RESULT (Appendix C 5.3.5) ───────── */}
                  {!verificationLookup?.found ? (
                    <div
                      className="panel-card"
                      style={{
                        borderColor: "var(--color-danger)",
                        background: "var(--color-danger-tint)",
                        display: "flex",
                        alignItems: "center",
                        gap: "16px",
                      }}
                    >
                      <XCircle size={32} color="var(--color-danger)" />
                      <div>
                        <div style={{ fontWeight: 600, color: "var(--color-danger)" }}>
                          Credential Tidak Ditemukan atau Tidak Valid
                        </div>
                        <div style={{ fontSize: "var(--text-sm)", color: "var(--color-ink-1)" }}>
                          Hash ID / VC-ID <code>{verifiedTarget}</code> tidak terdaftar pada basis
                          data VERICRED maupun ledger L2 EVM Testnet. Periksa kembali kode yang Anda
                          masukkan.
                        </div>
                      </div>
                    </div>
                  ) : verificationLookup.found.status === "Revoked" ? (
                    /* REVOKED RESULT VIEW (Matches Page 73 Right Wireframe!) */
                    <div
                      className="panel-card--white"
                      style={{
                        borderRadius: "var(--radius-lg)",
                        overflow: "hidden",
                        border: "2px solid var(--color-danger)",
                      }}
                    >
                      <div
                        style={{
                          background: "var(--color-ink-0)",
                          color: "var(--color-paper-0)",
                          padding: "var(--space-lg)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "8px",
                          }}
                        >
                          <span
                            className="status-pill status-pill--revoked"
                            style={{
                              background: "var(--color-danger)",
                              color: "var(--color-paper-0)",
                            }}
                          >
                            ✕ STATUS: REVOKED (DICABUT) — Kredensial Dibatalkan
                          </span>
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                              color: "color-mix(in oklch, var(--color-paper-0) 70%, transparent)",
                            }}
                          >
                            CRYPTOGRAPHIC AUDIT: FAILED | LEDGER_STATE: REVOKED
                          </span>
                        </div>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "12px",
                            background: "color-mix(in oklch, var(--color-paper-0) 7%, transparent)",
                            padding: "14px",
                            borderRadius: "var(--radius-md)",
                          }}
                        >
                          <div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "10px",
                                textTransform: "uppercase",
                                opacity: 0.7,
                              }}
                            >
                              ALASAN PENCABUTAN (REVOCATION REASON)
                            </div>
                            <div style={{ fontWeight: 600, marginTop: "4px", fontSize: "var(--text-sm)" }}>
                              {verificationLookup.revocation?.sk_number ||
                                "SK Rektor No. 042/SK/REV/2024"}{" "}
                              —{" "}
                              {verificationLookup.revocation?.reason ||
                                "Pelanggaran Integritas Akademik / Pembatalan Administratif Terpusat"}
                            </div>
                          </div>
                          <div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "10px",
                                textTransform: "uppercase",
                                opacity: 0.7,
                              }}
                            >
                              WAKTU PENCABUTAN &amp; ON-CHAIN STATUS
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                marginTop: "4px",
                                fontSize: "var(--text-xs)",
                              }}
                            >
                              {verificationLookup.revocation?.revoked_at || "14 Okt 2024, 10:15 WIB"}{" "}
                              · REVOKED (Index #0981)
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: "var(--space-lg)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "var(--space-md)",
                        }}
                      >
                        <div
                          style={{
                            padding: "12px 14px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--color-danger-tint)",
                            color: "var(--color-danger)",
                            fontSize: "var(--text-xs)",
                          }}
                        >
                          <strong>Validasi Kriptografis Sebagian:</strong> Tanda tangan digital
                          penerbit terbukti VALID secara asimetris, namun entri status pada{" "}
                          <em>Revocation Registry (Smart Contract)</em> terkonfirmasi telah dicabut.
                          Kredensial ini ditolak untuk seluruh verifikasi keabsahan.
                        </div>

                        <div className="form-grid">
                          <div className="panel-card">
                            <div className="field__label">1 · Informasi Kredensial (INVALID SCHEMA)</div>
                            <div style={{ fontWeight: 600, fontSize: "var(--text-md)", marginTop: "4px" }}>
                              {verificationLookup.found.title}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "11px",
                                color: "var(--color-danger)",
                                marginTop: "2px",
                              }}
                            >
                              [TIDAK AKTIF / INVALID] · {verificationLookup.found.vc_code}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "11px",
                                color: "var(--color-ink-2)",
                                marginTop: "8px",
                                wordBreak: "break-all",
                              }}
                            >
                              Hash SHA-256: {verificationLookup.found.credential_hash}
                            </div>
                          </div>

                          <div className="panel-card">
                            <div className="field__label">2 · Entitas Penerbit &amp; Subjek Penerima</div>
                            <div style={{ fontWeight: 600, marginTop: "4px" }}>
                              {verificationLookup.found.issuer_name}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "11px",
                                color: "var(--color-ink-2)",
                              }}
                            >
                              DID: {verificationLookup.found.issuer_did}
                            </div>
                            <div style={{ marginTop: "10px", fontSize: "var(--text-sm)" }}>
                              Subjek Penerima: <strong>{verificationLookup.found.holder_name}</strong>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            onClick={() => setShowRevocationLogModal(true)}
                          >
                            <History size={14} />
                            <span>Lihat Bukti Pencabutan (Revocation Log)</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => handleRunVerification("VC-2024-9981-AB4", "Hash ID")}
                          >
                            <span>Periksa Credential Lain (Contoh Valid)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* VALID & VERIFIED RESULT VIEW (Matches Page 73 Left Wireframe!) */
                    <div
                      className="panel-card--white"
                      style={{
                        borderRadius: "var(--radius-lg)",
                        overflow: "hidden",
                        border: "var(--rule-soft)",
                      }}
                    >
                      <div
                        style={{
                          background: "var(--color-ink-0)",
                          color: "var(--color-paper-0)",
                          padding: "var(--space-lg)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                          <CheckCircle2 size={28} color="var(--color-companion)" />
                          <div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "11px",
                                letterSpacing: "0.08em",
                                color: "var(--color-companion)",
                                fontWeight: 600,
                              }}
                            >
                              STATUS: VALID &amp; TERVERIFIKASI · Proof: OK (Ed25519)
                            </div>
                            <div style={{ fontWeight: 600, fontSize: "var(--text-md)" }}>
                              Integritas Kredensial Terkonfirmasi pada Ledger
                            </div>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            style={{
                              color: "var(--color-paper-0)",
                              borderColor: "color-mix(in oklch, var(--color-paper-0) 24%, transparent)",
                            }}
                            onClick={() => {
                              if (typeof navigator !== "undefined" && navigator.clipboard) {
                                navigator.clipboard.writeText(verificationLookup.found!.credential_hash);
                              }
                              notify("Hash ID SHA-256 berhasil disalin ke clipboard", "success");
                            }}
                          >
                            <Copy size={13} />
                            <span>Salin Hash</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            style={{
                              background: "var(--color-companion)",
                              color: "var(--color-ink-0)",
                              borderColor: "var(--color-companion)",
                            }}
                            onClick={() => {
                              if (typeof window !== "undefined") window.print();
                            }}
                          >
                            <Printer size={13} />
                            <span>Unduh Bukti Verifikasi (PDF)</span>
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: "var(--space-lg)",
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                          gap: "var(--space-md)",
                        }}
                      >
                        {/* 1. Informasi Kredensial */}
                        <div className="panel-card">
                          <div className="field__label">1 · INFORMASI KREDENSIAL (W3C VC v2.0)</div>
                          <div style={{ fontWeight: 600, fontSize: "var(--text-md)", marginTop: "6px" }}>
                            {verificationLookup.found.title}
                          </div>
                          <p
                            style={{
                              fontSize: "var(--text-xs)",
                              color: "var(--color-ink-1)",
                              margin: "6px 0 10px",
                            }}
                          >
                            {verificationLookup.found.description}
                          </p>
                          <div
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                              background: "var(--color-paper-0)",
                              padding: "8px 10px",
                              borderRadius: "var(--radius-sm)",
                              border: "var(--rule-hair)",
                              wordBreak: "break-all",
                            }}
                          >
                            HASH (SHA-256): {verificationLookup.found.credential_hash}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginTop: "10px",
                              fontSize: "var(--text-xs)",
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            <span>TERBIT: {verificationLookup.found.issued_at}</span>
                            <span>BERLAKU: {verificationLookup.found.expired_at}</span>
                          </div>
                        </div>

                        {/* 2. Entitas Penerbit (Issuer) */}
                        <div className="panel-card">
                          <div className="field__label">2 · ENTITAS PENERBIT (ISSUER · OTORITAS RESMI)</div>
                          <div style={{ fontWeight: 600, fontSize: "var(--text-md)", marginTop: "6px" }}>
                            {verificationLookup.found.issuer_name}
                          </div>
                          <div
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                              color: "var(--color-accent)",
                              marginTop: "4px",
                            }}
                          >
                            ISSUER DID: {verificationLookup.found.issuer_did}
                          </div>
                          <div
                            style={{
                              marginTop: "10px",
                              fontSize: "var(--text-xs)",
                              color: "var(--color-ink-1)",
                            }}
                          >
                            Status Kunci Publik:{" "}
                            <strong>Valid &amp; Terdaftar pada Ledger (RSA-4096 / Ed25519)</strong>
                          </div>
                          <div
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "11px",
                              color: "var(--color-ink-2)",
                              marginTop: "8px",
                              wordBreak: "break-all",
                            }}
                          >
                            IPFS Metadata: {verificationLookup.found.ipfs_uri}
                          </div>
                        </div>

                        {/* 3. Pemilik Kredensial (Holder + ZKP Selective Disclosure) */}
                        <div className="panel-card">
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <span className="field__label">3 · PEMILIK KREDENSIAL (HOLDER)</span>
                            <span className="status-pill status-pill--valid">
                              {verificationLookup.found.zkp_redacted ? "ZKP: Redacted" : "Full Disclosure"}
                            </span>
                          </div>
                          <div style={{ fontWeight: 600, fontSize: "var(--text-md)", marginTop: "6px" }}>
                            {verificationLookup.found.holder_name}
                          </div>
                          <div
                            style={{
                              marginTop: "8px",
                              padding: "8px 10px",
                              borderRadius: "var(--radius-sm)",
                              background: "var(--color-paper-0)",
                              border: "var(--rule-hair)",
                              fontSize: "11px",
                              color: "var(--color-ink-1)",
                            }}
                          >
                            <strong>Kebijakan Privasi Zero-Knowledge:</strong> Detail identitas
                            sensitif lainnya (NIK, Tanggal Lahir, Domisili) disembunyikan sesuai
                            preferensi Holder dan protokol <em>selective disclosure</em>.
                          </div>
                        </div>

                        {/* 4. Informasi Pencapaian & QR Receipt */}
                        <div
                          className="panel-card"
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "14px",
                          }}
                        >
                          <div>
                            <div className="field__label">4 · INFORMASI PENCAPAIAN</div>
                            <div style={{ fontWeight: 600, marginTop: "6px" }}>
                              {verificationLookup.found.level}
                            </div>
                            <div
                              style={{
                                fontSize: "var(--text-sm)",
                                color: "oklch(36% 0.14 145)",
                                fontWeight: 500,
                                marginTop: "4px",
                              }}
                            >
                              {verificationLookup.found.evaluation_result}
                            </div>
                            <div
                              style={{
                                fontFamily: "var(--font-mono)",
                                fontSize: "10px",
                                color: "var(--color-ink-2)",
                                marginTop: "8px",
                              }}
                            >
                              Tx L2: {verificationLookup.found.blockchain_tx_hash.slice(0, 22)}…
                            </div>
                          </div>
                          <QrCodeSvg value={verificationLookup.found.vc_code} size={96} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Recent Local Verification History (Matches Appendix C 5.3.3 bottom) */}
                  <div className="panel-card">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "10px",
                      }}
                    >
                      <span className="field__label">Riwayat Verifikasi Terakhir (Sesi Lokal &amp; Publik)</span>
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "11px",
                          color: "var(--color-ink-2)",
                        }}
                      >
                        {db.verifications.length} Pemeriksaan Tercatat
                      </span>
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Kode VC / Hash</th>
                            <th>Nama Kredensial</th>
                            <th>Metode</th>
                            <th>Waktu</th>
                            <th>Hasil Validasi</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {db.verifications.slice(0, 5).map((v) => (
                            <tr key={v.id}>
                              <td style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>
                                {v.vc_code}
                              </td>
                              <td>{v.credential_title}</td>
                              <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                {v.verification_method}
                              </td>
                              <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                {v.verified_at}
                              </td>
                              <td>
                                <span
                                  className={`status-pill ${
                                    v.result.includes("VALID")
                                      ? "status-pill--valid"
                                      : v.result.includes("REVOKED")
                                      ? "status-pill--revoked"
                                      : "status-pill--pending"
                                  }`}
                                >
                                  {v.result}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => setVerifiedTarget(v.vc_code)}
                                >
                                  Buka
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {/* ════════════════════════════════════════════════════════════════════
                  PORTAL 2: ISSUER PORTAL (UC-01, UC-02, UC-03, UC-04 — Appendix C 5.3.1)
                 ════════════════════════════════════════════════════════════════════ */}
              {activePortal === "issuer" && (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "var(--text-xs)",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          color: "var(--color-accent)",
                        }}
                      >
                        ● ROLE: INSTITUTION / ISSUER (did:ion:0x88f4c92a11b7e291)
                      </div>
                      <h3
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: "var(--text-xl)",
                          fontWeight: 600,
                          margin: "4px 0 4px",
                        }}
                      >
                        Issuer Portal — Universitas Airlangga
                      </h3>
                    </div>

                    <div className="subtabs" role="tablist">
                      <button
                        type="button"
                        className={`subtab ${issuerTab === "manage" ? "is-active" : ""}`}
                        onClick={() => setIssuerTab("manage")}
                      >
                        <span>Kelola &amp; Arsip (UC-03/04)</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${issuerTab === "single" ? "is-active" : ""}`}
                        onClick={() => setIssuerTab("single")}
                      >
                        <span>+ Terbitkan Credential (UC-01)</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${issuerTab === "batch" ? "is-active" : ""}`}
                        onClick={() => setIssuerTab("batch")}
                      >
                        <span>+ Batch Issuance CSV (UC-01)</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${issuerTab === "approval" ? "is-active" : ""}`}
                        onClick={() => setIssuerTab("approval")}
                      >
                        <span>Multi-Level Approval (UC-02)</span>
                        {pendingApprovalCount > 0 && (
                          <span className="status-pill status-pill--pending">
                            {pendingApprovalCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Metric Row matching Appendix C 5.3.1 */}
                  <div className="bench__statrow">
                    <div className="bench__stat">
                      <div className="label">TOTAL TERBIT</div>
                      <div className="value">
                        <span>{totalValidCount}</span>
                        <span className="delta">Akumulasi valid</span>
                      </div>
                    </div>
                    <div className="bench__stat">
                      <div className="label">MENUNGGU APPROVAL</div>
                      <div className="value">
                        <span>{pendingApprovalCount}</span>
                        <span className="status-pill status-pill--pending">Need Sign-off</span>
                      </div>
                    </div>
                    <div className="bench__stat">
                      <div className="label">BATCH TERCATAT</div>
                      <div className="value">
                        <span>{db.issuance_batches.length}</span>
                        <span className="status-pill status-pill--draft">Merkle Batch</span>
                      </div>
                    </div>
                    <div className="bench__stat">
                      <div className="label">REVOKED (DICABUT)</div>
                      <div className="value">
                        <span>{revokedCount}</span>
                        <span className="status-pill status-pill--revoked">On-Chain</span>
                      </div>
                    </div>
                  </div>

                  {/* ISSUER SUBTAB 1: KELOLA & ARSIP CREDENTIAL (UC-03 & UC-04) */}
                  {issuerTab === "manage" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div
                        className="panel-card"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div style={{ display: "flex", gap: "8px", flex: "1 1 280px" }}>
                          <input
                            className="field__input"
                            placeholder="Cari berdasarkan nama Holder, judul, atau Hash ID…"
                            value={issuerSearch}
                            onChange={(e) => setIssuerSearch(e.target.value)}
                          />
                          <select
                            className="field__input"
                            style={{ width: "auto" }}
                            value={issuerStatusFilter}
                            onChange={(e) => setIssuerStatusFilter(e.target.value)}
                            aria-label="Filter status credential"
                          >
                            <option value="ALL">Semua Status</option>
                            <option value="Valid">Aktif (Valid)</option>
                            <option value="Pending Review">Menunggu Approval</option>
                            <option value="Revoked">Revoked (Dicabut)</option>
                          </select>
                        </div>

                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            onClick={() => setIssuerTab("single")}
                          >
                            <FilePlus2 size={14} />
                            <span>+ Terbitkan Credential</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setIssuerTab("batch")}
                          >
                            <FileSpreadsheet size={14} />
                            <span>+ Batch Issuance</span>
                          </button>
                        </div>
                      </div>

                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>VC-ID / Hash</th>
                              <th>Judul Credential</th>
                              <th>Subjek Penerima (Holder)</th>
                              <th>Tanggal Terbit</th>
                              <th>Status</th>
                              <th>Aksi Pengelolaan (UC-03 / UC-04)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredIssuerCredentials.map((cred) => (
                              <tr key={cred.id}>
                                <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                                  <div>{cred.vc_code}</div>
                                  <div
                                    style={{
                                      fontSize: "10px",
                                      color: "var(--color-ink-2)",
                                      fontWeight: 400,
                                    }}
                                  >
                                    {cred.credential_hash.slice(0, 14)}…
                                  </div>
                                </td>
                                <td>
                                  <div style={{ fontWeight: 600 }}>{cred.title}</div>
                                  <div style={{ fontSize: "12px", color: "var(--color-ink-2)" }}>
                                    {cred.credential_type}
                                  </div>
                                </td>
                                <td>
                                  <div style={{ fontWeight: 500 }}>{cred.holder_name}</div>
                                  <div style={{ fontSize: "12px", color: "var(--color-ink-2)" }}>
                                    {cred.holder_email}
                                  </div>
                                </td>
                                <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                  {cred.issued_at}
                                </td>
                                <td>
                                  <span
                                    className={`status-pill ${
                                      cred.status === "Valid"
                                        ? "status-pill--valid"
                                        : cred.status === "Revoked"
                                        ? "status-pill--revoked"
                                        : "status-pill--pending"
                                    }`}
                                  >
                                    {cred.status === "Valid" ? "Aktif" : cred.status}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    <button
                                      type="button"
                                      className="btn btn--ghost btn--sm"
                                      onClick={() => setSelectedCredentialDetail(cred)}
                                    >
                                      <Eye size={13} />
                                      <span>Detail</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn--ghost btn--sm"
                                      onClick={() => {
                                        handleRunVerification(cred.vc_code, "Hash ID");
                                        setActivePortal("verifier");
                                      }}
                                    >
                                      <ShieldCheck size={13} />
                                      <span>Verifikasi</span>
                                    </button>
                                    {cred.status === "Valid" && (
                                      <button
                                        type="button"
                                        className="btn btn--danger btn--sm"
                                        onClick={() => setRevokeModalTarget(cred)}
                                      >
                                        <Ban size={13} />
                                        <span>Revoke</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* ISSUER SUBTAB 2: TERBITKAN CREDENTIAL SATUAN (UC-01) */}
                  {issuerTab === "single" && (
                    <div className="panel-card">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "8px",
                          marginBottom: "var(--space-md)",
                        }}
                      >
                        <div>
                          <div className="field__label">UC-01 · PENERBITAN CREDENTIAL SATUAN</div>
                          <h4 style={{ margin: "4px 0 0", fontSize: "var(--text-lg)" }}>
                            Formulir Penerbitan Soulbound Credential Baru
                          </h4>
                        </div>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() =>
                            setSingleForm({
                              title: "Sertifikat Kelulusan & Kompetensi Rekayasa Perangkat Lunak",
                              credential_type: "Academic & Professional Certification",
                              holder_name: "Rian Hidayat, S.Kom.",
                              holder_identity: "NIM 434251001",
                              holder_email: "rian.hidayat@alumni.unair.ac.id",
                              level: "Sarjana Terapan · KKNI Level 6",
                              evaluation_result: "Lulus dengan Predikat Sangat Memuaskan (Skor 96/100)",
                              description:
                                "Diterbitkan sebagai bukti kompetensi perancangan sistem perangkat lunak terdistribusi berbasis SRS IEEE 830.",
                              expired_at: "Seumur Hidup (Soulbound)",
                              require_approval: false,
                            })
                          }
                        >
                          <Sparkles size={13} />
                          <span>Isi Contoh Data Cepat</span>
                        </button>
                      </div>

                      <form onSubmit={handleSingleIssuanceSubmit} className="form-grid">
                        <div className="field">
                          <label className="field__label" htmlFor="single-title">
                            Nama / Judul Credential *
                          </label>
                          <input
                            id="single-title"
                            className="field__input"
                            placeholder="Contoh: Sertifikat Kelulusan"
                            value={singleForm.title}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, title: e.target.value })
                            }
                          />
                        </div>

                        <div className="field">
                          <label className="field__label" htmlFor="single-type">
                            Kategori / Skema W3C VC *
                          </label>
                          <select
                            id="single-type"
                            className="field__input"
                            value={singleForm.credential_type}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, credential_type: e.target.value })
                            }
                          >
                            <option value="Academic Degree (W3C VC v2.0)">
                              Academic Degree (W3C VC v2.0)
                            </option>
                            <option value="Professional Certification (VC-SCHEMA-401)">
                              Professional Certification (VC-SCHEMA-401)
                            </option>
                            <option value="Training & Workshop">Training &amp; Workshop</option>
                            <option value="Competition Award">Competition Award</option>
                            <option value="Committee / Leadership">Committee / Leadership</option>
                          </select>
                        </div>

                        <div className="field">
                          <label className="field__label" htmlFor="single-holder-name">
                            Nama Lengkap Penerima (Holder) *
                          </label>
                          <input
                            id="single-holder-name"
                            className="field__input"
                            placeholder="Contoh: Rian Hidayat, S.Kom."
                            value={singleForm.holder_name}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, holder_name: e.target.value })
                            }
                          />
                        </div>

                        <div className="field">
                          <label className="field__label" htmlFor="single-holder-email">
                            Email Akun Holder *
                          </label>
                          <input
                            id="single-holder-email"
                            className="field__input"
                            placeholder="Contoh: rian.hidayat@alumni.unair.ac.id"
                            value={singleForm.holder_email}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, holder_email: e.target.value })
                            }
                          />
                        </div>

                        <div className="field">
                          <label className="field__label" htmlFor="single-identity">
                            NIM / Nomor Identitas Institusi
                          </label>
                          <input
                            id="single-identity"
                            className="field__input"
                            placeholder="Contoh: NIM 434251001"
                            value={singleForm.holder_identity}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, holder_identity: e.target.value })
                            }
                          />
                        </div>

                        <div className="field">
                          <label className="field__label" htmlFor="single-level">
                            Tingkat Kemahiran / Level KKNI
                          </label>
                          <input
                            id="single-level"
                            className="field__input"
                            value={singleForm.level}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, level: e.target.value })
                            }
                          />
                        </div>

                        <div className="field field--full">
                          <label className="field__label" htmlFor="single-eval">
                            Hasil Evaluasi Asesmen / Predikat Kelulusan *
                          </label>
                          <input
                            id="single-eval"
                            className="field__input"
                            placeholder="Contoh: Lulus dengan Predikat Sangat Memuaskan"
                            value={singleForm.evaluation_result}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, evaluation_result: e.target.value })
                            }
                          />
                        </div>

                        <div className="field field--full">
                          <label className="field__label" htmlFor="single-desc">
                            Deskripsi Pencapaian &amp; Metadata IPFS
                          </label>
                          <textarea
                            id="single-desc"
                            rows={2}
                            className="field__input"
                            placeholder="Rincian kompetensi atau kegiatan yang dicapai oleh penerima…"
                            value={singleForm.description}
                            onChange={(e) =>
                              setSingleForm({ ...singleForm, description: e.target.value })
                            }
                          />
                        </div>

                        <div className="field field--full">
                          <label
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "8px",
                              fontSize: "var(--text-sm)",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={singleForm.require_approval}
                              onChange={(e) =>
                                setSingleForm({
                                  ...singleForm,
                                  require_approval: e.target.checked,
                                })
                              }
                            />
                            <span>
                              Ajukan ke antrean <strong>Multi-Level Approval (UC-02)</strong>{" "}
                              terlebih dahulu sebelum diterbitkan ke Ledger
                            </span>
                          </label>
                        </div>

                        <div
                          className="field--full"
                          style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
                        >
                          <button type="submit" className="btn btn--primary">
                            <ShieldCheck size={16} />
                            <span>Terbitkan Credential</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost"
                            onClick={() =>
                              setSingleForm({
                                title: "",
                                credential_type: "Academic Degree (W3C VC v2.0)",
                                holder_name: "",
                                holder_identity: "",
                                holder_email: "",
                                level: "Sarjana Terapan · KKNI Level 6",
                                evaluation_result: "",
                                description: "",
                                expired_at: "Seumur Hidup (Soulbound)",
                                require_approval: false,
                              })
                            }
                          >
                            Kosongkan Form (Uji Validasi Kosong)
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* ISSUER SUBTAB 3: BATCH ISSUANCE CSV (UC-01 Alternatif) */}
                  {issuerTab === "batch" && (
                    <div className="panel-card" style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div>
                          <div className="field__label">UC-01 SKENARIO ALTERNATIF · BATCH ISSUANCE</div>
                          <h4 style={{ margin: "4px 0 0", fontSize: "var(--text-lg)" }}>
                            Penerbitan Credential Massal Berbasis CSV &amp; Merkle Root
                          </h4>
                        </div>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setCsvRawText(SAMPLE_CSV_BATCH)}
                          >
                            ✓ Muat CSV Valid (5 Anggota Kelompok 2)
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() => setCsvRawText(SAMPLE_CSV_WITH_ERROR)}
                          >
                            ✕ Muat CSV dengan Baris Error (Uji Pengecualian)
                          </button>
                          <label className="btn btn--ghost btn--sm" style={{ cursor: "pointer" }}>
                            <Upload size={13} />
                            <span>Unggah File .CSV</span>
                            <input
                              type="file"
                              accept=".csv,text/csv"
                              onChange={handleBatchFileUpload}
                              style={{ display: "none" }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="field">
                        <label className="field__label" htmlFor="batch-title-input">
                          Nama Kegiatan / Judul Batch Penerbitan
                        </label>
                        <input
                          id="batch-title-input"
                          className="field__input"
                          value={batchTitle}
                          onChange={(e) => setBatchTitle(e.target.value)}
                        />
                      </div>

                      <div className="field">
                        <label className="field__label" htmlFor="batch-csv-textarea">
                          Isi Dataset CSV (Header: nama_penerima,nim_identitas,email,judul_credential,kategori,level_kkni,predikat)
                        </label>
                        <textarea
                          id="batch-csv-textarea"
                          rows={5}
                          className="field__input"
                          style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
                          value={csvRawText}
                          onChange={(e) => setCsvRawText(e.target.value)}
                        />
                      </div>

                      {/* Validation Preview Table */}
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Baris</th>
                              <th>Nama Penerima</th>
                              <th>NIM / Identitas</th>
                              <th>Email</th>
                              <th>Judul Credential</th>
                              <th>Status Validasi Baris</th>
                            </tr>
                          </thead>
                          <tbody>
                            {parsedBatchRows.map((r) => (
                              <tr key={r.rowNumber}>
                                <td style={{ fontFamily: "var(--font-mono)" }}>#{r.rowNumber}</td>
                                <td style={{ fontWeight: 500 }}>{r.nama_penerima || "—"}</td>
                                <td style={{ fontFamily: "var(--font-mono)" }}>{r.nim_identitas || "—"}</td>
                                <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                  {r.email || "—"}
                                </td>
                                <td>{r.judul_credential || "—"}</td>
                                <td>
                                  {r.valid ? (
                                    <span className="status-pill status-pill--valid">
                                      ✓ Valid &amp; Siap Mint
                                    </span>
                                  ) : (
                                    <span className="status-pill status-pill--revoked">
                                      ✕ Error: {r.errors.join(", ")}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                        }}
                      >
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                          Total Baris: <strong>{parsedBatchRows.length}</strong> · Valid:{" "}
                          <strong style={{ color: "oklch(36% 0.14 145)" }}>
                            {parsedBatchRows.filter((r) => r.valid).length}
                          </strong>{" "}
                          · Error:{" "}
                          <strong style={{ color: "var(--color-danger)" }}>
                            {parsedBatchRows.filter((r) => !r.valid).length}
                          </strong>
                        </div>
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={handleExecuteBatchIssuance}
                        >
                          <FileSpreadsheet size={16} />
                          <span>Proses Batch ({parsedBatchRows.length} Credential)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ISSUER SUBTAB 4: MULTI-LEVEL APPROVAL (UC-02) */}
                  {issuerTab === "approval" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div className="panel-card">
                        <div className="field__label">UC-02 · PEMANTAUAN STATUS APPROVAL (MULTI-LEVEL APPROVAL)</div>
                        <h4 style={{ margin: "4px 0 4px", fontSize: "var(--text-lg)" }}>
                          Antrean Persetujuan Kredensial &amp; Batch Queue
                        </h4>
                        <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-ink-1)" }}>
                          Pihak berwenang (Kaprodi / Dekan / Direktur) memeriksa kesesuaian berkas
                          sebelum menandatangani rilis credential ke blockchain.
                        </p>
                      </div>

                      {db.approval_requests.map((req) => (
                        <div key={req.id} className="panel-card--white panel-card">
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              flexWrap: "wrap",
                              gap: "10px",
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  fontFamily: "var(--font-mono)",
                                  fontSize: "11px",
                                  color: "var(--color-ink-2)",
                                }}
                              >
                                {req.reference_code} · Tahap Approval Level {req.approval_level} dari{" "}
                                {req.max_level}
                              </div>
                              <div style={{ fontWeight: 600, fontSize: "var(--text-md)", marginTop: "2px" }}>
                                {req.title}
                              </div>
                              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-1)", marginTop: "4px" }}>
                                Pengusul: <strong>{req.proposer_name}</strong> · Penerima:{" "}
                                <strong>{req.recipient_summary}</strong> · Approver:{" "}
                                <strong>{req.approver_role}</strong>
                              </div>
                            </div>
                            <span
                              className={`status-pill ${
                                req.status === "Approved"
                                  ? "status-pill--valid"
                                  : req.status === "Rejected"
                                  ? "status-pill--revoked"
                                  : "status-pill--pending"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>

                          <div
                            style={{
                              marginTop: "12px",
                              padding: "10px 12px",
                              background: "var(--color-paper-1)",
                              borderRadius: "var(--radius-sm)",
                              fontSize: "var(--text-xs)",
                            }}
                          >
                            <strong>Catatan Pemeriksaan:</strong> {req.note}
                          </div>

                          {req.status === "Pending Review" && (
                            <div
                              style={{
                                marginTop: "12px",
                                display: "flex",
                                gap: "10px",
                                alignItems: "center",
                                flexWrap: "wrap",
                              }}
                            >
                              <input
                                className="field__input"
                                style={{ flex: "1 1 240px" }}
                                placeholder="Tambahkan catatan persetujuan / alasan penolakan (opsional)…"
                                value={approvalNotes[req.id] || ""}
                                onChange={(e) =>
                                  setApprovalNotes({ ...approvalNotes, [req.id]: e.target.value })
                                }
                              />
                              <button
                                type="button"
                                className="btn btn--success btn--sm"
                                onClick={() => handleApprovalDecision(req.id, "Approved")}
                              >
                                <Check size={14} />
                                <span>Approve (Setujui)</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn--danger btn--sm"
                                onClick={() => handleApprovalDecision(req.id, "Rejected")}
                              >
                                <XCircle size={14} />
                                <span>Reject (Tolak)</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* ════════════════════════════════════════════════════════════════════
                  PORTAL 3: HOLDER PORTAL (UC-05, UC-06, UC-07 — Appendix C 5.3.2)
                 ════════════════════════════════════════════════════════════════════ */}
              {activePortal === "holder" && (
                <>
                  {/* Holder Profile Header matching Appendix C 5.3.2 */}
                  <div
                    className="panel-card"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "16px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      <div
                        style={{
                          width: "52px",
                          height: "52px",
                          borderRadius: "var(--radius-md)",
                          background: "var(--color-ink-0)",
                          color: "var(--color-paper-0)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 600,
                          fontFamily: "var(--font-display)",
                          fontSize: "var(--text-lg)",
                        }}
                      >
                        RH
                      </div>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <strong style={{ fontSize: "var(--text-lg)" }}>
                            {selectedHolderId === 3
                              ? "Rian Hidayat, S.Kom."
                              : selectedHolderId === 4
                              ? "Budi Santoso"
                              : selectedHolderId === 5
                              ? "Budi Pratama (NIM 210940)"
                              : "Mahasiswa Baru (Akun Kosong — Uji Empty State)"}
                          </strong>
                          <span className="status-pill status-pill--valid">
                            ● Terverifikasi (Valid)
                          </span>
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: "11px",
                            color: "var(--color-ink-2)",
                            marginTop: "2px",
                          }}
                        >
                          did:vericred:id-09827361 · Soulbound Wallet: 0x94A2f81C…7B31
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <label className="field__label" htmlFor="holder-switcher">
                        Simulasi Akun Holder:
                      </label>
                      <select
                        id="holder-switcher"
                        className="field__input"
                        style={{ width: "auto" }}
                        value={selectedHolderId}
                        onChange={(e) => setSelectedHolderId(Number(e.target.value))}
                      >
                        <option value={3}>Rian Hidayat, S.Kom. (3 Dokumen)</option>
                        <option value={4}>Budi Santoso (1 Dokumen)</option>
                        <option value={5}>Budi Pratama (1 Dokumen)</option>
                        <option value={99}>Akun Baru (0 Dokumen — Uji Empty State)</option>
                      </select>
                    </div>
                  </div>

                  {/* Holder Subtabs + Share Portfolio CTA */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div className="subtabs" role="tablist">
                      <button
                        type="button"
                        className={`subtab ${holderTab === "credentials" ? "is-active" : ""}`}
                        onClick={() => setHolderTab("credentials")}
                      >
                        <span>Daftar Kredensial ({holderCredentials.length}) · UC-05</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${holderTab === "portfolio" ? "is-active" : ""}`}
                        onClick={() => setHolderTab("portfolio")}
                      >
                        <span>Kelola Digital Portfolio · UC-06</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${holderTab === "public_preview" ? "is-active" : ""}`}
                        onClick={() => setHolderTab("public_preview")}
                      >
                        <span>Pratinjau Portofolio Publik · UC-07</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={handleSharePortfolio}
                    >
                      <Share2 size={14} />
                      <span>Bagikan Portofolio (Salin URL Publik)</span>
                    </button>
                  </div>

                  {/* Empty State Check (Matches Gherkin UC-05 & UC-06!) */}
                  {holderCredentials.length === 0 ? (
                    <div
                      className="panel-card"
                      style={{
                        textAlign: "center",
                        padding: "var(--space-2xl)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      <FolderKanban size={36} color="var(--color-ink-2)" />
                      <div style={{ fontWeight: 600, fontSize: "var(--text-md)" }}>
                        {holderTab === "credentials"
                          ? "Belum ada credential yang tersedia di akun Anda"
                          : "Portofolio Anda masih kosong"}
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "var(--text-sm)",
                          color: "var(--color-ink-2)",
                          maxWidth: "42ch",
                        }}
                      >
                        Credential Soulbound yang diterbitkan oleh institusi (Issuer) kepada akun
                        Anda akan otomatis tercatat dan tampil di halaman ini.
                      </p>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setSelectedHolderId(3)}
                      >
                        Kembali ke Akun Rian Hidayat, S.Kom.
                      </button>
                    </div>
                  ) : holderTab === "credentials" ? (
                    /* HOLDER SUBTAB 1: DAFTAR KREDENSIAL AKTIF (UC-05) */
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <input
                          className="field__input"
                          style={{ flex: "1 1 260px" }}
                          placeholder="Cari sertifikat berdasarkan judul atau nama Issuer…"
                          value={holderSearch}
                          onChange={(e) => setHolderSearch(e.target.value)}
                        />
                        <select
                          className="field__input"
                          style={{ width: "auto" }}
                          value={holderSort}
                          onChange={(e) => setHolderSort(e.target.value as "newest" | "oldest")}
                          aria-label="Urutkan kredensial"
                        >
                          <option value="newest">Urutkan: Terbaru</option>
                          <option value="oldest">Urutkan: Terlama</option>
                        </select>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                          gap: "var(--space-md)",
                        }}
                      >
                        {holderCredentials.map((cred) => (
                          <div
                            key={cred.id}
                            className="panel-card--white panel-card"
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                              gap: "14px",
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "8px",
                                }}
                              >
                                <span className="status-pill status-pill--valid">
                                  ✓ {cred.status} · Soulbound
                                </span>
                                <span
                                  style={{
                                    fontFamily: "var(--font-mono)",
                                    fontSize: "11px",
                                    color: "var(--color-ink-2)",
                                  }}
                                >
                                  ID: #{cred.vc_code}
                                </span>
                              </div>
                              <h4
                                style={{
                                  margin: "10px 0 4px",
                                  fontSize: "var(--text-md)",
                                  fontFamily: "var(--font-display)",
                                }}
                              >
                                {cred.title}
                              </h4>
                              <div style={{ fontSize: "var(--text-xs)", color: "var(--color-ink-1)" }}>
                                Penerbit: <strong>{cred.issuer_name}</strong>
                              </div>
                              <div
                                style={{
                                  fontFamily: "var(--font-mono)",
                                  fontSize: "11px",
                                  color: "var(--color-ink-2)",
                                  marginTop: "6px",
                                }}
                              >
                                Diterbitkan: {cred.issued_at} · {cred.level}
                              </div>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                paddingTop: "10px",
                                borderTop: "var(--rule-hair)",
                                gap: "8px",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                  fontSize: "12px",
                                  color:
                                    cred.visibility === "Publik"
                                      ? "oklch(36% 0.14 145)"
                                      : "var(--color-ink-2)",
                                }}
                              >
                                {cred.visibility === "Publik" ? (
                                  <>
                                    <Globe size={13} />
                                    <span>Publik di Portofolio</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock size={13} />
                                    <span>Privat (Hanya Saya)</span>
                                  </>
                                )}
                              </span>

                              <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                onClick={() => setSelectedCredentialDetail(cred)}
                              >
                                <span>Detail Kredensial</span>
                                <ChevronRight size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : holderTab === "portfolio" ? (
                    /* HOLDER SUBTAB 2: KELOLA DIGITAL PORTFOLIO (UC-06) */
                    <div className="panel-card" style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div>
                        <div className="field__label">UC-06 · PENGATURAN VISIBILITAS &amp; SELECTIVE DISCLOSURE</div>
                        <h4 style={{ margin: "4px 0 4px", fontSize: "var(--text-lg)" }}>
                          Konfigurasi Digital Portfolio Publik (/p/rian-hidayat)
                        </h4>
                        <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-ink-1)" }}>
                          Atur credential mana saja yang ditampilkan secara publik saat tautan
                          portofolio dibagikan kepada HRD/Recruiter, serta lindungi data sensitif
                          dengan Zero-Knowledge Selective Disclosure.
                        </p>
                      </div>

                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Kode VC</th>
                              <th>Nama Sertifikat Pencapaian</th>
                              <th>Penerbit</th>
                              <th>Selective Disclosure (ZKP)</th>
                              <th>Status Visibilitas Portofolio</th>
                              <th>Aksi Toggle (UC-06)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {holderCredentials.map((cred) => (
                              <tr key={cred.id}>
                                <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                                  {cred.vc_code}
                                </td>
                                <td style={{ fontWeight: 600 }}>{cred.title}</td>
                                <td>{cred.issuer_name}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn--ghost btn--sm"
                                    onClick={() => handleToggleZkpRedacted(cred.id)}
                                  >
                                    {cred.zkp_redacted
                                      ? "🔒 NIK Disembunyikan (ZKP)"
                                      : "👁 Tampilkan Identitas Penuh"}
                                  </button>
                                </td>
                                <td>
                                  <span
                                    className={`status-pill ${
                                      cred.visibility === "Publik"
                                        ? "status-pill--valid"
                                        : "status-pill--draft"
                                    }`}
                                  >
                                    {cred.visibility === "Publik"
                                      ? "🌐 Publik di Portofolio"
                                      : "🔒 Privat (Hanya Saya)"}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn--primary btn--sm"
                                    onClick={() => handleToggleCredentialVisibility(cred.id)}
                                  >
                                    Ubah ke {cred.visibility === "Publik" ? "Privat" : "Publik"}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    /* HOLDER SUBTAB 3: PRATINJAU HALAMAN PORTOFOLIO PUBLIK (UC-07) */
                    <div className="panel-card--white panel-card" style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "12px",
                          paddingBottom: "12px",
                          borderBottom: "var(--rule-hair)",
                        }}
                      >
                        <div>
                          <div className="field__label">
                            TAUTAN PUBLIK PORTOFOLIO · https://vericred.unair.ac.id/p/rian-hidayat
                          </div>
                          <h4 style={{ margin: "4px 0 0", fontSize: "var(--text-lg)" }}>
                            Portofolio Pencapaian Terverifikasi — Rian Hidayat, S.Kom.
                          </h4>
                        </div>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={handleSharePortfolio}
                        >
                          <Copy size={13} />
                          <span>Salin Tautan Publik</span>
                        </button>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                          gap: "var(--space-md)",
                        }}
                      >
                        {holderCredentials
                          .filter((c) => c.visibility === "Publik")
                          .map((cred) => (
                            <div key={cred.id} className="panel-card" style={{ display: "flex", gap: "14px", alignItems: "flex-start" }}>
                              <QrCodeSvg value={cred.vc_code} size={76} />
                              <div>
                                <span className="status-pill status-pill--valid">
                                  ✓ Terverifikasi On-Chain
                                </span>
                                <div style={{ fontWeight: 600, marginTop: "6px" }}>{cred.title}</div>
                                <div style={{ fontSize: "12px", color: "var(--color-ink-1)" }}>
                                  {cred.issuer_name} · {cred.issued_at}
                                </div>
                                <div
                                  style={{
                                    fontFamily: "var(--font-mono)",
                                    fontSize: "11px",
                                    color: "var(--color-accent)",
                                    marginTop: "4px",
                                  }}
                                >
                                  {cred.evaluation_result}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ════════════════════════════════════════════════════════════════════
                  PORTAL 4: ADMIN PORTAL & AUDIT LOGS (UC-09, UC-10)
                 ════════════════════════════════════════════════════════════════════ */}
              {activePortal === "admin" && (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "var(--text-xs)",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          color: "var(--color-accent)",
                        }}
                      >
                        ● ROLE: SYSTEM ADMINISTRATOR · KELOMPOK 2 UNIVERSITAS AIRLANGGA
                      </div>
                      <h3
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: "var(--text-xl)",
                          fontWeight: 600,
                          margin: "4px 0 4px",
                        }}
                      >
                        Admin Console — Manajemen Pengguna &amp; Log Aktivitas Sistem
                      </h3>
                    </div>

                    <div className="subtabs" role="tablist">
                      <button
                        type="button"
                        className={`subtab ${adminTab === "users" ? "is-active" : ""}`}
                        onClick={() => setAdminTab("users")}
                      >
                        <UserCheck size={13} />
                        <span>Kelola Data Pengguna (UC-09)</span>
                      </button>
                      <button
                        type="button"
                        className={`subtab ${adminTab === "logs" ? "is-active" : ""}`}
                        onClick={() => setAdminTab("logs")}
                      >
                        <History size={13} />
                        <span>Pantau Aktivitas / Audit Log (UC-10)</span>
                      </button>
                    </div>
                  </div>

                  {adminTab === "users" ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div className="panel-card" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <input
                          className="field__input"
                          style={{ flex: "1 1 280px" }}
                          placeholder="Cari akun pengguna berdasarkan nama atau email…"
                          value={adminUserSearch}
                          onChange={(e) => setAdminUserSearch(e.target.value)}
                        />
                      </div>

                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>ID</th>
                              <th>Nama Pengguna / Institusi</th>
                              <th>Email &amp; Google SSO ID</th>
                              <th>Role</th>
                              <th>Status Akun</th>
                              <th>Aksi Admin (UC-09)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {db.users
                              .filter((u) => {
                                if (!adminUserSearch.trim()) return true;
                                const q = adminUserSearch.toLowerCase();
                                return (
                                  u.name.toLowerCase().includes(q) ||
                                  u.email.toLowerCase().includes(q)
                                );
                              })
                              .map((u) => (
                                <tr key={u.id}>
                                  <td style={{ fontFamily: "var(--font-mono)" }}>#{u.id}</td>
                                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                                  <td>
                                    <div>{u.email}</div>
                                    <div
                                      style={{
                                        fontFamily: "var(--font-mono)",
                                        fontSize: "10px",
                                        color: "var(--color-ink-2)",
                                      }}
                                    >
                                      {u.google_id}
                                    </div>
                                  </td>
                                  <td>
                                    <span className="status-pill status-pill--draft">{u.role}</span>
                                  </td>
                                  <td>
                                    <span
                                      className={`status-pill ${
                                        u.status === "Active"
                                          ? "status-pill--valid"
                                          : u.status === "Pending"
                                          ? "status-pill--pending"
                                          : "status-pill--revoked"
                                      }`}
                                    >
                                      {u.status}
                                    </span>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className={`btn btn--sm ${
                                        u.status === "Active" ? "btn--danger" : "btn--success"
                                      }`}
                                      onClick={() => handleToggleUserStatus(u.id)}
                                    >
                                      {u.status === "Active"
                                        ? "Nonaktifkan Akun"
                                        : "Aktifkan / Validasi Issuer"}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    /* ADMIN SUBTAB 2: AUDIT LOG SISTEM (UC-10) */
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
                      <div
                        className="panel-card"
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div>
                          <div className="field__label">UC-10 · MEMANTAU AKTIVITAS SISTEM (AUDIT LOG)</div>
                          <div style={{ fontWeight: 600, marginTop: "2px" }}>
                            {adminLogFilter === "Revocation"
                              ? "Daftar riwayat pencabutan credential"
                              : "Tabel Riwayat Aktivitas Operasional & Keamanan VERICRED"}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <select
                            className="field__input"
                            style={{ width: "auto" }}
                            value={adminLogFilter}
                            onChange={(e) => setAdminLogFilter(e.target.value)}
                            aria-label="Filter jenis aktivitas"
                          >
                            <option value="ALL">Semua Jenis Aktivitas</option>
                            <option value="Issuance">Issuance (Penerbitan)</option>
                            <option value="Batch Issuance">Batch Issuance</option>
                            <option value="Approval">Multi-Level Approval</option>
                            <option value="Revocation">Revocation (Pencabutan)</option>
                            <option value="Verification">Public Verification</option>
                            <option value="User Management">User Management</option>
                            <option value="Portfolio">Portfolio Sharing</option>
                          </select>

                          <input
                            type="date"
                            className="field__input"
                            style={{ width: "auto" }}
                            value={adminLogDateFilter}
                            onChange={(e) => setAdminLogDateFilter(e.target.value)}
                            aria-label="Filter tanggal log"
                          />
                        </div>
                      </div>

                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Waktu (Timestamp)</th>
                              <th>Aktor &amp; Role</th>
                              <th>Jenis Kegiatan</th>
                              <th>Entitas &amp; ID</th>
                              <th>Ringkasan Aktivitas</th>
                              <th>Detail Teknis</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredAuditLogs.map((log) => (
                              <tr key={log.id}>
                                <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                  {log.created_at}
                                </td>
                                <td>
                                  <div style={{ fontWeight: 500 }}>{log.actor_name}</div>
                                  <div
                                    style={{
                                      fontFamily: "var(--font-mono)",
                                      fontSize: "10px",
                                      color: "var(--color-ink-2)",
                                    }}
                                  >
                                    Role: {log.actor_role} · IP: {log.ip_address}
                                  </div>
                                </td>
                                <td>
                                  <span
                                    className={`status-pill ${
                                      log.action === "Revocation"
                                        ? "status-pill--revoked"
                                        : log.action === "Approval"
                                        ? "status-pill--pending"
                                        : "status-pill--valid"
                                    }`}
                                  >
                                    {log.action}
                                  </span>
                                </td>
                                <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                  {log.entity_type} · <strong>{log.entity_id}</strong>
                                </td>
                                <td>{log.details}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="btn btn--ghost btn--sm"
                                    onClick={() => setSelectedAuditLog(log)}
                                  >
                                    <Terminal size={13} />
                                    <span>Inspeksi</span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ════════════════════════════════════════════════════════════════════
                  PORTAL 5: 12-TABLE DATABASE & W3C SCHEMA INSPECTOR (SRS BAB 4.1)
                 ════════════════════════════════════════════════════════════════════ */}
              {activePortal === "schemas" && (
                <>
                  <div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "var(--text-xs)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "var(--color-accent)",
                      }}
                    >
                      ● SOFTWARE MODELING ARTIFACTS · BAB 4.1 STRUKTUR 12 TABEL DATABASE &amp; W3C VC
                    </div>
                    <h3
                      style={{
                        fontFamily: "var(--font-display)",
                        fontSize: "var(--text-xl)",
                        fontWeight: 600,
                        margin: "4px 0 4px",
                      }}
                    >
                      Database Relational Explorer (12 Tabel Utama VERICRED)
                    </h3>
                    <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--color-ink-1)" }}>
                      Seluruh aksi yang Anda lakukan pada Verifier, Issuer, Holder, dan Admin Portal
                      secara langsung memperbarui ke-12 tabel relasional di bawah ini sesuai
                      spesifikasi SRS halaman 47–50.
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {(Object.keys(db) as Array<keyof VericredDatabase>).map((tableName) => (
                      <button
                        key={tableName}
                        type="button"
                        className={`btn btn--sm ${
                          selectedSchemaTable === tableName ? "btn--primary" : "btn--ghost"
                        }`}
                        style={{ fontFamily: "var(--font-mono)" }}
                        onClick={() => setSelectedSchemaTable(tableName)}
                      >
                        <span>{tableName}</span>
                        <span
                          style={{
                            opacity: 0.75,
                            fontSize: "10px",
                          }}
                        >
                          ({db[tableName].length})
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="panel-card">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "10px",
                      }}
                    >
                      <span className="field__label">
                        TABEL AKTIF: {selectedSchemaTable.toUpperCase()} ({db[selectedSchemaTable].length}{" "}
                        RECORDS)
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}>
                        Engine: Relational Store · W3C VC v2.0 Compliant
                      </span>
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        padding: "var(--space-md)",
                        background: "var(--color-ink-0)",
                        color: "var(--color-paper-0)",
                        borderRadius: "var(--radius-md)",
                        fontFamily: "var(--font-mono)",
                        fontSize: "12px",
                        overflowX: "auto",
                        maxHeight: "420px",
                      }}
                    >
                      {JSON.stringify(db[selectedSchemaTable], null, 2)}
                    </pre>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ───────── STATS TRIPLET (Tally DNA — Grounded in Real SRS Numbers) ───────── */}
      <section className="stats">
        <div className="container">
          <div className="section-head">
            <h2 className="section-head__title">
              Arsitektur yang dirancang untuk <span className="accent-mark">keabsahan</span> publik.
            </h2>
            <p className="section-head__desc">
              Disusun berdasarkan spesifikasi IEEE Std 830-1998 Kelompok 2 Universitas Airlangga —
              mengintegrasikan basis data relasional, penyimpanan terdesentralisasi IPFS, dan
              pencatatan blockchain EVM L2.
            </p>
          </div>

          <div className="stats__grid">
            <div className="stats__card">
              <div className="stats__num">
                12<small>tabel</small>
              </div>
              <div className="stats__label">entitas basis data relasional</div>
              <div className="stats__note">
                Mencakup users, issuer_profiles, holder_profiles, credentials, approval_requests,
                verifications, revocations, hingga audit_logs.
              </div>
            </div>

            <div className="stats__card">
              <div className="stats__num">
                10<small>UC</small>
              </div>
              <div className="stats__label">use case terintegrasi penuh</div>
              <div className="stats__note">
                Seluruh skenario utama, alternatif (Batch CSV), dan pengecualian (Revoked &amp;
                validasi gagal) terhubung secara real-time.
              </div>
            </div>

            <div className="stats__card">
              <div className="stats__num">
                0<small>gas</small>
              </div>
              <div className="stats__label">biaya transaksi bagi holder &amp; verifier</div>
              <div className="stats__note">
                Menggunakan Relayer Service (Gas Abstraction) ke Blockchain EVM L2 Testnet dan akses
                verifikasi publik tanpa akun.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── ASYMMETRIC FEATURE CARDS WITH TIER-A CSS ART (Tally DNA) ───────── */}
      <section className="features">
        <div className="container">
          <div className="section-head">
            <h2 className="section-head__title">
              Terbitkan, setujui, bagikan — lalu <span className="accent-mark">verifikasi</span>{" "}
              dalam hitungan detik.
            </h2>
            <p className="section-head__desc">
              Tiga pilar kriptografis dalam satu platform web. Setiap credential bersifat Soulbound,
              melewati persetujuan bertingkat, dan dapat diaudit kapan saja.
            </p>
          </div>

          <div className="features__grid">
            <article className="feature">
              <div className="feature__art art-meter" aria-hidden="true" />
              <h3 className="feature__title">Verifikasi Publik via QR &amp; Hash ID</h3>
              <p className="feature__desc">
                HRD, perusahaan, dan institusi dapat memverifikasi keaslian dokumen secara instan
                tanpa harus registrasi akun atau login — cukup pindai QR Code atau tempelkan Hash ID.
              </p>
              <button
                type="button"
                className="feature__link"
                onClick={() => jumpToWorkbench("verifier")}
              >
                <span>Coba Public Verifier</span>
                <span aria-hidden="true">→</span>
              </button>
            </article>

            <article className="feature">
              <div className="feature__art art-tiers" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <h3 className="feature__title">Batch Issuance &amp; Multi-Level Approval</h3>
              <p className="feature__desc">
                Terbitkan ratusan sertifikat kelulusan sekaligus melalui unggahan CSV, lengkap
                dengan validasi baris otomatis dan alur persetujuan Kaprodi hingga Dekan.
              </p>
              <button
                type="button"
                className="feature__link"
                onClick={() => jumpToWorkbench("issuer", "batch")}
              >
                <span>Buka Batch Issuance</span>
                <span aria-hidden="true">→</span>
              </button>
            </article>

            <article className="feature">
              <div className="feature__art art-invoice" aria-hidden="true">
                <div className="sheet">
                  <b>VC-2023-0881</b>Ijazah S.Kom · UNAIR
                  <span>VALID · CUM LAUDE</span>
                </div>
                <div className="sheet">
                  <b>VC-2023-9942</b>Cloud Engineer · BNSP
                  <span>VALID · KKNI L6</span>
                </div>
                <div className="sheet">
                  <b>VC-2024-9981</b>Software Eng · BSND
                  <span>ZKP VERIFIED ✓</span>
                </div>
              </div>
              <h3 className="feature__title">Soulbound Digital Portfolio</h3>
              <p className="feature__desc">
                Holder memiliki kendali penuh atas visibilitas setiap sertifikat (Publik/Privat) dan
                perlindungan privasi Selective Disclosure sebelum membagikan tautan portofolio.
              </p>
              <button
                type="button"
                className="feature__link"
                onClick={() => jumpToWorkbench("holder", "portfolio")}
              >
                <span>Kelola Digital Portfolio</span>
                <span aria-hidden="true">→</span>
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* ───────── PORTAL ARCHITECTURE ROLES (Tally .pricing DNA) ───────── */}
      <section className="pricing" id="portals">
        <div className="container">
          <div className="section-head">
            <h2 className="section-head__title">
              Tiga portal utama yang saling <span className="accent-mark">terhubung</span>.
            </h2>
            <p className="section-head__desc">
              Dirancang sesuai pemodelan Use Case Diagram dan System Architecture Diagram pada Bab 2
              SRS VERICRED.
            </p>
          </div>

          <div className="pricing__grid">
            <article className="tier">
              <div className="tier__name">Peran 01 · Pemeriksa Publik</div>
              <div className="tier__price">Verifier Portal</div>
              <p className="tier__desc">
                Akses publik tanpa login bagi HRD, perekrut, klien, dan masyarakat umum untuk
                memeriksa keabsahan credential.
              </p>
              <ul className="tier__features">
                <li>Pemindaian QR Code dokumen &amp; input Hash ID (UC-08)</li>
                <li>Pemeriksaan signature kriptografi Ed25519 Issuer</li>
                <li>Deteksi instan status Revoked beserta Nomor SK</li>
                <li>Unduh &amp; cetak laporan bukti verifikasi resmi (PDF)</li>
              </ul>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ marginTop: "auto" }}
                onClick={() => jumpToWorkbench("verifier")}
              >
                Buka Verifier Portal
              </button>
            </article>

            <article className="tier tier--featured">
              <span className="tier__badge">Inti Penerbitan &amp; Ledger</span>
              <div className="tier__name">Peran 02 · Institusi Penerbit</div>
              <div className="tier__price">Issuer &amp; Approver Portal</div>
              <p className="tier__desc">
                Digunakan oleh universitas, lembaga sertifikasi, dan penyelenggara acara untuk
                menerbitkan dan mengelola siklus hidup credential.
              </p>
              <ul className="tier__features">
                <li>Penerbitan credential satuan &amp; Batch Issuance CSV (UC-01)</li>
                <li>Antrean pemeriksaan Multi-Level Approval (UC-02)</li>
                <li>Manajemen arsip, pencarian Hash ID &amp; log aktivitas (UC-03)</li>
                <li>Pencabutan credential (Revocation) on-chain + SK (UC-04)</li>
                <li>Relayer Service ke IPFS &amp; Blockchain EVM L2 Testnet</li>
              </ul>
              <button
                type="button"
                className="btn btn--primary"
                style={{ marginTop: "auto" }}
                onClick={() => jumpToWorkbench("issuer", "manage")}
              >
                Masuk ke Issuer Portal →
              </button>
            </article>

            <article className="tier">
              <div className="tier__name">Peran 03 · Pemilik Pencapaian</div>
              <div className="tier__price">Holder Portal</div>
              <p className="tier__desc">
                Ruang penyimpanan Soulbound Credential bagi mahasiswa, lulusan, dan profesional
                untuk menyusun Digital Portfolio.
              </p>
              <ul className="tier__features">
                <li>Koleksi Soulbound Credential yang tidak dapat dipindahtangankan (UC-05)</li>
                <li>Pengaturan visibilitas Publik / Privat per sertifikat (UC-06)</li>
                <li>Kebijakan privasi Zero-Knowledge Selective Disclosure</li>
                <li>Pembagian tautan publik Digital Portfolio unik (UC-07)</li>
              </ul>
              <button
                type="button"
                className="btn btn--ghost"
                style={{ marginTop: "auto" }}
                onClick={() => jumpToWorkbench("holder", "credentials")}
              >
                Buka Holder Portal
              </button>
            </article>
          </div>
        </div>
      </section>

      {/* ───────── PULL-QUOTE TESTIMONIAL (Tally DNA) ───────── */}
      <section className="testimonial">
        <div className="container">
          <p className="testimonial__quote">
            Credential tetap terhubung secara permanen dengan pemiliknya sebagai bukti pencapaian —
            bukan untuk diperdagangkan.
          </p>
          <div className="testimonial__byline">
            <strong>Prinsip Soulbound Credential · VERICRED SRS v1.3</strong>
            <span>Kelompok 2 · Universitas Airlangga · Proof of Achievement</span>
          </div>
        </div>
      </section>

      {/* ───────── DARK GRID CTA PANEL (Tally DNA) ───────── */}
      <section className="cta">
        <div className="container">
          <div className="cta__panel">
            <h2 className="cta__title">
              Uji seluruh alur <span className="accent-companion">VERICRED</span> sekarang.
            </h2>
            <p className="cta__sub">
              Terbitkan credential baru di Issuer Portal, setujui di antrean Multi-Level Approval,
              atur visibilitasnya di Holder Portal, dan buktikan keasliannya di Verifier Portal.
            </p>
            <div
              style={{
                display: "flex",
                gap: "var(--space-sm)",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => jumpToWorkbench("issuer", "single")}
              >
                <span>Mulai Terbitkan Credential</span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => jumpToWorkbench("schemas")}
              >
                <span>Inspeksi 12 Tabel Database</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── FOOTER · Ft5 STATEMENT (Tally DNA) ───────── */}
      <footer className="footer">
        <div className="container">
          <p className="footer__statement">
            VERICRED adalah infrastruktur <span className="accent-mark">Proof of Achievement</span>{" "}
            untuk pembuktian pencapaian digital yang transparan.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "var(--space-lg)",
              borderTop: "var(--rule-hair)",
              paddingTop: "var(--space-lg)",
              fontSize: "var(--text-sm)",
            }}
          >
            <div>
              <div className="field__label" style={{ marginBottom: "8px" }}>
                Tim Penyusun (Kelompok 2)
              </div>
              <div style={{ color: "var(--color-ink-1)", lineHeight: 1.7 }}>
                <div>434251001 · Altaf Muhammad Hermansyah</div>
                <div>434251014 · Ahmad Maulana Nugroho</div>
                <div>434251023 · Azuan Syahril</div>
                <div>434251024 · Hanif Ahmad Sangaji</div>
                <div>434251026 · Ahmad Shafy Al Rahman</div>
              </div>
            </div>

            <div>
              <div className="field__label" style={{ marginBottom: "8px" }}>
                Pintasan Portal SRS
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <button
                  type="button"
                  className="feature__link"
                  onClick={() => jumpToWorkbench("verifier")}
                >
                  Public Verification Portal (UC-08)
                </button>
                <button
                  type="button"
                  className="feature__link"
                  onClick={() => jumpToWorkbench("issuer", "single")}
                >
                  Credential Issuance &amp; Batch (UC-01)
                </button>
                <button
                  type="button"
                  className="feature__link"
                  onClick={() => jumpToWorkbench("issuer", "approval")}
                >
                  Multi-Level Approval (UC-02)
                </button>
                <button
                  type="button"
                  className="feature__link"
                  onClick={() => jumpToWorkbench("holder", "portfolio")}
                >
                  Digital Portfolio Sharing (UC-06/07)
                </button>
              </div>
            </div>

            <div>
              <div className="field__label" style={{ marginBottom: "8px" }}>
                Spesifikasi Teknis
              </div>
              <div style={{ color: "var(--color-ink-1)", lineHeight: 1.7 }}>
                <div>Standar: IEEE Std 830-1998 &amp; W3C VC v2.0</div>
                <div>Signature: Ed25519Signature2020 / SHA-256</div>
                <div>Storage: PostgreSQL / MySQL 8.x + IPFS</div>
                <div>Ledger: Blockchain EVM L2 Testnet</div>
              </div>
            </div>
          </div>

          <div className="footer__legal">
            <span className="wordmark">VERICRED</span>
            <span>
              © 2026 Kelompok 2 · Universitas Airlangga · Software Requirements Specification v1.3
            </span>
          </div>
        </div>
      </footer>

      {/* ───────── MODAL 1: CREDENTIAL DETAIL & QR INSPECTOR ───────── */}
      {selectedCredentialDetail && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedCredentialDetail(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detail Lengkap Credential"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "12px",
                paddingBottom: "12px",
                borderBottom: "var(--rule-hair)",
              }}
            >
              <div>
                <div className="field__label">INFORMASI LENGKAP CREDENTIAL · {selectedCredentialDetail.vc_code}</div>
                <h3 style={{ margin: "4px 0 0", fontSize: "var(--text-lg)" }}>
                  {selectedCredentialDetail.title}
                </h3>
              </div>
              <span
                className={`status-pill ${
                  selectedCredentialDetail.status === "Valid"
                    ? "status-pill--valid"
                    : selectedCredentialDetail.status === "Revoked"
                    ? "status-pill--revoked"
                    : "status-pill--pending"
                }`}
              >
                {selectedCredentialDetail.status}
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr auto",
                gap: "var(--space-md)",
                marginTop: "var(--space-md)",
                alignItems: "center",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "var(--text-sm)" }}>
                <div>
                  <strong>Pemilik (Holder):</strong> {selectedCredentialDetail.holder_name} (
                  {selectedCredentialDetail.holder_email})
                </div>
                <div>
                  <strong>Penerbit (Issuer):</strong> {selectedCredentialDetail.issuer_name} (
                  <code>{selectedCredentialDetail.issuer_did}</code>)
                </div>
                <div>
                  <strong>Level &amp; Evaluasi:</strong> {selectedCredentialDetail.level} —{" "}
                  {selectedCredentialDetail.evaluation_result}
                </div>
                <div>
                  <strong>Masa Berlaku:</strong> {selectedCredentialDetail.issued_at} s/d{" "}
                  {selectedCredentialDetail.expired_at}
                </div>
              </div>
              <QrCodeSvg value={selectedCredentialDetail.vc_code} size={112} />
            </div>

            <div
              style={{
                marginTop: "var(--space-md)",
                padding: "12px",
                background: "var(--color-paper-1)",
                borderRadius: "var(--radius-sm)",
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                wordBreak: "break-all",
              }}
            >
              <div>
                <strong>Hash ID (SHA-256):</strong> {selectedCredentialDetail.credential_hash}
              </div>
              <div>
                <strong>IPFS Metadata URI:</strong> {selectedCredentialDetail.ipfs_uri}
              </div>
              <div>
                <strong>L2 EVM Tx Hash:</strong> {selectedCredentialDetail.blockchain_tx_hash}
              </div>
            </div>

            <div
              style={{
                marginTop: "var(--space-lg)",
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  handleRunVerification(selectedCredentialDetail.vc_code, "Hash ID");
                  setSelectedCredentialDetail(null);
                  setActivePortal("verifier");
                }}
              >
                <ShieldCheck size={14} />
                <span>Buka di Public Verifier</span>
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setSelectedCredentialDetail(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────── MODAL 2: CONFIRM REVOCATION MODAL (UC-04) ───────── */}
      {revokeModalTarget && (
        <div
          className="modal-backdrop"
          onClick={handleCancelRevoke}
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Pencabutan Credential"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "var(--color-danger)" }}>
              <AlertTriangle size={24} />
              <h3 style={{ margin: 0, fontSize: "var(--text-lg)" }}>
                Konfirmasi Pencabutan Credential (UC-04 · Revocation)
              </h3>
            </div>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--color-ink-1)", marginTop: "8px" }}>
              Anda akan mencabut validitas credential{" "}
              <strong>{revokeModalTarget.title}</strong> ({revokeModalTarget.vc_code}) milik{" "}
              <strong>{revokeModalTarget.holder_name}</strong>. Status pada jaringan blockchain dan
              Public Verification Portal akan berubah menjadi <code>REVOKED (DICABUT)</code>.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px" }}>
              <div className="field">
                <label className="field__label" htmlFor="revoke-sk-input">
                  Nomor SK Pembatalan / Keputusan Resmi *
                </label>
                <input
                  id="revoke-sk-input"
                  className="field__input"
                  value={revokeSkNumber}
                  onChange={(e) => setRevokeSkNumber(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="revoke-reason-input">
                  Alasan Pencabutan *
                </label>
                <textarea
                  id="revoke-reason-input"
                  rows={3}
                  className="field__input"
                  value={revokeReason}
                  onChange={(e) => setRevokeReason(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                marginTop: "var(--space-lg)",
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button type="button" className="btn btn--ghost" onClick={handleCancelRevoke}>
                Batal
              </button>
              <button type="button" className="btn btn--danger" onClick={handleConfirmRevoke}>
                <Ban size={15} />
                <span>Konfirmasi Pencabutan (Revoke)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────── MODAL 3: REVOCATION LOG PROOF MODAL (Appendix C 5.3.5) ───────── */}
      {showRevocationLogModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowRevocationLogModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Bukti Pencabutan On-Chain"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="field__label">ON-CHAIN REVOCATION REGISTRY LOG</div>
            <h3 style={{ margin: "4px 0 12px" }}>Bukti Pencabutan Kredensial Terdesentralisasi</h3>
            <pre
              style={{
                background: "var(--color-ink-0)",
                color: "var(--color-paper-0)",
                padding: "var(--space-md)",
                borderRadius: "var(--radius-md)",
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                overflowX: "auto",
              }}
            >
              {JSON.stringify(
                verificationLookup?.revocation || db.revocations[0],
                null,
                2
              )}
            </pre>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "14px" }}>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setShowRevocationLogModal(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────── MODAL 4: AUDIT LOG TECHNICAL DETAIL (UC-10) ───────── */}
      {selectedAuditLog && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedAuditLog(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detail Teknis Audit Log"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="field__label">UC-10 · DETAIL TEKNIS LOG AKTIVITAS SISTEM</div>
            <h3 style={{ margin: "4px 0 12px" }}>
              Audit Record #{selectedAuditLog.id} — {selectedAuditLog.action}
            </h3>
            <pre
              style={{
                background: "var(--color-ink-0)",
                color: "var(--color-paper-0)",
                padding: "var(--space-md)",
                borderRadius: "var(--radius-md)",
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                overflowX: "auto",
              }}
            >
              {JSON.stringify(selectedAuditLog, null, 2)}
            </pre>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "14px" }}>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setSelectedAuditLog(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───────── MODAL 5: WORKING ⌘K COMMAND PALETTE ───────── */}
      {cmdkOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setCmdkOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette VERICRED"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
              <Search size={18} color="var(--color-accent)" />
              <input
                autoFocus
                className="field__input"
                placeholder="Ketik Use Case (UC-01..UC-10), nama Holder, atau Hash ID…"
                value={cmdkQuery}
                onChange={(e) => setCmdkQuery(e.target.value)}
              />
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setCmdkOpen(false)}
              >
                ESC
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {[
                {
                  label: "UC-01 · Menerbitkan Credential Satuan (Issuer Portal)",
                  action: () => jumpToWorkbench("issuer", "single"),
                },
                {
                  label: "UC-01 Alternatif · Batch Issuance CSV Massal",
                  action: () => jumpToWorkbench("issuer", "batch"),
                },
                {
                  label: "UC-02 · Memberikan Persetujuan Credential (Multi-Level Approval)",
                  action: () => jumpToWorkbench("issuer", "approval"),
                },
                {
                  label: "UC-03 & UC-04 · Mengelola & Mencabut Credential (Revocation)",
                  action: () => jumpToWorkbench("issuer", "manage"),
                },
                {
                  label: "UC-05 · Melihat Credential Tersimpan (Holder Portal)",
                  action: () => jumpToWorkbench("holder", "credentials"),
                },
                {
                  label: "UC-06 & UC-07 · Mengelola & Membagikan Digital Portfolio",
                  action: () => jumpToWorkbench("holder", "portfolio"),
                },
                {
                  label: "UC-08 · Memverifikasi Credential Tanpa Login (Public Verifier)",
                  action: () => jumpToWorkbench("verifier"),
                },
                {
                  label: "UC-09 · Mengelola Data Pengguna (Admin Portal)",
                  action: () => jumpToWorkbench("admin", "users"),
                },
                {
                  label: "UC-10 · Memantau Aktivitas Sistem / Audit Log (Admin Portal)",
                  action: () => jumpToWorkbench("admin", "logs"),
                },
                {
                  label: "Bab 4.1 · Inspeksi 12 Tabel Relasional Database VERICRED",
                  action: () => jumpToWorkbench("schemas"),
                },
              ]
                .filter((item) =>
                  !cmdkQuery.trim()
                    ? true
                    : item.label.toLowerCase().includes(cmdkQuery.toLowerCase())
                )
                .map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="bench__navitem"
                    onClick={() => {
                      item.action();
                      setCmdkOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                    <ExternalLink size={13} />
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default VericredApp;

