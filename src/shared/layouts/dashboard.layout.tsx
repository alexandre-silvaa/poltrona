import { Outlet } from "react-router-dom";
import { DemoBanner } from "@/features/demo/components/demo-banner";
import { AppSidebar } from "@/shared/components/app-sidebar/app-sidebar";
import { BrandMark } from "@/shared/components/brand/brand-mark";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/shared/components/ui/sidebar";
import { config } from "@/shared/config/config";
import { isDemo } from "@/shared/demo/demo-mode";

export function DashboardLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />

      {/* min-w-0 impede que tabelas largas estourem a largura do conteúdo. */}
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 bg-sidebar px-2 text-sidebar-foreground md:hidden">
          <SidebarTrigger
            aria-label="Abrir menu"
            className="hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
          />
          <BrandMark className="size-7" />
          <span className="text-lg font-bold">{config.appName}</span>
        </header>

        {isDemo && <DemoBanner />}

        {/* SidebarInset já renderiza <main>; aqui é apenas o container do conteúdo. */}
        <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:px-12 lg:py-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
