import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import {
  accountsQueryOptions,
  currentProfileQueryOptions,
  journalsQueryOptions,
  logUserActivity,
} from "@/lib/queries";
import {
  formatDateId,
  formatPeriodLabel,
  formatRupiah,
  validateJournalBalance,
  type JournalEntryWithLines,
  type JournalLineInput,
  type JournalType,
} from "@/lib/accounting";

interface JournalManagerProps {
  entryType: JournalType;
  title: string;
  subtitle: string;
}

export function JournalManager({ entryType, title, subtitle }: JournalManagerProps) {
  const queryClient = useQueryClient();
  const { data: profile } = useQuery(currentProfileQueryOptions());
  const { data: accounts = [] } = useQuery(accountsQueryOptions());

  const [selectedPeriod, setSelectedPeriod] = useState<string>(
    () => profile?.active_period ?? new Date().toISOString().slice(0, 7),
  );
  const [filterDate, setFilterDate] = useState("");
  const [searchText, setSearchText] = useState("");

  const { data: entries = [], isLoading } = useQuery(
    journalsQueryOptions(selectedPeriod, entryType),
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntryWithLines | null>(null);
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<JournalLineInput[]>([
    { account_code: "", account_name: "", debit: 0, kredit: 0 },
    { account_code: "", account_name: "", debit: 0, kredit: 0 },
  ]);
  const [saving, setSaving] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterDate && entry.entry_date !== filterDate) return false;
      if (!q) return true;
      const inHeader =
        entry.description.toLowerCase().includes(q) ||
        entry.reference_no.toLowerCase().includes(q) ||
        entry.entry_date.includes(q);
      const inLines = entry.lines.some(
        (l) =>
          l.account_code.toLowerCase().includes(q) ||
          l.account_name.toLowerCase().includes(q),
      );
      return inHeader || inLines;
    });
  }, [entries, filterDate, searchText]);

  const totals = useMemo(() => {
    let debit = 0;
    let kredit = 0;
    const accountRecap = new Map<string, { code: string; name: string; debit: number; kredit: number }>();
    for (const e of filteredEntries) {
      for (const l of e.lines) {
        debit += l.debit;
        kredit += l.kredit;
        const prev = accountRecap.get(l.account_code) ?? {
          code: l.account_code,
          name: l.account_name,
          debit: 0,
          kredit: 0,
        };
        prev.debit += l.debit;
        prev.kredit += l.kredit;
        accountRecap.set(l.account_code, prev);
      }
    }
    return {
      debit,
      kredit,
      recap: Array.from(accountRecap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    };
  }, [filteredEntries]);

  const balanceCheck = useMemo(() => validateJournalBalance(lines), [lines]);

  function openCreateDialog() {
    setEditingEntry(null);
    const defaultDate =
      selectedPeriod && selectedPeriod !== "all"
        ? `${selectedPeriod}-${new Date().toISOString().slice(8, 10)}`
        : new Date().toISOString().slice(0, 10);
    setEntryDate(defaultDate);
    setReferenceNo(entryType === "umum" ? `JU-${String(entries.length + 1).padStart(3, "0")}` : `JP-${String(entries.length + 1).padStart(3, "0")}`);
    setDescription("");
    setLines([
      { account_code: "", account_name: "", debit: 0, kredit: 0 },
      { account_code: "", account_name: "", debit: 0, kredit: 0 },
    ]);
    setDialogOpen(true);
  }

  function openEditDialog(entry: JournalEntryWithLines) {
    setEditingEntry(entry);
    setEntryDate(entry.entry_date);
    setReferenceNo(entry.reference_no);
    setDescription(entry.description);
    setLines(
      entry.lines.map((l) => ({
        account_code: l.account_code,
        account_name: l.account_name,
        debit: l.debit,
        kredit: l.kredit,
      })),
    );
    setDialogOpen(true);
  }

  function updateLineAccount(index: number, code: string) {
    const acc = accounts.find((a) => a.code === code);
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, account_code: code, account_name: acc?.name ?? "" } : row,
      ),
    );
  }

  function updateLineAmount(index: number, field: "debit" | "kredit", raw: string) {
    const num = raw === "" ? 0 : Math.max(0, Number(raw));
    setLines((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? {
              ...row,
              debit: field === "debit" ? num : num > 0 ? 0 : row.debit,
              kredit: field === "kredit" ? num : num > 0 ? 0 : row.kredit,
            }
          : row,
      ),
    );
  }

  async function handleSave() {
    if (!description.trim()) {
      toast.error("Keterangan transaksi wajib diisi.");
      return;
    }
    if (!balanceCheck.isBalanced) {
      toast.error(balanceCheck.error ?? "Total debit dan kredit belum seimbang.");
      return;
    }
    setSaving(true);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const user = userRes.user;
      if (!user) throw new Error("Sesi tidak ditemukan.");
      const period = entryDate.slice(0, 7);

      if (editingEntry) {
        const { error: updErr } = await supabase
          .from("journal_entries")
          .update({
            entry_date: entryDate,
            period,
            reference_no: referenceNo.trim(),
            description: description.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingEntry.id);
        if (updErr) throw updErr;

        await supabase.from("journal_lines").delete().eq("entry_id", editingEntry.id);
        const { error: lineErr } = await supabase.from("journal_lines").insert(
          lines.map((l, idx) => ({
            entry_id: editingEntry.id,
            user_id: user.id,
            account_code: l.account_code,
            account_name: l.account_name,
            debit: l.debit,
            kredit: l.kredit,
            line_order: idx,
          })),
        );
        if (lineErr) throw lineErr;
        await logUserActivity(`Edit ${title}`, `${referenceNo || entryDate} - ${description.trim()}`);
        toast.success("Transaksi berhasil diperbarui.");
      } else {
        const { data: created, error: insErr } = await supabase
          .from("journal_entries")
          .insert({
            user_id: user.id,
            entry_type: entryType,
            entry_date: entryDate,
            period,
            reference_no: referenceNo.trim(),
            description: description.trim(),
          })
          .select("id")
          .single();
        if (insErr || !created) throw insErr ?? new Error("Gagal menyimpan transaksi.");

        const { error: lineErr } = await supabase.from("journal_lines").insert(
          lines.map((l, idx) => ({
            entry_id: created.id,
            user_id: user.id,
            account_code: l.account_code,
            account_name: l.account_name,
            debit: l.debit,
            kredit: l.kredit,
            line_order: idx,
          })),
        );
        if (lineErr) throw lineErr;
        await logUserActivity(`Tambah ${title}`, `${referenceNo || entryDate} - ${description.trim()}`);
        toast.success("Transaksi berhasil disimpan.");
      }

      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["journals"] });
      await queryClient.invalidateQueries({ queryKey: ["my-activities"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(entry: JournalEntryWithLines) {
    const { error } = await supabase.from("journal_entries").delete().eq("id", entry.id);
    if (error) {
      toast.error("Gagal menghapus transaksi.");
      return;
    }
    await logUserActivity(`Hapus ${title}`, `${entry.reference_no || entry.entry_date} - ${entry.description}`);
    toast.success("Transaksi berhasil dihapus.");
    await queryClient.invalidateQueries({ queryKey: ["journals"] });
    await queryClient.invalidateQueries({ queryKey: ["my-activities"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah Transaksi
        </Button>
      </div>

      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari keterangan, kode, atau nama akun..."
                className="pl-9"
              />
            </div>
            <Input
              type="month"
              value={selectedPeriod === "all" ? "" : selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value || "all")}
              aria-label="Filter periode"
            />
            <div className="flex gap-2">
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                aria-label="Filter tanggal"
              />
              {(filterDate || searchText) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setFilterDate("");
                    setSearchText("");
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-base">
            Tabel {title} {selectedPeriod !== "all" ? `— ${formatPeriodLabel(selectedPeriod)}` : "(Semua Periode)"}
          </CardTitle>
          <Badge variant={Math.abs(totals.debit - totals.kredit) < 0.01 ? "secondary" : "destructive"}>
            {filteredEntries.length} Transaksi
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-center">No</TableHead>
                  <TableHead className="w-36">Tanggal</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead className="w-24">Kode Akun</TableHead>
                  <TableHead>Nama Akun</TableHead>
                  <TableHead className="w-36 text-right">Debit</TableHead>
                  <TableHead className="w-36 text-right">Kredit</TableHead>
                  <TableHead className="w-24 text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                      Memuat data transaksi...
                    </TableCell>
                  </TableRow>
                ) : filteredEntries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                      Belum ada transaksi pada periode ini. Klik "Tambah Transaksi" untuk mulai mencatat.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredEntries.map((entry, idx) =>
                    entry.lines.map((line, lineIdx) => (
                      <TableRow key={line.id} className={lineIdx === 0 ? "border-t-2" : ""}>
                        <TableCell className="text-center text-muted-foreground">
                          {lineIdx === 0 ? idx + 1 : ""}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {lineIdx === 0 ? formatDateId(entry.entry_date) : ""}
                        </TableCell>
                        <TableCell>
                          {lineIdx === 0 ? (
                            <div>
                              <p className="font-medium">{entry.description}</p>
                              {entry.reference_no && (
                                <span className="text-xs text-muted-foreground">Ref: {entry.reference_no}</span>
                              )}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="tabular-nums-mono text-xs font-medium">
                          {line.account_code}
                        </TableCell>
                        <TableCell className={line.kredit > 0 ? "pl-6" : "font-medium"}>
                          {line.account_name}
                        </TableCell>
                        <TableCell className="tabular-nums-mono text-right">
                          {line.debit > 0 ? formatRupiah(line.debit) : "-"}
                        </TableCell>
                        <TableCell className="tabular-nums-mono text-right">
                          {line.kredit > 0 ? formatRupiah(line.kredit) : "-"}
                        </TableCell>
                        <TableCell className="text-center">
                          {lineIdx === 0 && (
                            <div className="flex items-center justify-center gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(entry)} title="Edit">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(entry)} title="Hapus">
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )),
                  )
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="text-right font-semibold">
                    Total Keseluruhan
                  </TableCell>
                  <TableCell className="tabular-nums-mono text-right font-bold">
                    {formatRupiah(totals.debit)}
                  </TableCell>
                  <TableCell className="tabular-nums-mono text-right font-bold">
                    {formatRupiah(totals.kredit)}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </CardContent>
      </Card>

      {totals.recap.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Rekap Saldo Setiap Akun</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-28">Kode Akun</TableHead>
                    <TableHead>Nama Akun</TableHead>
                    <TableHead className="text-right">Total Debit</TableHead>
                    <TableHead className="text-right">Total Kredit</TableHead>
                    <TableHead className="text-right">Saldo Akhir</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {totals.recap.map((r) => {
                    const net = r.debit - r.kredit;
                    return (
                      <TableRow key={r.code}>
                        <TableCell className="tabular-nums-mono text-xs font-medium">{r.code}</TableCell>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell className="tabular-nums-mono text-right">{formatRupiah(r.debit)}</TableCell>
                        <TableCell className="tabular-nums-mono text-right">{formatRupiah(r.kredit)}</TableCell>
                        <TableCell className="tabular-nums-mono text-right font-semibold">
                          {formatRupiah(Math.abs(net))} {net >= 0 ? "(D)" : "(K)"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingEntry ? `Edit Transaksi ${title}` : `Tambah Transaksi ${title}`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tanggal Transaksi</Label>
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Nomor Bukti / Ref</Label>
                <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="JU-001" />
              </div>
              <div className="space-y-1.5 sm:col-span-3">
                <Label>Keterangan Transaksi</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Setoran modal awal pemilik perusahaan"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Baris Akun (Minimal 2 Baris)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setLines((prev) => [...prev, { account_code: "", account_name: "", debit: 0, kredit: 0 }])
                  }
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Tambah Baris Akun
                </Button>
              </div>

              <div className="space-y-2 rounded-md border p-3">
                {lines.map((line, idx) => (
                  <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <Select value={line.account_code} onValueChange={(v) => updateLineAccount(idx, v)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Pilih akun..." />
                        </SelectTrigger>
                        <SelectContent>
                          {accounts.map((acc) => (
                            <SelectItem key={acc.code} value={acc.code}>
                              {acc.code} — {acc.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={0}
                        step="1"
                        value={line.debit || ""}
                        onChange={(e) => updateLineAmount(idx, "debit", e.target.value)}
                        placeholder="Debit (Rp)"
                        className="tabular-nums-mono text-right"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={0}
                        step="1"
                        value={line.kredit || ""}
                        onChange={(e) => updateLineAmount(idx, "kredit", e.target.value)}
                        placeholder="Kredit (Rp)"
                        className="tabular-nums-mono text-right"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={lines.length <= 2}
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  {balanceCheck.isBalanced ? (
                    <CheckCircle2 className="h-4 w-4 text-success" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-destructive" />
                  )}
                  <span className={balanceCheck.isBalanced ? "font-medium text-success" : "text-destructive"}>
                    {balanceCheck.isBalanced ? "Seimbang (Balance)" : balanceCheck.error}
                  </span>
                </div>
                <div className="flex gap-4 tabular-nums-mono text-xs font-semibold">
                  <span>Debit: {formatRupiah(balanceCheck.totalDebit)}</span>
                  <span>Kredit: {formatRupiah(balanceCheck.totalKredit)}</span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving || !balanceCheck.isBalanced}>
              {saving ? "Menyimpan..." : "Simpan Transaksi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}