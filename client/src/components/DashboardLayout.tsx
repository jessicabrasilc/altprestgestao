import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import {
  LayoutDashboard, LogOut, PanelLeft, ShoppingCart, Package, Building2, Truck,
  BarChart2, TrendingUp, Briefcase, Layers, Activity, ChevronDown, ChevronRight, Plus, FileText, Users
} from "lucide-react";
import { Tag } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { Button } from "./ui/button";

type NavChild = { icon: React.ElementType; label: string; path: string };
type NavItem = { icon: React.ElementType; label: string; path?: string; children?: NavChild[] };
type NavItemWithRoles = NavItem & { roles?: string[]; children?: (NavChild & { roles?: string[] })[] };

const allMenuItems: NavItemWithRoles[] = [
  { icon: LayoutDashboard, label: "Painel", path: "/", roles: ["admin", "comprador"] },
  { icon: LayoutDashboard, label: "Painel", path: "/painel-estoque", roles: ["estoquista"] },
  {
    icon: ShoppingCart, label: "Compras", roles: ["admin", "comprador"], children: [
      { icon: FileText, label: "Cotações", path: "/compras/cotacoes" },
      { icon: ShoppingCart, label: "Ordens de Compra", path: "/compras" },
      { icon: Plus, label: "Nova OC", path: "/compras/nova" },
    ]
  },
  {
    icon: Package, label: "Estoque", roles: ["admin", "estoquista"], children: [
      { icon: Package, label: "Produtos", path: "/estoque" },
      { icon: Layers, label: "Lotes", path: "/estoque/lotes" },
      { icon: Activity, label: "Movimentações", path: "/estoque/movimentacoes" },
      { icon: Tag, label: "Categorias", path: "/categorias" },
    ]
  },
  { icon: Building2, label: "Clientes", path: "/clientes", roles: ["admin", "comprador"] },
  { icon: Truck, label: "Fornecedores", path: "/fornecedores", roles: ["admin", "comprador"] },
  {
    icon: BarChart2, label: "Dashboards", roles: ["admin", "comprador"], children: [
      { icon: BarChart2, label: "Mensal", path: "/dashboard/mensal" },
      { icon: TrendingUp, label: "Comercial", path: "/dashboard/comercial" },
      { icon: Briefcase, label: "Gerencial", path: "/dashboard/gerencial" },
    ]
  },
  { icon: Users, label: "Usuários", path: "/usuarios", roles: ["admin"] },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

function NavItems({ items, location, setLocation, isCollapsed }: { items: NavItem[]; location: string; setLocation: (p: string) => void; isCollapsed: boolean }) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    items.forEach((item) => {
      if (item.children?.some((c) => location.startsWith(c.path))) {
        init[item.label] = true;
      }
    });
    return init;
  });

  return (
    <>
      {items.map((item) => {
        if (item.path) {
          const isActive = location === item.path;
          return (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                isActive={isActive}
                onClick={() => setLocation(item.path!)}
                tooltip={item.label}
                className="h-9 font-normal text-sidebar-foreground/80 hover:text-sidebar-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-primary"
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        }
        // Group with children
        const isGroupOpen = openGroups[item.label] ?? false;
        const hasActiveChild = item.children?.some((c) => location.startsWith(c.path));
        return (
          <SidebarMenuItem key={item.label}>
            <SidebarMenuButton
              onClick={() => setOpenGroups((prev) => ({ ...prev, [item.label]: !prev[item.label] }))}
              tooltip={item.label}
              className={`h-9 font-normal text-sidebar-foreground/80 hover:text-sidebar-foreground ${hasActiveChild ? "text-sidebar-primary font-medium" : ""}`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {!isCollapsed && (isGroupOpen ? <ChevronDown className="h-3.5 w-3.5 opacity-50" /> : <ChevronRight className="h-3.5 w-3.5 opacity-50" />)}
            </SidebarMenuButton>
            {isGroupOpen && !isCollapsed && (
              <div className="ml-4 mt-0.5 space-y-0.5 border-l border-sidebar-border/50 pl-3">
                {item.children?.map((child) => {
                  const isActive = location === child.path || location.startsWith(child.path + "/");
                  return (
                    <button
                      key={child.path}
                      onClick={() => setLocation(child.path)}
                      className={`flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-md text-sm transition-colors ${isActive ? "bg-sidebar-accent text-sidebar-primary font-medium" : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"}`}
                    >
                      <child.icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{child.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </SidebarMenuItem>
        );
      })}
    </>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      const parsed = saved ? parseInt(saved, 10) : NaN;
      return Number.isFinite(parsed) && parsed >= MIN_WIDTH && parsed <= MAX_WIDTH
        ? parsed
        : DEFAULT_WIDTH;
    } catch {
      return DEFAULT_WIDTH;
    }
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
    } catch {
      // Persistência de preferência é opcional; a navegação não pode falhar por isso.
    }
  }, [sidebarWidth]);

  if (loading) return <DashboardLayoutSkeleton />;

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-6 p-8 max-w-sm w-full">
          <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center">
            <span className="text-xl font-bold text-primary-foreground">D</span>
          </div>
          <div className="text-center">
            <h1 className="text-xl font-bold">Sistema de Gestão</h1>
            <p className="text-sm text-muted-foreground mt-1">Distribuidora de Medicamentos</p>
          </div>
          <Button onClick={() => window.location.reload()} size="lg" className="w-full">Entrar no Sistema</Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}>
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}

function DashboardLayoutContent({ children, setSidebarWidth }: { children: React.ReactNode; setSidebarWidth: (w: number) => void }) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const role = user?.role ?? "user";
  const filteredMenuItems = allMenuItems.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(role);
  }).map((item) => ({
    ...item,
    children: item.children?.filter((c: any) => !c.roles || c.roles.includes(role)),
  }));
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) setIsResizing(false);
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const left = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - left;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" className="border-r-0" disableTransition={isResizing}>
          <SidebarHeader className="h-16 justify-center border-b border-sidebar-border/30">
            <div className="flex items-center gap-3 px-2 w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-sidebar-accent rounded-lg transition-colors focus:outline-none shrink-0"
              >
                <PanelLeft className="h-4 w-4 text-sidebar-foreground/60" />
              </button>
              {!isCollapsed && (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-sidebar-primary-foreground">D</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-sidebar-foreground truncate leading-tight">Distribuidora</p>
                    <p className="text-xs text-sidebar-foreground/50 truncate leading-tight">Medicamentos</p>
                  </div>
                </div>
              )}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 py-2">
            <SidebarMenu className="px-2">
              <NavItems items={filteredMenuItems} location={location} setLocation={setLocation} isCollapsed={isCollapsed} />
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3 border-t border-sidebar-border/30">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sidebar-accent transition-colors w-full text-left focus:outline-none">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className="text-xs font-semibold bg-sidebar-primary text-sidebar-primary-foreground">
                      {user?.name?.charAt(0).toUpperCase() ?? "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium text-sidebar-foreground truncate leading-none">{user?.name ?? "Usuário"}</p>
                    <p className="text-xs text-sidebar-foreground/50 truncate mt-1">{user?.email ?? ""}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sair</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => { if (!isCollapsed) setIsResizing(true); }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="flex border-b h-14 items-center justify-between bg-background/95 px-3 backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg" />
              <span className="text-sm font-medium">Sistema de Gestão</span>
            </div>
          </div>
        )}
        <main className="flex-1 min-h-screen">{children}</main>
      </SidebarInset>
    </>
  );
}
