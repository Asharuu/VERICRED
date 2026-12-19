import { VericredApp } from "@/components/VericredApp";

export default async function PublicPortfolioSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await params;
  return (
    <VericredApp
      initialPortal="holder"
      initialHolderTab="public_preview"
    />
  );
}
