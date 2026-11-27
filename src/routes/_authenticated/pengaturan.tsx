import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { currentProfileQueryOptions, logUserActivity } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan — AKL Accounting System" },
      { name: "description", content: "Atur profil, nama perusahaan, periode akuntansi aktif, dan keamanan akun." },
      { property: "og:title", content: "Pengaturan — AKL Accounting System" },
      { property: "og:description", content: "Atur profil, nama perusahaan, periode akuntansi aktif, dan keamanan akun." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PengaturanPage,
});

function PengaturanPage() {
  const queryClient = useQueryClient();
  const { data: profile } = useQuery(currentProfileQueryOptions());

  const [fullName, setFullName] = useState("");
  const [kelas, setKelas] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [activePeriod, setActivePeriod] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setKelas(profile.kelas);
      setCompanyName(profile.company_name);
      setActivePeriod(profile.active_period);
    }
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          kelas: kelas.trim(),
          company_name: companyName.trim() || "Perusahaan Jasa SMK AKL",
          active_period: activePeriod,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      await logUserActivity("Ubah Pengaturan", `Memperbarui profil & periode aktif (${activePeriod})`);
      await queryClient.invalidateQueries({ queryKey: ["current-profile"] });
      toast.success("Pengaturan berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola informasi profil, nama perusahaan praktik, dan periode akuntansi yang sedang dikerjakan.
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="text-base">Profil &amp; Periode Akuntansi</CardTitle>
          <CardDescription>
            Perubahan periode aktif akan langsung diterapkan pada Dashboard dan laporan akuntansi Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Kelas / Jurusan</Label>
              <Input value={kelas} onChange={(e) => setKelas(e.target.value)} placeholder="Contoh: XI AKL 1" />
            </div>
            <div className="space-y-1.5">
              <Label>Nama Perusahaan / Usaha Praktik</Label>
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Periode Akuntansi Aktif</Label>
              <Input type="month" value={activePeriod} onChange={(e) => setActivePeriod(e.target.value)} />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}