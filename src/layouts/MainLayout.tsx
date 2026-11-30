import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/app-sidebar";
import AppHeader from "@/components/app-header";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";

const MainLayoutContent: React.FC = () => {
  const location = useLocation();
  const { setOpenMobile } = useSidebar();

  useEffect(() => {
    setOpenMobile(false);
  }, [location.pathname, setOpenMobile]);

  return (
    <div className="relative flex min-h-screen w-full max-w-full overflow-x-clip bg-[#F5F8FB]">
      <AppSidebar />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-200 md:pl-1">
        <header className="sticky top-0 z-30 w-full shrink-0 border-b border-slate-200/70 bg-white/95 backdrop-blur-sm">
          <AppHeader />
        </header>

        <main className="min-w-0 flex-1 pt-1 pb-24 md:pb-0">
          <div className="w-full min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export const MainLayout: React.FC = () => {
  return (
    <SidebarProvider
      defaultOpen={true}
      className="min-h-screen w-full max-w-full"
    >
      <MainLayoutContent />
    </SidebarProvider>
  );
};

export default MainLayout;
