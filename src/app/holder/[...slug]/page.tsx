import { VericredApp, HolderSubTab } from "@/components/VericredApp";

export default async function HolderRoutePage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const resolved = await params;
  const firstSegment = resolved?.slug?.[0] || "credential";

  const initialTab: HolderSubTab =
    firstSegment === "portfolio" ? "portfolio" : "credentials";

  return <VericredApp initialPortal="holder" initialHolderTab={initialTab} />;
}
