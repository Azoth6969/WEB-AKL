import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  BookOpen,
  FileSpreadsheet,
  TrendingUp,
  Scale,
  ClipboardCheck,
  Users,
  Settings,
  LogOut,
  Landmark,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import type { CurrentUserProfile } from "@/lib/queries";

const MAIN_MENU = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Jurnal Umum", url: "/jurnal-umum", icon: BookOpen },
  { title: "Jurnal Penyesuaian", url: "/jurnal-penyesuaian", icon: FileSpreadsheet },
  { title: "Jurnal Perubahan Modal", url: "/perubahan-modal", icon: TrendingUp },
  { title: "Neraca Saldo", url: "/neraca-saldo", icon: Scale },
  { title: "Neraca Saldo Penutupan", url: "/neraca-saldo-penutupan", icon: ClipboardCheck },
] as const;

export function AppSidebar({ profile }: { profile: CurrentUserProfile | null }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentPath = useRouterState({ select: (s) => s.location.pathname });

  async function handleLogout() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success("Berhasil keluar dari sistem.");
    navigate({ to: "/auth", replace: true });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <Landmark className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
                AKL Accounting
              </p>
              <p className="truncate text-xs text-sidebar-foreground/65">
                Sistem Akuntansi SMK
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Siklus Akuntansi</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {MAIN_MENU.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={currentPath === item.url} tooltip={item.title}>
                    <Link to={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Sistem</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {profile?.role === "admin" && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={currentPath === "/manajemen-akun"} tooltip="Manajemen Akun">
                    <Link to="/manajemen-akun">
                      <Users className="h-4 w-4" />
                      <span>Manajemen Akun</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={currentPath === "/pengaturan"} tooltip="Pengaturan">
                  <Link to="/pengaturan">
                    <Settings className="h-4 w-4" />
                    <span>Pengaturan</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleLogout} tooltip="Logout">
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}