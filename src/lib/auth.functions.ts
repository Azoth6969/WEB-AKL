import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { validateRegistration, type RegistrationInput } from "@/lib/registration";

function createServerPublishableClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const checkAdminExists = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  return { hasAdmin: (count ?? 0) > 0 };
});

export const signInWithIdentifier = createServerFn({ method: "POST" })
  .inputValidator((input: { identifier: string; password: string }) => input)
  .handler(async ({ data }) => {
    const identifier = data.identifier.trim().toLowerCase();
    const password = data.password;

    if (!identifier || !password) {
      return { ok: false as const, error: "Username/email dan password wajib diisi." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let email = identifier;
    let profileId: string | null = null;

    if (!identifier.includes("@")) {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, email, is_active")
        .eq("username", identifier)
        .maybeSingle();

      if (!profile) {
        return { ok: false as const, error: "Username/email atau password salah." };
      }
      if (!profile.is_active) {
        return { ok: false as const, error: "Akun Anda sedang dinonaktifkan oleh Administrator." };
      }
      email = profile.email;
      profileId = profile.id;
    } else {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, is_active")
        .eq("email", identifier)
        .maybeSingle();

      if (profile && !profile.is_active) {
        return { ok: false as const, error: "Akun Anda sedang dinonaktifkan oleh Administrator." };
      }
      profileId = profile?.id ?? null;
    }

    const supabasePublic = createServerPublishableClient();
    const { data: authData, error } = await supabasePublic.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !authData.session) {
      return { ok: false as const, error: "Username/email atau password salah." };
    }

    const uid = profileId ?? authData.user.id;
    await supabaseAdmin.from("activity_logs").insert({
      user_id: uid,
      action: "Login",
      detail: "Masuk ke AKL Accounting System",
    });

    return {
      ok: true as const,
      access_token: authData.session.access_token,
      refresh_token: authData.session.refresh_token,
    };
  });

export const setupInitialAdmin = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { email: string; username: string; fullName: string; password: string }) => input,
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");

    if ((count ?? 0) > 0) {
      return { ok: false as const, error: "Akun Administrator sudah terdaftar." };
    }

    const email = data.email.trim().toLowerCase();
    const username = data.username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
    const fullName = data.fullName.trim();
    const password = data.password;

    if (!email || !email.includes("@") || !username || !fullName || password.length < 6) {
      return {
        ok: false as const,
        error: "Lengkapi nama, username, email valid, dan password minimal 6 karakter.",
      };
    }

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, full_name: fullName, kelas: "Administrator" },
    });

    if (error || !created.user) {
      return { ok: false as const, error: error?.message ?? "Gagal membuat akun administrator." };
    }

    await supabaseAdmin.from("user_roles").update({ role: "admin" }).eq("user_id", created.user.id);

    await supabaseAdmin.from("activity_logs").insert({
      user_id: created.user.id,
      action: "Inisialisasi Admin",
      detail: "Akun Administrator awal berhasil dibuat",
    });

    return { ok: true as const };
  });

/**
 * Pendaftaran mandiri untuk siswa. Peran tidak pernah diterima dari klien:
 * akun baru selalu dibuat sebagai "siswa" oleh trigger database dan dipaksa
 * ulang di sini bila trigger tidak tersedia.
 */
export const registerStudentAccount = createServerFn({ method: "POST" })
  .inputValidator((input: RegistrationInput) => input)
  .handler(async ({ data }) => {
    const validated = validateRegistration(data);
    if (!validated.ok) {
      return { ok: false as const, error: validated.error };
    }

    const { fullName, username, kelas, email, password } = validated.value;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: usernameTaken }, { data: emailTaken }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id").eq("username", username).maybeSingle(),
      supabaseAdmin.from("profiles").select("id").eq("email", email).maybeSingle(),
    ]);

    if (usernameTaken) {
      return { ok: false as const, error: "Username sudah digunakan. Pilih username lain." };
    }
    if (emailTaken) {
      return {
        ok: false as const,
        error: "Email sudah terdaftar. Gunakan email lain atau masuk dengan akun tersebut.",
      };
    }

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, full_name: fullName, kelas },
    });

    if (error || !created.user) {
      const message = error?.message ?? "Gagal membuat akun. Silakan coba lagi.";
      const isDuplicateEmail = /already (registered|exists)|unique constraint|duplicate/i.test(
        message,
      );
      return {
        ok: false as const,
        error: isDuplicateEmail
          ? "Email sudah terdaftar. Gunakan email lain atau masuk dengan akun tersebut."
          : message,
      };
    }

    // Trigger `handle_new_user` sudah melakukan ini; upsert menjamin peran siswa
    // tetap benar walau trigger belum terpasang di lingkungan tertentu.
    await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: created.user.id, role: "siswa" },
        { onConflict: "user_id,role", ignoreDuplicates: true },
      );

    await supabaseAdmin.from("activity_logs").insert({
      user_id: created.user.id,
      action: "Daftar Akun",
      detail: `Akun siswa @${username} berhasil didaftarkan`,
    });

    return { ok: true as const };
  });
