export type AccountCategory = "aset" | "liabilitas" | "ekuitas" | "pendapatan" | "beban" | "prive";
export type NormalBalance = "debit" | "kredit";
export type JournalType = "umum" | "penyesuaian";

export interface AccountItem {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  normal_balance: NormalBalance;
}

export interface JournalLineInput {
  account_code: string;
  account_name: string;
  debit: number;
  kredit: number;
}

export interface JournalEntryWithLines {
  id: string;
  entry_type: JournalType;
  entry_date: string;
  period: string;
  reference_no: string;
  description: string;
  created_at: string;
  lines: Array<{
    id: string;
    account_code: string;
    account_name: string;
    debit: number;
    kredit: number;
    line_order: number;
  }>;
}

export interface TrialBalanceRow {
  account_code: string;
  account_name: string;
  category: AccountCategory;
  normal_balance: NormalBalance;
  umum_debit: number;
  umum_kredit: number;
  penyesuaian_debit: number;
  penyesuaian_kredit: number;
  saldo_debit: number;
  saldo_kredit: number;
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function formatPeriodLabel(period: string): string {
  const parts = period.split("-");
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const monthName = BULAN_ID[monthIdx];
  if (!year || !monthName) return period;
  return `${monthName} ${year}`;
}

export function formatDateId(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = BULAN_ID[monthIdx];
  if (!year || !monthName || Number.isNaN(day)) return dateStr;
  return `${day} ${monthName} ${year}`;
}

export function validateJournalBalance(lines: JournalLineInput[]): {
  totalDebit: number;
  totalKredit: number;
  isBalanced: boolean;
  error: string | null;
} {
  if (lines.length < 2) {
    return { totalDebit: 0, totalKredit: 0, isBalanced: false, error: "Minimal harus ada 2 baris akun dalam satu transaksi." };
  }
  let totalDebit = 0;
  let totalKredit = 0;
  for (const line of lines) {
    if (!line.account_code.trim() || !line.account_name.trim()) {
      return { totalDebit, totalKredit, isBalanced: false, error: "Setiap baris harus memilih kode dan nama akun." };
    }
    if (line.debit < 0 || line.kredit < 0 || Number.isNaN(line.debit) || Number.isNaN(line.kredit)) {
      return { totalDebit, totalKredit, isBalanced: false, error: "Nominal debit dan kredit tidak boleh negatif." };
    }
    if (line.debit > 0 && line.kredit > 0) {
      return { totalDebit, totalKredit, isBalanced: false, error: "Satu baris akun hanya boleh diisi Debit atau Kredit, bukan keduanya." };
    }
    if (line.debit === 0 && line.kredit === 0) {
      return { totalDebit, totalKredit, isBalanced: false, error: "Setiap baris harus memiliki nominal Debit atau Kredit lebih dari 0." };
    }
    totalDebit += line.debit;
    totalKredit += line.kredit;
  }
  const diff = Math.abs(totalDebit - totalKredit);
  if (totalDebit <= 0 || diff > 0.005) {
    return {
      totalDebit,
      totalKredit,
      isBalanced: false,
      error: `Total Debit (${formatRupiah(totalDebit)}) harus sama dengan Total Kredit (${formatRupiah(totalKredit)}).`,
    };
  }
  return { totalDebit, totalKredit, isBalanced: true, error: null };
}

export function computeAccountingReports(
  accounts: AccountItem[],
  entries: JournalEntryWithLines[],
) {
  const accountMap = new Map<string, AccountItem>();
  for (const acc of accounts) {
    accountMap.set(acc.code, acc);
  }

  const sums = new Map<string, {
    account_code: string;
    account_name: string;
    category: AccountCategory;
    normal_balance: NormalBalance;
    umum_debit: number;
    umum_kredit: number;
    penyesuaian_debit: number;
    penyesuaian_kredit: number;
  }>();

  for (const entry of entries) {
    for (const line of entry.lines) {
      const existing = sums.get(line.account_code);
      const acc = accountMap.get(line.account_code);
      const row = existing ?? {
        account_code: line.account_code,
        account_name: acc?.name ?? line.account_name,
        category: acc?.category ?? inferCategory(line.account_code),
        normal_balance: acc?.normal_balance ?? inferNormalBalance(line.account_code),
        umum_debit: 0,
        umum_kredit: 0,
        penyesuaian_debit: 0,
        penyesuaian_kredit: 0,
      };
      if (entry.entry_type === "umum") {
        row.umum_debit += Number(line.debit) || 0;
        row.umum_kredit += Number(line.kredit) || 0;
      } else {
        row.penyesuaian_debit += Number(line.debit) || 0;
        row.penyesuaian_kredit += Number(line.kredit) || 0;
      }
      sums.set(line.account_code, row);
    }
  }

  const trialBalance: TrialBalanceRow[] = Array.from(sums.values())
    .sort((a, b) => a.account_code.localeCompare(b.account_code))
    .map((r) => {
      const net = (r.umum_debit + r.penyesuaian_debit) - (r.umum_kredit + r.penyesuaian_kredit);
      return {
        ...r,
        saldo_debit: net > 0 ? net : 0,
        saldo_kredit: net < 0 ? Math.abs(net) : 0,
      };
    });

  let totalPendapatan = 0;
  let totalBeban = 0;
  let modalAwal = 0;
  let totalPrive = 0;

  for (const row of trialBalance) {
    if (row.category === "pendapatan") {
      totalPendapatan += row.saldo_kredit - row.saldo_debit;
    } else if (row.category === "beban") {
      totalBeban += row.saldo_debit - row.saldo_kredit;
    } else if (row.category === "ekuitas") {
      modalAwal += row.saldo_kredit - row.saldo_debit;
    } else if (row.category === "prive") {
      totalPrive += row.saldo_debit - row.saldo_kredit;
    }
  }

  const labaBersih = totalPendapatan - totalBeban;
  const penambahanModal = labaBersih - totalPrive;
  const modalAkhir = modalAwal + penambahanModal;

  // Neraca Saldo Setelah Penutupan: hanya akun riil (aset, liabilitas, ekuitas dengan Modal Akhir)
  const postClosingRows: Array<{
    account_code: string;
    account_name: string;
    category: AccountCategory;
    debit: number;
    kredit: number;
  }> = [];

  let hasModalRow = false;
  for (const row of trialBalance) {
    if (row.category === "aset" || row.category === "liabilitas") {
      postClosingRows.push({
        account_code: row.account_code,
        account_name: row.account_name,
        category: row.category,
        debit: row.saldo_debit,
        kredit: row.saldo_kredit,
      });
    } else if (row.category === "ekuitas") {
      hasModalRow = true;
      postClosingRows.push({
        account_code: row.account_code,
        account_name: row.account_name,
        category: "ekuitas",
        debit: modalAkhir < 0 ? Math.abs(modalAkhir) : 0,
        kredit: modalAkhir >= 0 ? modalAkhir : 0,
      });
    }
  }
  if (!hasModalRow && modalAkhir !== 0) {
    postClosingRows.push({
      account_code: "311",
      account_name: "Modal Pemilik",
      category: "ekuitas",
      debit: modalAkhir < 0 ? Math.abs(modalAkhir) : 0,
      kredit: modalAkhir >= 0 ? modalAkhir : 0,
    });
  }

  return {
    trialBalance,
    totalPendapatan,
    totalBeban,
    labaBersih,
    modalAwal,
    totalPrive,
    penambahanModal,
    modalAkhir,
    postClosingRows,
  };
}

function inferCategory(code: string): AccountCategory {
  if (code.startsWith("1")) return "aset";
  if (code.startsWith("2")) return "liabilitas";
  if (code.startsWith("312")) return "prive";
  if (code.startsWith("3")) return "ekuitas";
  if (code.startsWith("4")) return "pendapatan";
  return "beban";
}

function inferNormalBalance(code: string): NormalBalance {
  if (code.startsWith("1") || code.startsWith("5") || code.startsWith("312")) return "debit";
  return "kredit";
}