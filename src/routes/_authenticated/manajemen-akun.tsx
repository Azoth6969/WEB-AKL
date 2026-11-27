import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UserPlus, Pencil, KeyRound, Trash2, ShieldAlert, Activity } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { currentProfileQueryOptions } from "@/lib/queries";
import {
  createUserAccount,
  deleteUserAccount,
  listAllActivities,
  listAllUsers,
  resetUserPassword,
  updateUserAccount,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/manajemen-akun")({
  head: () => ({
    meta: [
      { title: "Manajemen Akun — AKL Accounting System" },
      { name: "description", content: "Kelola akun siswa dan administrator, status aktif, peran, reset password, dan log aktivitas." },
      { property: "og:title", content: "Manajemen Akun — AKL Accounting System" },
      { property: "og:description", content: "Kelola akun siswa dan administrator, status aktif, peran, reset password, dan log aktivitas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ManajemenAkunPage,
});

function ManajemenAkunPage() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading: profLoading } = useQuery(currentProfileQueryOptions());
  const fetchUsers = useServerFn(listAllUsers);
  const fetchActivities = useServerFn(listAllActivities);
  const doCreate = useServerFn(createUserAccount);
  const doUpdate = useServerFn(updateUserAccount);
  const doResetPass = useServerFn(resetUserPassword);
  const doDelete = useServerFn(deleteUserAccount);

  const isAdmin = profile?.role === "admin";

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => fetchUsers(),
    enabled: isAdmin,
  });

  const { data: activities = [] } = useQuery({
    queryKey: ["admin-activities"],
    queryFn: () => fetchActivities(),
    enabled: isAdmin,
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newKelas, setNewKelas] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "siswa">("siswa");
  const [newPassword, setNewPassword] = useState("");

  const [editUser, setEditUser] = useState<(typeof users)[number] | null>(null);
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editKelas, setEditKelas] = useState("");
  const [editRole, setEditRole] = useState<"admin" | "siswa">("siswa");
  const [editActive, setEditActive] = useState(true);

  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [resetPassValue, setResetPassValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (profLoading) {
    return <p className="text-sm text-muted-foreground">Memeriksa hak akses...</p>;
  }

  if (!isAdmin) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Akses Ditolak
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Halaman Manajemen Akun hanya dapat diakses oleh Administrator.
        </CardContent>
      </Card>
    );
  }

  async function handleCreate() {
    setSubmitting(true);
    try {
      const res = await doCreate({
        data: {
          fullName: newName,
          username: newUsername,
          email: newEmail,
          kelas: newKelas,
          role: newRole,
          password: newPassword,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Akun pengguna baru berhasil dibuat.");
      setCreateOpen(false);
      setNewName("");
      setNewUsername("");
      setNewEmail("");
      setNewKelas("");
      setNewPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-activities"] });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdate() {
    if (!editUser) return;
    setSubmitting(true);
    try {
      const res = await doUpdate({
        data: {
          userId: editUser.id,
          fullName: editName,
          username: editUsername,
          kelas: editKelas,
          role: editRole,
          isActive: editActive,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Data akun berhasil diperbarui.");
      setEditUser(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-activities"] });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      const res = await doResetPass({
        data: { userId: resetTarget.id, newPassword: resetPassValue },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Password ${resetTarget.name} berhasil direset.`);
      setResetTarget(null);
      setResetPassValue("");
      await queryClient.invalidateQueries({ queryKey: ["admin-activities"] });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(userId: string, name: string) {
    const res = await doDelete({ data: { userId } });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Akun ${name} berhasil dihapus.`);
    await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-activities"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Manajemen Akun</h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun siswa dan administrator, status aktif, reset password, dan pantau aktivitas pengguna.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Tambah Akun Baru
        </Button>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Daftar Akun ({users.length})</TabsTrigger>
          <TabsTrigger value="activities">
            <Activity className="mr-1.5 h-3.5 w-3.5" />
            Aktivitas Pengguna
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama &amp; Kelas</TableHead>
                      <TableHead>Username</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          Memuat daftar akun...
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell>
                            <p className="font-medium">{u.full_name}</p>
                            {u.kelas && <p className="text-xs text-muted-foreground">{u.kelas}</p>}
                          </TableCell>
                          <TableCell className="tabular-nums-mono text-xs">@{u.username}</TableCell>
                          <TableCell className="text-sm">{u.email}</TableCell>
                          <TableCell>
                            <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                              {u.role === "admin" ? "Administrator" : "Siswa"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={u.is_active ? "outline" : "destructive"}>
                              {u.is_active ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Edit Akun"
                                onClick={() => {
                                  setEditUser(u);
                                  setEditName(u.full_name);
                                  setEditUsername(u.username);
                                  setEditKelas(u.kelas);
                                  setEditRole(u.role);
                                  setEditActive(u.is_active);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Reset Password"
                                onClick={() => {
                                  setResetTarget({ id: u.id, name: u.full_name });
                                  setResetPassValue("");
                                }}
                              >
                                <KeyRound className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Hapus Akun"
                                disabled={u.id === profile?.id}
                                onClick={() => handleDelete(u.id, u.full_name)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activities" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Log Aktivitas Seluruh Pengguna</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Waktu</TableHead>
                      <TableHead>Pengguna</TableHead>
                      <TableHead>Aktivitas</TableHead>
                      <TableHead>Keterangan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activities.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {new Date(a.created_at).toLocaleString("id-ID")}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium">{a.full_name}</p>
                          <p className="text-xs text-muted-foreground">@{a.username}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{a.action}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{a.detail}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buat Akun Pengguna Baru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nama Lengkap</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Contoh: Siti Rahmawati" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Username</Label>
                <Input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="siswa01" />
              </div>
              <div className="space-y-1">
                <Label>Kelas</Label>
                <Input value={newKelas} onChange={(e) => setNewKelas(e.target.value)} placeholder="XI AKL 1" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="siswa01@smk.sch.id" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Role Pengguna</Label>
                <Select value={newRole} onValueChange={(v) => setNewRole(v as "admin" | "siswa")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="siswa">Siswa / Pengguna</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Password Awal</Label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimal 6 karakter" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Batal</Button>
            <Button onClick={handleCreate} disabled={submitting}>Simpan Akun</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editUser} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Data Akun</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nama Lengkap</Label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Username</Label>
                <Input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Kelas</Label>
                <Input value={editKelas} onChange={(e) => setEditKelas(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Role Pengguna</Label>
              <Select value={editRole} onValueChange={(v) => setEditRole(v as "admin" | "siswa")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="siswa">Siswa / Pengguna</SelectItem>
                  <SelectItem value="admin">Administrator</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <p className="text-sm font-medium">Status Akun Aktif</p>
                <p className="text-xs text-muted-foreground">Nonaktifkan untuk memblokir akses login pengguna ini.</p>
              </div>
              <Switch checked={editActive} onCheckedChange={setEditActive} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Batal</Button>
            <Button onClick={handleUpdate} disabled={submitting}>Simpan Perubahan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetTarget} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password — {resetTarget?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Password Baru (minimal 6 karakter)</Label>
            <Input type="password" value={resetPassValue} onChange={(e) => setResetPassValue(e.target.value)} placeholder="Masukkan password baru" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>Batal</Button>
            <Button onClick={handleResetPassword} disabled={submitting}>Reset Password</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}