import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AccountItem, JournalEntryWithLines, JournalType } from "./accounting";

export interface CurrentUserProfile {
  id: string;
  username: string;
  email: string;
  full_name: string;
  kelas: string;
  is_active: boolean;
  active_period: string;
  company_name: string;
  role: "admin" | "siswa";
}

export const currentProfileQueryOptions = () =>
  queryOptions({
    queryKey: ["current-profile"],
    queryFn: async (): Promise<CurrentUserProfile | null> => {
      const { data: userRes } = await supabase.auth.getUser();
      const user = userRes.user;
      if (!user) return null;

      const [{ data: profile }, { data: roleRow }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
      ]);

      if (!profile) return null;
      return {
        ...profile,
        role: roleRow?.role ?? "siswa",
      };
    },
  });

export const accountsQueryOptions = () =>
  queryOptions({
    queryKey: ["accounts"],
    queryFn: async (): Promise<AccountItem[]> => {
      const { data, error } = await supabase
        .from("accounts")
        .select("id, code, name, category, normal_balance")
        .order("code", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AccountItem[];
    },
  });

export const journalsQueryOptions = (period?: string, entryType?: JournalType) =>
  queryOptions({
    queryKey: ["journals", period ?? "all", entryType ?? "all"],
    queryFn: async (): Promise<JournalEntryWithLines[]> => {
      let q = supabase
        .from("journal_entries")
        .select("*")
        .order("entry_date", { ascending: true })
        .order("created_at", { ascending: true });

      if (period && period !== "all") {
        q = q.eq("period", period);
      }
      if (entryType) {
        q = q.eq("entry_type", entryType);
      }

      const { data: entries, error } = await q;
      if (error) throw error;
      if (!entries || entries.length === 0) return [];

      const ids = entries.map((e) => e.id);
      const { data: lines, error: linesErr } = await supabase
        .from("journal_lines")
        .select("*")
        .in("entry_id", ids)
        .order("line_order", { ascending: true });
      if (linesErr) throw linesErr;

      const lineMap = new Map<string, JournalEntryWithLines["lines"]>();
      for (const l of lines ?? []) {
        const arr = lineMap.get(l.entry_id) ?? [];
        arr.push({
          id: l.id,
          account_code: l.account_code,
          account_name: l.account_name,
          debit: Number(l.debit),
          kredit: Number(l.kredit),
          line_order: l.line_order,
        });
        lineMap.set(l.entry_id, arr);
      }

      return entries.map((e) => ({
        id: e.id,
        entry_type: e.entry_type as JournalType,
        entry_date: e.entry_date,
        period: e.period,
        reference_no: e.reference_no,
        description: e.description,
        created_at: e.created_at,
        lines: lineMap.get(e.id) ?? [],
      }));
    },
  });

export const myActivitiesQueryOptions = () =>
  queryOptions({
    queryKey: ["my-activities"],
    queryFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) return [];
      const { data, error } = await supabase
        .from("activity_logs")
        .select("*")
        .eq("user_id", userRes.user.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

export async function logUserActivity(action: string, detail: string) {
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return;
  await supabase.from("activity_logs").insert({
    user_id: userRes.user.id,
    action,
    detail,
  });
}