import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { accountsQueryOptions, currentProfileQueryOptions, journalsQueryOptions } from "@/lib/queries";
import { computeAccountingReports, formatPeriodLabel, formatRupiah } from "@/lib/accounting";

export const Route = createFileRoute("/_authenticated/perubahan-modal")({
  head: () => ({
    meta: [
      { title: "Jurnal Perubahan Modal — AKL Accounting System" },
      { name: "description", content: "Laporan perubahan modal berdasarkan modal awal, laba/rugi bersih, dan prive." },
      { property: "og:title", content: "Jurnal Perubahan Modal — AKL Accounting System" },
      { property: "og:description", content: "Laporan perubahan modal berdasarkan modal awal, laba/rugi bersih, dan prive." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PerubahanModalPage,
});

function PerubahanModalPage() {
  const { data: profile } = useQuery(currentProfileQueryOptions());
  const [period, setPeriod] = useState(
    () => profile?.active_period ?? new Date().toISOString().slice(0, 7),
  );
  const { data: accounts = [] } = useQuery(accountsQueryOptions());
  const { data: entries = [] } = useQuery(journalsQueryOptions(period));

  const report = useMemo(() => computeAccountingReports(accounts, entries), [accounts, entries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Jurnal &amp; Laporan Perubahan Modal</h1>
          <p className="text-sm text-muted-foreground">
            Perhitungan otomatis modal akhir dari Modal Awal, Laba/Rugi Bersih, dan Prive.
          </p>
        </div>
        <Input
          type="month"
          value={period}
          onChange={(e) => setPeriod(e.target.value || period)}
          className="w-44"
          aria-label="Pilih periode"
        />
      </div>

      <Card className="max-w-2xl">
        <CardHeader className="border-b text-center">
          <CardTitle className="text-lg">{profile?.company_name ?? "Perusahaan Jasa SMK AKL"}</CardTitle>
          <CardDescription className="font-medium text-foreground">
            LAPORAN PERUBAHAN MODAL — Periode {formatPeriodLabel(period)}
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-4 text-sm">
          <div className="flex justify-between py-2.5">
            <span className="font-medium">Modal Awal</span>
            <span className="tabular-nums-mono font-semibold">{formatRupiah(report.modalAwal)}</span>
          </div>
          <div className="space-y-1.5 py-2.5">
            <div className="flex justify-between text-muted-foreground">
              <span>Total Pendapatan</span>
              <span className="tabular-nums-mono">{formatRupiah(report.totalPendapatan)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Total Beban</span>
              <span className="tabular-nums-mono">({formatRupiah(report.totalBeban)})</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>{report.labaBersih >= 0 ? "Laba Bersih" : "Rugi Bersih"}</span>
              <span className="tabular-nums-mono">{formatRupiah(report.labaBersih)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Prive Pemilik</span>
              <span className="tabular-nums-mono">({formatRupiah(report.totalPrive)})</span>
            </div>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="font-medium">
              {report.penambahanModal >= 0 ? "Penambahan Modal" : "Pengurangan Modal"}
            </span>
            <span className="tabular-nums-mono font-semibold">{formatRupiah(report.penambahanModal)}</span>
          </div>
          <div className="flex justify-between bg-accent/50 px-3 py-3 text-base font-bold">
            <span>Modal Akhir</span>
            <span className="tabular-nums-mono text-primary">{formatRupiah(report.modalAkhir)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}