import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { AppSidebar } from "@/components/app-sidebar";
import { supabase } from "@/integrations/supabase/client";
import { currentProfileQueryOptions } from "@/lib/queries";
import { formatPeriodLabel } from "@/lib/accounting";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { data: profile = null } = useQuery(currentProfileQueryOptions());

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-card px-4">
            <div className="flex items-center gap-3">
              <SidebarTrigger />
              <div className="hidden sm:block">
                <p className="text-sm font-semibold leading-none">{profile?.company_name ?? "AKL Accounting System"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {profile ? `${profile.full_name} (@${profile.username})` : "Memuat profil..."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {profile?.active_period && (
                <Badge variant="outline" className="gap-1.5 font-normal">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  Periode: {formatPeriodLabel(profile.active_period)}
                </Badge>
              )}
              {profile && (
                <Badge variant={profile.role === "admin" ? "default" : "secondary"}>
                  {profile.role === "admin" ? "Administrator" : "Siswa"}
                </Badge>
              )}
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}