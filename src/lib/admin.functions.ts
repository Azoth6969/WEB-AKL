import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(
  supabase: Parameters<Parameters<typeof createServerFn>[0] extends never ? never : any>[0],
  userId: string,
) {
  const { data: isAdmin } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (!isAdmin) {
    throw new Error("Akses ditolak. Hanya Administrator yang diizinkan.");
  }
}

export const listAllUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("user_roles").select("user_id, role"),
    ]);

    const roleMap = new Map<string, "admin" | "siswa">();
    for (const r of roles ?? []) {
      roleMap.set(r.user_id, r.role);
    }

    return (profiles ?? []).map((p) => ({
      ...p,
      role: roleMap.get(p.id) ?? ("siswa" as const),
    }));
  });

export const createUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      email: string;
      username: string;
      fullName: string;
      kelas: string;
      password: string;
      role: "admin" | "siswa";
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const email = data.email.trim().toLowerCase();
    const username = data.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (!email || !username || !data.fullName.trim() || data.password.length < 6) {
      return { ok: false as const, error: "Data tidak lengkap atau password kurang dari 6 karakter." };
    }

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        username,
        full_name: data.fullName.trim(),
        kelas: data.kelas.trim(),
      },
    });

    if (error || !created.user) {
      return { ok: false as const, error: error?.message ?? "Gagal membuat akun pengguna." };
    }

    if (data.role === "admin") {
      await supabaseAdmin
        .from("user_roles")
        .update({ role: "admin" })
        .eq("user_id", created.user.id);
    }

    await supabaseAdmin.from("activity_logs").insert({
      user_id: context.userId,
      action: "Buat Akun",
      detail: `Membuat akun ${username} (${data.role})`,
    });

    return { ok: true as const };
  });

export const updateUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      userId: string;
      fullName: string;
      username: string;
      kelas: string;
      role: "admin" | "siswa";
      isActive: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.userId === context.userId && !data.isActive) {
      return { ok: false as const, error: "Anda tidak dapat menonaktifkan akun sendiri." };
    }

    const username = data.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const { error: profErr } = await supabaseAdmin
      .from("profiles")
      .update({
        full_name: data.fullName.trim(),
        username,
        kelas: data.kelas.trim(),
        is_active: data.isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.userId);

    if (profErr) {
      return { ok: false as const, error: profErr.message };
    }

    await supabaseAdmin
      .from("user_roles")
      .update({ role: data.role })
      .eq("user_id", data.userId);

    await supabaseAdmin.from("activity_logs").insert({
      user_id: context.userId,
      action: "Edit Akun",
      detail: `Memperbarui akun ${username} (${data.role}, ${data.isActive ? "Aktif" : "Nonaktif"})`,
    });

    return { ok: true as const };
  });

export const resetUserPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; newPassword: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.newPassword.length < 6) {
      return { ok: false as const, error: "Password baru minimal 6 karakter." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.newPassword,
    });
    if (error) {
      return { ok: false as const, error: error.message };
    }
    await supabaseAdmin.from("activity_logs").insert({
      user_id: context.userId,
      action: "Reset Password",
      detail: `Mereset password pengguna ID ${data.userId.slice(0, 8)}`,
    });
    return { ok: true as const };
  });

export const deleteUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) {
      return { ok: false as const, error: "Anda tidak dapat menghapus akun sendiri." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) {
      return { ok: false as const, error: error.message };
    }
    await supabaseAdmin.from("activity_logs").insert({
      user_id: context.userId,
      action: "Hapus Akun",
      detail: `Menghapus akun pengguna ID ${data.userId.slice(0, 8)}`,
    });
    return { ok: true as const };
  });

export const listAllActivities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: logs }, { data: profiles }] = await Promise.all([
      supabaseAdmin
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin.from("profiles").select("id, username, full_name"),
    ]);

    const profMap = new Map<string, { username: string; full_name: string }>();
    for (const p of profiles ?? []) {
      profMap.set(p.id, { username: p.username, full_name: p.full_name });
    }

    return (logs ?? []).map((l) => ({
      ...l,
      username: profMap.get(l.user_id)?.username ?? "pengguna",
      full_name: profMap.get(l.user_id)?.full_name ?? "Pengguna",
    }));
  });