import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileSpreadsheet, Layers, ArrowDownLeft, ArrowUpRight, Calendar, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  accountsQueryOptions,
  currentProfileQueryOptions,
  journalsQueryOptions,
  myActivitiesQueryOptions,
} from "@/lib/queries";
import { computeAccountingReports, formatPeriodLabel, formatRupiah } from "@/lib/accounting";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — AKL Accounting System" },
      { name: "description", content: "Ringkasan akuntansi, total jurnal, debit, kredit, saldo, dan aktivitas terakhir." },
      { property: "og:title", content: "Dashboard — AKL Accounting System" },
      { property: "og:description", content: "Ringkasan akuntansi, total jurnal, debit, kredit, saldo, dan aktivitas terakhir." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data: profile } = useQuery(currentProfileQueryOptions());
  const activePeriod = profile?.active_period ?? new Date().toISOString().slice(0, 7);
  const { data: accounts = [] } = useQuery(accountsQueryOptions());
  const { data: entries = [] } = useQuery(journalsQueryOptions(activePeriod));
  const { data: activities = [] } = useQuery(myActivitiesQueryOptions());

  const stats = useMemo(() => {
    let totalUmum = 0;
    let totalPenyesuaian = 0;
    let totalDebit = 0;
    let totalKredit = 0;
    for (const e of entries) {
      if (e.entry_type === "umum") totalUmum += 1;
      else totalPenyesuaian += 1;
      for (const l of e.lines) {
        totalDebit += l.debit;
        totalKredit += l.kredit;
      }
    }
    const reports = computeAccountingReports(accounts, entries);
    const kasRow = reports.trialBalance.find((r) => r.account_code === "111");
    const saldoKas = kasRow ? kasRow.saldo_debit - kasRow.saldo_kredit : 0;
    return {
      totalUmum,
      totalPenyesuaian,
      totalTransaksi: entries.length,
      totalDebit,
      totalKredit,
      saldoKas,
      labaBersih: reports.labaBersih,
      modalAkhir: reports.modalAkhir,
    };
  }, [accounts, entries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard Utama</h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan pencatatan akuntansi periode{" "}
            <span className="font-medium text-foreground">{formatPeriodLabel(activePeriod)}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm">
            <Link to="/jurnal-umum">Catat Jurnal Umum</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/neraca-saldo">Lihat Neraca Saldo</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Jurnal Umum</CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums-mono text-2xl font-bold">{stats.totalUmum}</p>
            <p className="text-xs text-muted-foreground">Entri jurnal umum</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Jurnal Penyesuaian</CardTitle>
            <FileSpreadsheet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums-mono text-2xl font-bold">{stats.totalPenyesuaian}</p>
            <p className="text-xs text-muted-foreground">Entri penyesuaian</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Transaksi</CardTitle>
            <Layers className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums-mono text-2xl font-bold">{stats.totalTransaksi}</p>
            <p className="text-xs text-muted-foreground">Periode aktif</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Debit</CardTitle>
            <ArrowDownLeft className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums-mono text-lg font-bold">{formatRupiah(stats.totalDebit)}</p>
            <p className="text-xs text-muted-foreground">Akumulasi debit</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Kredit</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <p className="tabular-nums-mono text-lg font-bold">{formatRupiah(stats.totalKredit)}</p>
            <p className="text-xs text-muted-foreground">Akumulasi kredit</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Ringkasan Saldo &amp; Periode Akuntansi</CardTitle>
            <CardDescription>
              Usaha: {profile?.company_name ?? "Perusahaan Jasa SMK AKL"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-xs text-muted-foreground">Periode Akuntansi Aktif</p>
                  <p className="font-semibold">{formatPeriodLabel(activePeriod)}</p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/pengaturan">Ubah Periode</Link>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Saldo Kas (111)</p>
                <p className="mt-1 tabular-nums-mono text-lg font-bold">{formatRupiah(stats.saldoKas)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Laba / Rugi Bersih</p>
                <p className="mt-1 tabular-nums-mono text-lg font-bold">{formatRupiah(stats.labaBersih)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Modal Akhir</p>
                <p className="mt-1 tabular-nums-mono text-lg font-bold">{formatRupiah(stats.modalAkhir)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Aktivitas Terakhir
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada aktivitas tercatat.</p>
            ) : (
              <ul className="space-y-3">
                {activities.slice(0, 6).map((act) => (
                  <li key={act.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs font-medium">
                        {act.action}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(act.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {act.detail && <p className="mt-1 text-xs text-muted-foreground">{act.detail}</p>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}