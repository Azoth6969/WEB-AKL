import { createFileRoute } from "@tanstack/react-router";
import { JournalManager } from "@/components/journal-manager";

export const Route = createFileRoute("/_authenticated/jurnal-penyesuaian")({
  head: () => ({
    meta: [
      { title: "Jurnal Penyesuaian — AKL Accounting System" },
      { name: "description", content: "Pencatatan ayat jurnal penyesuaian di akhir periode akuntansi." },
      { property: "og:title", content: "Jurnal Penyesuaian — AKL Accounting System" },
      { property: "og:description", content: "Pencatatan ayat jurnal penyesuaian di akhir periode akuntansi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <JournalManager
      entryType="penyesuaian"
      title="Jurnal Penyesuaian"
      subtitle="Catat ayat jurnal penyesuaian akhir periode untuk perlengkapan, penyusutan, beban, dan pendapatan."
    />
  ),
});