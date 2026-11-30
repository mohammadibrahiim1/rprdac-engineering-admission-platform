import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, X, Menu, Home } from "lucide-react";
import { sidebarData } from "@/config/navigationConfig";
import { useAppSelector } from "@/hooks/storeHooks";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavUser } from "@/components/nav-user";
import { cn } from "@/lib/utils";
import logo from "../../src/assets/img/log-rpr.png";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  badgeCounts?: Record<string, string | number>;
}

function useIsPhoneScreen() {
  const [isPhone, setIsPhone] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 767px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (e: MediaQueryListEvent) => setIsPhone(e.matches);
    setIsPhone(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isPhone;
}

export function AppSidebar({
  badgeCounts,
  className,
  ...props
}: AppSidebarProps) {
  const { user: authUser } = useAppSelector((state) => state?.auth);
  const location = useLocation();
  const { state, isMobile, openMobile, setOpenMobile } = useSidebar();
  const isPhoneScreen = useIsPhoneScreen();
  const isPhoneView = isPhoneScreen || isMobile;
  const isExpanded = isPhoneView || state === "expanded";

  const [expandedPanels, setExpandedPanels] = useState<Record<string, boolean>>(
    {},
  );

  const userType = authUser?.userType?.toLowerCase() || "";
  const isAdmin = userType === "admin" || userType === "superadmin";

  const allowedPanels = (authUser?.allowedPanels || []).map((p: string) =>
    p.toLowerCase().trim(),
  );
  const allowedRoutes = (authUser?.allowedRoutes || []).map((r: string) =>
    r.toLowerCase().trim(),
  );

  const user = {
    name: authUser?.userName || "Jordan Davis",
    phone: authUser?.phone || "017653XXXXX",
    avatar: authUser?.profilePicture || "",
    role: authUser?.role || "School administrator",
  };

  useEffect(() => {
    if (!isPhoneView || !openMobile) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMobile(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPhoneView, openMobile, setOpenMobile]);

  const handleNavClick = () => {
    if (isPhoneView) {
      setOpenMobile(false);
    }
  };

  const renderIcon = (
    IconComponent?: React.ElementType | React.ReactNode,
    iconClass = "h-[18px] w-[18px]",
  ) => {
    if (!IconComponent) return null;
    if (React.isValidElement(IconComponent)) return IconComponent;
    const Icon = IconComponent as React.ElementType;
    return <Icon className={iconClass} strokeWidth={1.85} />;
  };

  const isRouteActive = (path?: string) => {
    if (!path || path === "#") return false;
    const currentPath = location?.pathname?.toLowerCase() || "";
    const targetPath = path.toLowerCase();
    if (targetPath === "/") return currentPath === "/";
    return (
      currentPath === targetPath || currentPath.startsWith(`${targetPath}/`)
    );
  };

  const togglePanel = (panelName: string) => {
    setExpandedPanels((prev) => ({ ...prev, [panelName]: !prev[panelName] }));
  };

  const hasPanelAccess = (item: any) => {
    if (isAdmin) return true;
    const itemTitle = (item.title || item.name || "").toLowerCase().trim();
    const itemKey = (item.routeKey || item.key || "").toLowerCase().trim();

    return allowedPanels.some(
      (panel: string) =>
        panel === itemTitle || panel === itemKey || itemTitle.includes(panel),
    );
  };

  const hasRouteAccess = (sub: any) => {
    if (isAdmin) return true;
    const subKey = (sub.routeKey || sub.key || "").toLowerCase().trim();
    const subUrl = (sub.url || sub.path || "").toLowerCase().trim();
    const subTitle = (sub.title || sub.name || "").toLowerCase().trim();

    return allowedRoutes?.some(
      (route: string) =>
        route === subKey ||
        route === subTitle ||
        subUrl.includes(route) ||
        route.includes(subKey),
    );
  };

  const getBadgeValue = (item: any) => {
    const key = (item.routeKey || item.key || item.title || item.name || "")
      .toLowerCase()
      .trim();
    if (badgeCounts && key in badgeCounts) {
      return badgeCounts[key];
    }
    return item.badge ?? null;
  };

  const SubNavLink = ({ sub }: { sub: any }) => {
    if (!isAdmin && !hasRouteAccess(sub)) return null;
    const active = isRouteActive(sub.url || sub.path);

    return (
      <Link
        to={sub.url || sub.path || "#"}
        onClick={handleNavClick}
        className={cn(
          "relative flex items-center gap-2.5 rounded-xl py-2.5 pl-9 pr-3 text-[13px] transition-all duration-150",
          active
            ? "bg-gradient-to-r from-[#1E3A5F] to-[#162C49] font-semibold text-[#38BDF8] shadow-[0_4px_14px_rgba(2,8,23,0.35)] ring-1 ring-[#38BDF8]/30"
            : "font-medium text-slate-300/85 hover:bg-white/[0.06] hover:text-white",
        )}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full transition-colors",
            active ? "bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" : "bg-slate-500",
          )}
        />
        {sub.icon && (
          <span className="shrink-0">
            {renderIcon(sub.icon, "h-3.5 w-3.5")}
          </span>
        )}
        <span className="truncate">{sub.title || sub.name}</span>
      </Link>
    );
  };

  const renderNavItem = (item: any) => {
    const hasSubItems = Array.isArray(item?.items) && item.items.length > 0;

    const filteredSubItems = hasSubItems
      ? item.items.filter((sub: any) => isAdmin || hasRouteAccess(sub))
      : [];

    const itemHasPanelAccess = hasPanelAccess(item);

    if (!itemHasPanelAccess && filteredSubItems.length === 0) {
      return null;
    }

    const panelKey = item.title || item.name;
    const badge = getBadgeValue(item);

    if (!hasSubItems || filteredSubItems.length === 0) {
      if (!itemHasPanelAccess && !hasRouteAccess(item)) return null;
      const active = isRouteActive(item.url || item.path);

      return (
        <motion.div
          key={panelKey}
          whileHover={{ x: isExpanded && !active ? 2 : 0 }}
          whileTap={{ scale: 0.99 }}
          transition={{ duration: 0.15 }}
        >
          <Link
            to={item.url || item.path || "#"}
            onClick={handleNavClick}
            title={!isExpanded ? panelKey : undefined}
            className={cn(
              "group flex items-center rounded-xl transition-all duration-150",
              isExpanded
                ? "justify-between px-3.5 py-2.5"
                : "justify-center p-2.5",
              active
                ? "bg-gradient-to-r from-[#1E3A5F] to-[#152A47] text-white shadow-[0_6px_18px_rgba(2,8,23,0.4)] ring-1 ring-[#38BDF8]/35"
                : "text-slate-300 hover:bg-white/[0.06] hover:text-white",
            )}
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span
                className={cn(
                  "flex shrink-0 items-center justify-center transition-colors",
                  active
                    ? "text-[#38BDF8]"
                    : "text-slate-400 group-hover:text-white",
                )}
              >
                {renderIcon(item.icon, "h-[18px] w-[18px]")}
              </span>

              {isExpanded && (
                <span
                  className={cn(
                    "truncate text-[13.5px] leading-none tracking-[-0.01em]",
                    active
                      ? "font-semibold text-white"
                      : "font-medium text-slate-200 group-hover:text-white",
                  )}
                >
                  {panelKey}
                </span>
              )}
            </div>

            {isExpanded && badge !== null && badge !== undefined && (
              <span
                className={cn(
                  "ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                  active
                    ? "bg-[#38BDF8]/20 text-[#38BDF8]"
                    : "bg-white/10 text-slate-300",
                )}
              >
                {typeof badge === "number" ? badge.toLocaleString() : badge}
              </span>
            )}
          </Link>
        </motion.div>
      );
    }

    const isChildActive = filteredSubItems.some((sr: any) =>
      isRouteActive(sr.url || sr.path),
    );
    const isCurrentExpanded = expandedPanels[panelKey] ?? isChildActive;

    return (
      <div key={panelKey} className="space-y-1">
        <motion.button
          type="button"
          whileTap={{ scale: 0.99 }}
          onClick={() => togglePanel(panelKey)}
          title={!isExpanded ? panelKey : undefined}
          className={cn(
            "group flex w-full items-center rounded-xl transition-all duration-150",
            isExpanded
              ? "justify-between px-3.5 py-2.5"
              : "justify-center p-2.5",
            isChildActive
              ? "bg-white/[0.08] text-white ring-1 ring-white/10"
              : "text-slate-300 hover:bg-white/[0.06] hover:text-white",
          )}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              className={cn(
                "flex shrink-0 items-center justify-center transition-colors",
                isChildActive
                  ? "text-[#38BDF8]"
                  : "text-slate-400 group-hover:text-white",
              )}
            >
              {renderIcon(item.icon, "h-[18px] w-[18px]")}
            </span>

            {isExpanded && (
              <span className="truncate text-[13.5px] font-medium leading-none tracking-[-0.01em] text-slate-200 group-hover:text-white">
                {panelKey}
              </span>
            )}
          </div>

          {isExpanded && (
            <div className="flex shrink-0 items-center gap-2">
              {badge !== null && badge !== undefined && (
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
                  {typeof badge === "number" ? badge.toLocaleString() : badge}
                </span>
              )}
              <ChevronRight
                className={cn(
                  "h-4 w-4 text-slate-400 transition-transform duration-200 ease-out",
                  isCurrentExpanded && "rotate-90 text-[#38BDF8]",
                )}
              />
            </div>
          )}
        </motion.button>

        <AnimatePresence initial={false}>
          {isCurrentExpanded && isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="mt-1 space-y-1 pb-1">
                {filteredSubItems.map((sub: any) => (
                  <SubNavLink
                    key={sub.routeKey || sub.url || sub.path || sub.title}
                    sub={sub}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const renderNavSection = (items: any[], sectionTitle: string) => {
    const renderedItems = (items || [])
      .map((item) => renderNavItem(item))
      .filter(Boolean);

    if (renderedItems.length === 0) return null;

    return (
      <div className="pt-4 first:pt-0">
        {isExpanded && sectionTitle && (
          <p className="mb-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400/80">
            {sectionTitle}
          </p>
        )}
        <div className="space-y-1">{renderedItems}</div>
      </div>
    );
  };

  const navigationSections = (
    <div className="space-y-2 pb-3">
      {renderNavSection(sidebarData?.navMain || [], "MAIN MENUS")}
      {renderNavSection(sidebarData?.navSecondary || [], "SECONDARY MODULES")}
      {isAdmin &&
        Array.isArray(sidebarData?.projects) &&
        sidebarData.projects.length > 0 &&
        renderNavSection(sidebarData.projects, "CONTROL PANEL & ACCESS")}
      {isAdmin &&
        Array.isArray(sidebarData?.workspaces) &&
        sidebarData.workspaces.length > 0 &&
        renderNavSection(sidebarData.workspaces, "WORKSPACES & ACCESS")}
    </div>
  );

  const quickNavItems = (sidebarData?.navMain || [])
    .filter((item: any) => isAdmin || hasPanelAccess(item))
    .slice(0, 3);

  return (
    <>
      {/* ========== PHONE DEVICE: FIXED BOTTOM BAR + SLIDE-UP SHEET ========== */}
      <div className="md:hidden">
        {/* Fixed Bottom Navigation Dock (Always pinned at bottom of phone screen) */}
        <nav
          aria-label="Phone bottom navigation"
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 50,
          }}
          className="flex w-full items-center justify-around border-t border-[#1E3A5F] bg-[#0B1528] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-white shadow-[0_-8px_24px_rgba(2,8,23,0.45)]"
        >
          <Link
            to="/"
            onClick={() => setOpenMobile(false)}
            className={cn(
              "flex min-w-[60px] flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] font-medium transition-colors",
              isRouteActive("/")
                ? "text-[#38BDF8]"
                : "text-slate-400 hover:text-white",
            )}
          >
            <Home className="h-[19px] w-[19px]" strokeWidth={2} />
            <span>Home</span>
          </Link>

          {quickNavItems.map((item: any) => {
            const label = item.title || item.name;
            const targetUrl =
              item.url ||
              item.path ||
              item.items?.[0]?.url ||
              item.items?.[0]?.path ||
              "#";
            const active =
              isRouteActive(targetUrl) ||
              (Array.isArray(item.items) &&
                item.items.some((s: any) => isRouteActive(s.url || s.path)));

            return (
              <Link
                key={label}
                to={targetUrl}
                onClick={() => setOpenMobile(false)}
                className={cn(
                  "flex min-w-[60px] max-w-[82px] flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] font-medium transition-colors",
                  active ? "text-[#38BDF8]" : "text-slate-400 hover:text-white",
                )}
              >
                {renderIcon(item.icon, "h-[19px] w-[19px]")}
                <span className="w-full truncate text-center">{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setOpenMobile(!openMobile)}
            aria-expanded={openMobile}
            aria-label="Open menu drawer"
            className={cn(
              "flex min-w-[60px] flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10.5px] font-semibold transition-all active:scale-95",
              openMobile
                ? "text-[#38BDF8]"
                : "text-slate-200 hover:text-[#38BDF8]",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-9 items-center justify-center rounded-full transition-colors",
                openMobile
                  ? "bg-[#38BDF8]/20 text-[#38BDF8]"
                  : "bg-white/10 text-white",
              )}
            >
              <Menu className="h-[17px] w-[17px]" strokeWidth={2.2} />
            </span>
            <span>Menu</span>
          </button>
        </nav>

        {/* Bottom-to-Top Facebook-style Menu Sheet */}
        <AnimatePresence>
          {openMobile && (
            <div
              className="fixed inset-0 z-[60] flex flex-col justify-end"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation menu"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setOpenMobile(false)}
                className="fixed inset-0 bg-slate-950/70 backdrop-blur-[2px]"
              />

              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{
                  type: "spring",
                  damping: 32,
                  stiffness: 340,
                  mass: 0.85,
                }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.45 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 90 || info.velocity.y > 450) {
                    setOpenMobile(false);
                  }
                }}
                className="relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-[26px] border-t border-[#1E3A5F] bg-[#0B1528] text-white shadow-[0_-12px_40px_rgba(2,6,23,0.65)]"
              >
                <div className="flex w-full shrink-0 cursor-grab justify-center pt-2.5 pb-1 active:cursor-grabbing">
                  <span className="h-1.5 w-11 rounded-full bg-white/25" />
                </div>

                <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 pt-1.5 pb-3.5">
                  <Link
                    to="/"
                    onClick={handleNavClick}
                    className="flex items-center gap-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
                      <img
                        src={logo}
                        alt="rpr-logo"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-[16px] font-bold leading-tight tracking-tight text-white">
                        rprdac
                      </span>
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#38BDF8]">
                        EDUCATION PORTAL
                      </span>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setOpenMobile(false)}
                    aria-label="Close navigation menu"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 transition-colors hover:bg-white/20 hover:text-white active:scale-95"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/15">
                  {navigationSections}
                </div>

                <div className="shrink-0 border-t border-white/10 bg-[#08101F] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <NavUser user={user} />
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* ========== TABLET & DESKTOP: DARK NAVY SIDEBAR ========== */}
      <Sidebar
        collapsible="icon"
        {...props}
        className={cn(
          "hidden border-r border-[#172846] bg-[#0B1528] text-white shadow-none transition-colors duration-200 md:flex **:data-[slot=sidebar-container]:bg-[#0B1528] **:data-[slot=sidebar-inner]:bg-[#0B1528]",
          className,
        )}
      >
        <SidebarHeader className="bg-[#0B1528] px-4 pt-5 pb-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <Link
                to="/"
                onClick={handleNavClick}
                className={cn(
                  "flex items-center gap-3 rounded-xl transition-opacity hover:opacity-95",
                  !isExpanded && "justify-center",
                )}
              >
                <motion.div
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-[0_4px_14px_rgba(2,8,23,0.4)]"
                >
                  <img
                    src={logo}
                    alt="rpr-logo"
                    className="h-full w-full object-contain"
                  />
                </motion.div>

                {isExpanded && (
                  <div className="flex min-w-0 flex-col text-left">
                    <span className="truncate text-[18px] font-bold leading-tight tracking-tight text-white">
                      rprdac
                    </span>
                    <span className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#38BDF8]">
                      EDUCATION PORTAL
                    </span>
                  </div>
                )}
              </Link>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="bg-[#0B1528] px-3 py-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/15 [&::-webkit-scrollbar-track]:bg-transparent">
          {navigationSections}
        </SidebarContent>

        <SidebarFooter className="gap-3 bg-[#0B1528] px-3 pt-2 pb-4">
          <div className="border-t border-white/10 pt-3">
            <NavUser user={user} />
          </div>
        </SidebarFooter>
      </Sidebar>
    </>
  );
}

export default AppSidebar;
