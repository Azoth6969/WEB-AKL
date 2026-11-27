import { describe, expect, it } from "vitest";
import {
  computeAccountingReports,
  validateJournalBalance,
  type AccountItem,
  type JournalEntryWithLines,
} from "@/lib/accounting";

describe("validateJournalBalance", () => {
  it("menolak transaksi jika total debit tidak sama dengan total kredit", () => {
    const res = validateJournalBalance([
      { account_code: "111", account_name: "Kas", debit: 1000000, kredit: 0 },
      { account_code: "311", account_name: "Modal Pemilik", debit: 0, kredit: 800000 },
    ]);
    expect(res.isBalanced).toBe(false);
    expect(res.error).toContain("harus sama");
  });

  it("menerima transaksi multi-baris yang seimbang", () => {
    const res = validateJournalBalance([
      { account_code: "111", account_name: "Kas", debit: 500000, kredit: 0 },
      { account_code: "121", account_name: "Peralatan", debit: 1500000, kredit: 0 },
      { account_code: "311", account_name: "Modal Pemilik", debit: 0, kredit: 2000000 },
    ]);
    expect(res.isBalanced).toBe(true);
    expect(res.totalDebit).toBe(2000000);
    expect(res.totalKredit).toBe(2000000);
  });
});

describe("computeAccountingReports", () => {
  it("menghitung neraca saldo, perubahan modal, dan neraca saldo setelah penutupan secara seimbang", () => {
    const accounts: AccountItem[] = [
      { id: "1", code: "111", name: "Kas", category: "aset", normal_balance: "debit" },
      { id: "2", code: "311", name: "Modal Pemilik", category: "ekuitas", normal_balance: "kredit" },
      { id: "3", code: "312", name: "Prive Pemilik", category: "prive", normal_balance: "debit" },
      { id: "4", code: "411", name: "Pendapatan Jasa", category: "pendapatan", normal_balance: "kredit" },
      { id: "5", code: "511", name: "Beban Gaji", category: "beban", normal_balance: "debit" },
    ];
    const entries: JournalEntryWithLines[] = [
      {
        id: "e1",
        entry_type: "umum",
        entry_date: "2026-11-01",
        period: "2026-11",
        reference_no: "JU-001",
        description: "Setoran modal awal",
        created_at: "2026-11-01T00:00:00Z",
        lines: [
          { id: "l1", account_code: "111", account_name: "Kas", debit: 10000000, kredit: 0, line_order: 0 },
          { id: "l2", account_code: "311", account_name: "Modal Pemilik", debit: 0, kredit: 10000000, line_order: 1 },
        ],
      },
      {
        id: "e2",
        entry_type: "umum",
        entry_date: "2026-11-05",
        period: "2026-11",
        reference_no: "JU-002",
        description: "Pendapatan jasa",
        created_at: "2026-11-05T00:00:00Z",
        lines: [
          { id: "l3", account_code: "111", account_name: "Kas", debit: 3000000, kredit: 0, line_order: 0 },
          { id: "l4", account_code: "411", account_name: "Pendapatan Jasa", debit: 0, kredit: 3000000, line_order: 1 },
        ],
      },
      {
        id: "e3",
        entry_type: "umum",
        entry_date: "2026-11-10",
        period: "2026-11",
        reference_no: "JU-003",
        description: "Bayar gaji",
        created_at: "2026-11-10T00:00:00Z",
        lines: [
          { id: "l5", account_code: "511", account_name: "Beban Gaji", debit: 1000000, kredit: 0, line_order: 0 },
          { id: "l6", account_code: "111", account_name: "Kas", debit: 0, kredit: 1000000, line_order: 1 },
        ],
      },
      {
        id: "e4",
        entry_type: "umum",
        entry_date: "2026-11-15",
        period: "2026-11",
        reference_no: "JU-004",
        description: "Prive pemilik",
        created_at: "2026-11-15T00:00:00Z",
        lines: [
          { id: "l7", account_code: "312", account_name: "Prive Pemilik", debit: 500000, kredit: 0, line_order: 0 },
          { id: "l8", account_code: "111", account_name: "Kas", debit: 0, kredit: 500000, line_order: 1 },
        ],
      },
    ];

    const report = computeAccountingReports(accounts, entries);
    expect(report.labaBersih).toBe(2000000);
    expect(report.modalAkhir).toBe(11500000);
    const postDebit = report.postClosingRows.reduce((s, r) => s + r.debit, 0);
    const postKredit = report.postClosingRows.reduce((s, r) => s + r.kredit, 0);
    expect(postDebit).toBe(11500000);
    expect(postKredit).toBe(11500000);
  });
});