import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import { useState } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { hasRoleAccess, ROUTE_ACCESS, type SystemRole } from "./lib/accessControl";
import DashboardLayout from "./components/DashboardLayout";
import StockWorkspace from "./components/StockWorkspace";
import { useAuth } from "./_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Pages
import PurchaseOrders from "./pages/PurchaseOrders";
import PurchaseOrderForm from "./pages/PurchaseOrderForm";
import Quotations from "./pages/Quotations";
import Inventory from "./pages/Inventory";
import Batches from "./pages/Batches";
import Movements from "./pages/Movements";
import Clients from "./pages/Clients";
import Suppliers from "./pages/Suppliers";
import DashboardMonthly from "./pages/DashboardMonthly";
import DashboardCommercial from "./pages/DashboardCommercial";
import DashboardManagerial from "./pages/DashboardManagerial";
import Home from "./pages/Home";
import Categories from "./pages/Categories";
import UsersPage from "./pages/Users";
import StockHome from "./pages/StockHome";

function LoginForm() {
  const utils = trpc.useUtils();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <form onSubmit={handleSubmit} className="flex flex-col items-center gap-6 p-8 max-w-sm w-full">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl font-bold text-primary-foreground">A</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">Sistema de Gestão</h1>
          <p className="text-muted-foreground mt-1 text-sm">ALTPREST — Comércio e Representações</p>
        </div>

        <div className="w-full flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
        </div>

        {loginMutation.isError && (
          <p className="text-sm text-destructive w-full text-center">
            {loginMutation.error.message || "Não foi possível entrar. Verifique seus dados."}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? "Entrando..." : "Entrar no Sistema"}
        </Button>
      </form>
    </div>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Carregando...</p>
        </div>
      </div>
    );
  }
  if (!isAuthenticated) {
    return <LoginForm />;
  }
  return <>{children}</>;
}

// Componente que bloqueia acesso a rotas por perfil
function RoleGuard({ roles, children }: { roles: readonly SystemRole[]; children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return null;
  if (!hasRoleAccess(user.role, roles)) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <p className="font-medium">Você não tem permissão para acessar esta página.</p>
      </div>
    );
  }
  return <>{children}</>;
}

function Router() {
  return (
    <AuthGate>
      <Switch>
        <Route path="/painel-estoque">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><StockHome /></StockWorkspace></RoleGuard>}</Route>
        <Route path="/estoque/lotes">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><Batches /></StockWorkspace></RoleGuard>}</Route>
        <Route path="/estoque/movimentacoes">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><Movements /></StockWorkspace></RoleGuard>}</Route>
        <Route path="/estoque/categorias">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><Categories /></StockWorkspace></RoleGuard>}</Route>
        <Route path="/estoque">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><Inventory /></StockWorkspace></RoleGuard>}</Route>
        <Route path="/categorias">{() => <RoleGuard roles={ROUTE_ACCESS.stock}><StockWorkspace><Categories /></StockWorkspace></RoleGuard>}</Route>
        <Route>
          <DashboardLayout>
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/compras/cotacoes">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><Quotations /></RoleGuard>}</Route>
              <Route path="/compras">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><PurchaseOrders /></RoleGuard>}</Route>
              <Route path="/compras/nova">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><PurchaseOrderForm /></RoleGuard>}</Route>
              <Route path="/compras/:id/editar">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><PurchaseOrderForm /></RoleGuard>}</Route>
              <Route path="/clientes">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><Clients /></RoleGuard>}</Route>
              <Route path="/fornecedores">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><Suppliers /></RoleGuard>}</Route>
              <Route path="/dashboard/mensal">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><DashboardMonthly /></RoleGuard>}</Route>
              <Route path="/dashboard/comercial">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><DashboardCommercial /></RoleGuard>}</Route>
              <Route path="/dashboard/gerencial">{() => <RoleGuard roles={ROUTE_ACCESS.commercial}><DashboardManagerial /></RoleGuard>}</Route>
              <Route path="/usuarios">{() => <RoleGuard roles={ROUTE_ACCESS.users}><UsersPage /></RoleGuard>}</Route>
              <Route path="/404" component={NotFound} />
              <Route component={NotFound} />
            </Switch>
          </DashboardLayout>
        </Route>
      </Switch>
    </AuthGate>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
