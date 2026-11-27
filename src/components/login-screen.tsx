import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Eye, EyeOff, Landmark, ShieldCheck, KeyRound, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import {
  checkAdminExists,
  registerStudentAccount,
  setupInitialAdmin,
  signInWithIdentifier,
} from "@/lib/auth.functions";
import { validateRegistration } from "@/lib/registration";

type ScreenMode = "login" | "forgot" | "setup-admin" | "register";

export function LoginScreen() {
  const navigate = useNavigate();
  const doCheckAdmin = useServerFn(checkAdminExists);
  const doSignIn = useServerFn(signInWithIdentifier);
  const doSetupAdmin = useServerFn(setupInitialAdmin);
  const doRegister = useServerFn(registerStudentAccount);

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

  // Registration state
  const [registerName, setRegisterName] = useState("");
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerKelas, setRegisterKelas] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirm, setRegisterConfirm] = useState("");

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

  async function signInAndNavigate(
    loginIdentifier: string,
    loginPassword: string,
    successMessage = "Login berhasil. Selamat datang di AKL Accounting System.",
  ) {
    const res = await doSignIn({ data: { identifier: loginIdentifier, password: loginPassword } });
    if (!res.ok) {
      setErrorMsg(res.error);
      return false;
    }
    const { error } = await supabase.auth.setSession({
      access_token: res.access_token,
      refresh_token: res.refresh_token,
    });
    if (error) {
      setErrorMsg("Gagal memulai sesi login. Silakan coba lagi.");
      return false;
    }
    toast.success(successMessage);
    navigate({ to: "/dashboard", replace: true });
    return true;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg("Username/email dan password wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      await signInAndNavigate(identifier.trim(), password);
    } catch {
      setErrorMsg("Terjadi kesalahan saat masuk. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const validation = validateRegistration({
      fullName: registerName,
      username: registerUsername,
      kelas: registerKelas,
      email: registerEmail,
      password: registerPassword,
      confirmPassword: registerConfirm,
    });
    if (!validation.ok) {
      setErrorMsg(validation.error);
      return;
    }

    setLoading(true);
    try {
      const res = await doRegister({
        data: {
          fullName: registerName,
          username: registerUsername,
          kelas: registerKelas,
          email: registerEmail,
          password: registerPassword,
          confirmPassword: registerConfirm,
        },
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      const signedIn = await signInAndNavigate(
        validation.value.email,
        registerPassword,
        "Pendaftaran berhasil. Selamat bergabung di AKL Accounting System.",
      );
      if (!signedIn) {
        // Akun sudah dibuat, namun sesi otomatis gagal. Arahkan ke login.
        setErrorMsg(null);
        setIdentifier(validation.value.username);
        setPassword("");
        setMode("login");
        toast.success("Akun berhasil dibuat. Silakan masuk dengan email dan password Anda.");
      }
    } catch {
      setErrorMsg("Terjadi kesalahan saat mendaftar. Periksa koneksi Anda.");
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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            AKL Accounting System
          </h1>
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

              <div className="mt-5 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("register");
                  }}
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Daftar sebagai Siswa
                </Button>
              </div>

              {!hasAdmin && (
                <div className="mt-3">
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
                      Tautan reset password telah dikirim ke <strong>{resetEmail}</strong>. Periksa
                      kotak masuk atau folder spam Anda.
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
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={() => setMode("login")}
                  >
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
                Buat akun Administrator pertama untuk mengelola akun guru dan siswa. Menu ini hanya
                tersedia satu kali.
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
                  <Input
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Contoh: Admin AKL SMK"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Username</Label>
                  <Input
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="Contoh: adminakl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@smk.sch.id"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Password (minimal 6 karakter)</Label>
                  <Input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Membuat Akun..." : "Buat Akun Administrator"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => setMode("login")}
                >
                  Batal
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {mode === "register" && (
          <Card>
            <CardHeader className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserPlus className="h-4 w-4 text-primary" />
                Daftar Akun Siswa
              </CardTitle>
              <CardDescription>
                Buat akun siswa untuk mengelola jurnal dan laporan akuntansi Anda. Data setiap akun
                terpisah dan tidak dapat dilihat pengguna lain.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegister} className="space-y-3">
                {errorMsg && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="register-name">Nama Lengkap</Label>
                  <Input
                    id="register-name"
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    placeholder="Contoh: Siti Aminah"
                    autoComplete="name"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="register-username">Username</Label>
                    <Input
                      id="register-username"
                      value={registerUsername}
                      onChange={(e) => setRegisterUsername(e.target.value.toLowerCase())}
                      placeholder="Contoh: siti01"
                      autoComplete="username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="register-kelas">Kelas (opsional)</Label>
                    <Input
                      id="register-kelas"
                      value={registerKelas}
                      onChange={(e) => setRegisterKelas(e.target.value)}
                      placeholder="Contoh: XI AKL 1"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="register-email">Email</Label>
                  <Input
                    id="register-email"
                    type="email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="nama@smk.sch.id"
                    autoComplete="email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="register-password">Password (minimal 6 karakter)</Label>
                  <div className="relative">
                    <Input
                      id="register-password"
                      type={showPassword ? "text" : "password"}
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder="Masukkan password"
                      autoComplete="new-password"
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
                <div className="space-y-1.5">
                  <Label htmlFor="register-confirm">Konfirmasi Password</Label>
                  <Input
                    id="register-confirm"
                    type={showPassword ? "text" : "password"}
                    value={registerConfirm}
                    onChange={(e) => setRegisterConfirm(e.target.value)}
                    placeholder="Ulangi password"
                    autoComplete="new-password"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Membuat Akun..." : "Daftar"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("login");
                  }}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Kembali ke Login
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
