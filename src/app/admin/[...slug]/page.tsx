import { VericredApp, AdminSubTab } from "@/components/VericredApp";

export default async function AdminRoutePage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const resolved = await params;
  const firstSegment = resolved?.slug?.[0] || "pengguna";

  const initialTab: AdminSubTab =
    firstSegment === "log-aktivitas" ? "logs" : "users";

  return <VericredApp initialPortal="admin" initialAdminTab={initialTab} />;
}
