/**
 * Aturan validasi pendaftaran akun siswa.
 * Dipakai bersama oleh form login dan server function agar aturannya identik.
 */

export interface RegistrationInput {
  fullName: string;
  username: string;
  kelas: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegistrationValues {
  fullName: string;
  username: string;
  kelas: string;
  email: string;
  password: string;
}

export type RegistrationResult =
  { ok: true; value: RegistrationValues } | { ok: false; error: string };

const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration(input: RegistrationInput): RegistrationResult {
  const fullName = input.fullName.trim();
  const username = input.username.trim().toLowerCase();
  const kelas = input.kelas.trim();
  const email = input.email.trim().toLowerCase();

  if (!fullName) {
    return { ok: false, error: "Nama lengkap wajib diisi." };
  }

  if (!USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      error:
        "Username harus 3-30 karakter dan hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.",
    };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Masukkan alamat email yang valid." };
  }

  if (input.password.length < 6) {
    return { ok: false, error: "Password minimal 6 karakter." };
  }

  if (input.password !== input.confirmPassword) {
    return { ok: false, error: "Konfirmasi password tidak cocok." };
  }

  return {
    ok: true,
    value: { fullName, username, kelas, email, password: input.password },
  };
}
