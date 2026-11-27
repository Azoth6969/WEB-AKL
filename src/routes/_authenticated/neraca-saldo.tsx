import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { accountsQueryOptions, currentProfileQueryOptions, journalsQueryOptions } from "@/lib/queries";
import { computeAccountingReports, formatPeriodLabel, formatRupiah } from "@/lib/accounting";

export const Route = createFileRoute("/_authenticated/neraca-saldo")({
  head: () => ({
    meta: [
      { title: "Neraca Saldo — AKL Accounting System" },
      { name: "description", content: "Neraca saldo sebelum dan setelah penyesuaian per periode akuntansi." },
      { property: "og:title", content: "Neraca Saldo — AKL Accounting System" },
      { property: "og:description", content: "Neraca saldo sebelum dan setelah penyesuaian per periode akuntansi." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NeracaSaldoPage,
});

function NeracaSaldoPage() {
  const { data: profile } = useQuery(currentProfileQueryOptions());
  const [period, setPeriod] = useState(
    () => profile?.active_period ?? new Date().toISOString().slice(0, 7),
  );
  const { data: accounts = [] } = useQuery(accountsQueryOptions());
  const { data: entries = [] } = useQuery(journalsQueryOptions(period));

  const { trialBalance, totalDebit, totalKredit } = useMemo(() => {
    const res = computeAccountingReports(accounts, entries);
    const td = res.trialBalance.reduce((s, r) => s + r.saldo_debit, 0);
    const tk = res.trialBalance.reduce((s, r) => s + r.saldo_kredit, 0);
    return { trialBalance: res.trialBalance, totalDebit: td, totalKredit: tk };
  }, [accounts, entries]);

  const balanced = Math.abs(totalDebit - totalKredit) < 0.01;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Neraca Saldo</h1>
          <p className="text-sm text-muted-foreground">
            Rekapitulasi saldo debit dan kredit seluruh akun pada periode {formatPeriodLabel(period)}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={balanced ? "secondary" : "destructive"}>
            {balanced ? "Seimbang" : "Tidak Seimbang"}
          </Badge>
          <Input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value || period)}
            className="w-44"
            aria-label="Pilih periode"
          />
        </div>
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">{profile?.company_name ?? "Perusahaan Jasa SMK AKL"}</CardTitle>
          <CardDescription>Neraca Saldo Disesuaikan — {formatPeriodLabel(period)}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">Kode Akun</TableHead>
                  <TableHead>Nama Akun</TableHead>
                  <TableHead className="w-40 text-right">Debit</TableHead>
                  <TableHead className="w-40 text-right">Kredit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trialBalance.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                      Belum ada transaksi untuk membentuk Neraca Saldo pada periode ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  trialBalance.map((row) => (
                    <TableRow key={row.account_code}>
                      <TableCell className="tabular-nums-mono text-xs font-medium">{row.account_code}</TableCell>
                      <TableCell className="font-medium">{row.account_name}</TableCell>
                      <TableCell className="tabular-nums-mono text-right">
                        {row.saldo_debit > 0 ? formatRupiah(row.saldo_debit) : "-"}
                      </TableCell>
                      <TableCell className="tabular-nums-mono text-right">
                        {row.saldo_kredit > 0 ? formatRupiah(row.saldo_kredit) : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2} className="text-right font-semibold">
                    Total Neraca Saldo
                  </TableCell>
                  <TableCell className="tabular-nums-mono text-right font-bold">
                    {formatRupiah(totalDebit)}
                  </TableCell>
                  <TableCell className="tabular-nums-mono text-right font-bold">
                    {formatRupiah(totalKredit)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}