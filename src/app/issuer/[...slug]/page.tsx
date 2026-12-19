import { VericredApp, IssuerSubTab } from "@/components/VericredApp";

export default async function IssuerRoutePage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const resolved = await params;
  const firstSegment = resolved?.slug?.[0] || "terbitkan-credential";

  let initialTab: IssuerSubTab = "single";

  if (firstSegment === "batch-issuance") {
    initialTab = "batch";
  } else if (firstSegment === "approval") {
    initialTab = "approval";
  } else if (firstSegment === "kelola-credential") {
    initialTab = "manage";
  }

  return <VericredApp initialPortal="issuer" initialIssuerTab={initialTab} />;
}
