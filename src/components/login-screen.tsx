import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Landmark, ShieldCheck, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { checkAdminExists, setupInitialAdmin, signInWithIdentifier } from "@/lib/auth.functions";

type ScreenMode = "login" | "forgot" | "setup-admin";

export function LoginScreen() {
  const navigate = useNavigate();
  const doCheckAdmin = useServerFn(checkAdminExists);
  const doSignIn = useServerFn(signInWithIdentifier);
  const doSetupAdmin = useServerFn(setupInitialAdmin);

  const [mode, setMode] = useState<ScreenMode>("login");
  const [hasAdmin, setHasAdmin] = useState<boolean>(true);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  // Initial admin setup state
  const [adminName, setAdminName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active && data.user) {
        navigate({ to: "/dashboard", replace: true });
      }
    });
    doCheckAdmin()
      .then((res) => {
        if (active) setHasAdmin(res.hasAdmin);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [navigate, doCheckAdmin]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg("Username/email dan password wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const res = await doSignIn({ data: { identifier: identifier.trim(), password } });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      const { error } = await supabase.auth.setSession({
        access_token: res.access_token,
        refresh_token: res.refresh_token,
      });
      if (error) {
        setErrorMsg("Gagal memulai sesi login. Silakan coba lagi.");
        return;
      }
      toast.success("Login berhasil. Selamat datang di AKL Accounting System.");
      navigate({ to: "/dashboard", replace: true });
    } catch {
      setErrorMsg("Terjadi kesalahan saat masuk. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!resetEmail.trim() || !resetEmail.includes("@")) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setResetSent(true);
      toast.success("Tautan reset password telah dikirim ke email Anda.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSetupAdmin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await doSetupAdmin({
        data: {
          fullName: adminName,
          username: adminUsername,
          email: adminEmail,
          password: adminPassword,
        },
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      toast.success("Akun Administrator awal berhasil dibuat. Silakan login.");
      setHasAdmin(true);
      setIdentifier(adminUsername);
      setPassword("");
      setMode("login");
    } catch {
      setErrorMsg("Gagal membuat akun administrator.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Landmark className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">AKL Accounting System</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Aplikasi Pembelajaran &amp; Pengelolaan Akuntansi SMK Jurusan AKL
          </p>
        </div>

        {mode === "login" && (
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="text-lg">Masuk ke Akun</CardTitle>
              <CardDescription>
                Gunakan username atau email yang terdaftar untuk mengakses sistem.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {errorMsg && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="identifier">Username atau Email</Label>
                  <Input
                    id="identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: siswa01 atau nama@smk.sch.id"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setResetSent(false);
                        setMode("forgot");
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Lupa password?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Memverifikasi..." : "Login"}
                </Button>
              </form>

              {!hasAdmin && (
                <div className="mt-5 border-t pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setErrorMsg(null);
                      setMode("setup-admin");
                    }}
                  >
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Inisialisasi Akun Administrator Awal
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {mode === "forgot" && (
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                <KeyRound className="h-4 w-4 text-primary" />
                Lupa Password
              </CardTitle>
              <CardDescription>
                Masukkan email akun Anda untuk menerima tautan reset password.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {resetSent ? (
                <div className="space-y-4">
                  <Alert>
                    <AlertDescription>
                      Tautan reset password telah dikirim ke <strong>{resetEmail}</strong>. Periksa kotak masuk atau folder spam Anda.
                    </AlertDescription>
                  </Alert>
                  <Button variant="outline" className="w-full" onClick={() => setMode("login")}>
                    Kembali ke Halaman Login
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleForgot} className="space-y-4">
                  {errorMsg && (
                    <Alert variant="destructive">
                      <AlertDescription>{errorMsg}</AlertDescription>
                    </Alert>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="reset-email">Email Terdaftar</Label>
                    <Input
                      id="reset-email"
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="nama@smk.sch.id"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Mengirim..." : "Kirim Tautan Reset"}
                  </Button>
                  <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("login")}>
                    Kembali ke Login
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}

        {mode === "setup-admin" && (
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Inisialisasi Administrator Awal
              </CardTitle>
              <CardDescription>
                Buat akun Administrator pertama untuk mengelola akun guru dan siswa. Menu ini hanya tersedia satu kali.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSetupAdmin} className="space-y-3">
                {errorMsg && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label>Nama Lengkap</Label>
                  <Input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Contoh: Admin AKL SMK" />
                </div>
                <div className="space-y-1.5">
                  <Label>Username</Label>
                  <Input value={adminUsername} onChange={(e) => setAdminUsername(e.target.value)} placeholder="Contoh: adminakl" />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@smk.sch.id" />
                </div>
                <div className="space-y-1.5">
                  <Label>Password (minimal 6 karakter)</Label>
                  <Input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="••••••••" />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Membuat Akun..." : "Buat Akun Administrator"}
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("login")}>
                  Batal
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}