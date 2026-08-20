import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { Activity, Boxes, ChevronLeft, Layers3, LayoutDashboard, LogOut, Package, Tags } from "lucide-react";
import { useLocation } from "wouter";

type StockWorkspaceProps = {
  children: React.ReactNode;
};

const stockNavigation = [
  { label: "Painel de Estoque", path: "/painel-estoque", icon: LayoutDashboard },
  { label: "Produtos", path: "/estoque", icon: Package },
  { label: "Lotes", path: "/estoque/lotes", icon: Layers3 },
  { label: "Movimentações", path: "/estoque/movimentacoes", icon: Activity },
  { label: "Categorias", path: "/estoque/categorias", icon: Tags },
];

export default function StockWorkspace({ children }: StockWorkspaceProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();

  function isActive(path: string) {
    if (path === "/estoque") return location === path;
    return location === path || location.startsWith(`${path}/`);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#01071b] text-white shadow-sm">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setLocation("/painel-estoque")}
            className="flex shrink-0 items-center gap-3 rounded-lg px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a84e]"
            aria-label="Ir para o painel de estoque"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#d4a84e] text-[#01071b]">
              <Boxes className="h-5 w-5" />
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-semibold">ALTPREST</span>
              <span className="block text-xs text-slate-300">Gestão de Estoque</span>
            </span>
          </button>

          <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-2" aria-label="Navegação do estoque">
            {stockNavigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => setLocation(item.path)}
                  className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a84e] ${
                    active
                      ? "bg-[#d4a84e] text-[#01071b]"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {user?.role === "admin" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/")}
                className="hidden text-slate-200 hover:bg-white/10 hover:text-white lg:flex"
              >
                <ChevronLeft className="mr-1 h-4 w-4" /> Área comercial
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => { void logout().catch(() => undefined); }}
              className="text-slate-200 hover:bg-white/10 hover:text-white"
              title="Sair do sistema"
              aria-label="Sair do sistema"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px]">{children}</main>
    </div>
  );
}
