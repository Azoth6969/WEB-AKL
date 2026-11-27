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

export const Route = createFileRoute("/_authenticated/neraca-saldo-penutupan")({
  head: () => ({
    meta: [
      { title: "Neraca Saldo Setelah Penutupan — AKL Accounting System" },
      { name: "description", content: "Neraca saldo setelah penutupan yang memuat akun riil (Aset, Liabilitas, dan Ekuitas)." },
      { property: "og:title", content: "Neraca Saldo Setelah Penutupan — AKL Accounting System" },
      { property: "og:description", content: "Neraca saldo setelah penutupan yang memuat akun riil (Aset, Liabilitas, dan Ekuitas)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NeracaSaldoPenutupanPage,
});

function NeracaSaldoPenutupanPage() {
  const { data: profile } = useQuery(currentProfileQueryOptions());
  const [period, setPeriod] = useState(
    () => profile?.active_period ?? new Date().toISOString().slice(0, 7),
  );
  const { data: accounts = [] } = useQuery(accountsQueryOptions());
  const { data: entries = [] } = useQuery(journalsQueryOptions(period));

  const { rows, totalDebit, totalKredit } = useMemo(() => {
    const res = computeAccountingReports(accounts, entries);
    const td = res.postClosingRows.reduce((s, r) => s + r.debit, 0);
    const tk = res.postClosingRows.reduce((s, r) => s + r.kredit, 0);
    return { rows: res.postClosingRows, totalDebit: td, totalKredit: tk };
  }, [accounts, entries]);

  const balanced = Math.abs(totalDebit - totalKredit) < 0.01;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Neraca Saldo Setelah Penutupan</h1>
          <p className="text-sm text-muted-foreground">
            Menampilkan akun riil (Aset, Liabilitas, dan Ekuitas akhir) setelah penutupan akun nominal.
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
          <CardDescription>Neraca Saldo Setelah Penutupan — {formatPeriodLabel(period)}</CardDescription>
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
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                      Belum ada saldo akun riil pada periode ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => (
                    <TableRow key={row.account_code}>
                      <TableCell className="tabular-nums-mono text-xs font-medium">{row.account_code}</TableCell>
                      <TableCell className="font-medium">{row.account_name}</TableCell>
                      <TableCell className="tabular-nums-mono text-right">
                        {row.debit > 0 ? formatRupiah(row.debit) : "-"}
                      </TableCell>
                      <TableCell className="tabular-nums-mono text-right">
                        {row.kredit > 0 ? formatRupiah(row.kredit) : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2} className="text-right font-semibold">
                    Total Neraca Saldo Setelah Penutupan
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