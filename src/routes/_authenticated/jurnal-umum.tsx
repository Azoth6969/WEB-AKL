import { createFileRoute } from "@tanstack/react-router";
import { JournalManager } from "@/components/journal-manager";

export const Route = createFileRoute("/_authenticated/jurnal-umum")({
  head: () => ({
    meta: [
      { title: "Jurnal Umum — AKL Accounting System" },
      { name: "description", content: "Pencatatan transaksi jurnal umum dengan validasi keseimbangan debit dan kredit." },
      { property: "og:title", content: "Jurnal Umum — AKL Accounting System" },
      { property: "og:description", content: "Pencatatan transaksi jurnal umum dengan validasi keseimbangan debit dan kredit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <JournalManager
      entryType="umum"
      title="Jurnal Umum"
      subtitle="Catat seluruh transaksi keuangan harian secara kronologis dengan keseimbangan debit dan kredit."
    />
  ),
});