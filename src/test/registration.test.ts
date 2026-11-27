import { describe, expect, it } from "vitest";
import { validateRegistration } from "@/lib/registration";

const validInput = {
  fullName: "Siti Aminah",
  username: "siti01",
  kelas: "XI AKL 1",
  email: "siti@smk.sch.id",
  password: "rahasia123",
  confirmPassword: "rahasia123",
};

describe("validateRegistration", () => {
  it("menerima data pendaftaran yang valid dan menormalkan username serta email", () => {
    const result = validateRegistration({
      ...validInput,
      fullName: "  Siti Aminah  ",
      username: " SITI01 ",
      email: "  SITI@SMK.SCH.ID ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.username).toBe("siti01");
      expect(result.value.email).toBe("siti@smk.sch.id");
      expect(result.value.fullName).toBe("Siti Aminah");
    }
  });

  it("menolak username yang mengandung karakter terlarang atau terlalu pendek", () => {
    for (const username of ["si", "siti aminah", "siti@01"]) {
      const result = validateRegistration({ ...validInput, username });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain("Username");
    }
  });

  it("menolak email tidak valid", () => {
    const result = validateRegistration({ ...validInput, email: "siti@smk" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("email");
  });

  it("menolak password kurang dari 6 karakter dan konfirmasi yang tidak cocok", () => {
    const tooShort = validateRegistration({
      ...validInput,
      password: "12345",
      confirmPassword: "12345",
    });
    expect(tooShort.ok).toBe(false);
    if (!tooShort.ok) expect(tooShort.error).toContain("6 karakter");

    const mismatch = validateRegistration({ ...validInput, confirmPassword: "lain123" });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) expect(mismatch.error).toContain("tidak cocok");
  });

  it("menolak nama lengkap kosong", () => {
    const result = validateRegistration({ ...validInput, fullName: "   " });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Nama lengkap");
  });
});
