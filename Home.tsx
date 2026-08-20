import { useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShoppingCart, Package, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";
import { BarChart2, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STATUS_COLORS: Record<string, string> = {
  pendente: "bg-yellow-100 text-yellow-800",
  aprovado: "bg-blue-100 text-blue-800",
  a_pagar: "bg-orange-100 text-orange-800",
  faturado: "bg-purple-100 text-purple-800",
  finalizado: "bg-green-100 text-green-800",
  rejeitado: "bg-red-100 text-red-800",
};

const STATUS_LABELS: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  a_pagar: "A Pagar",
  faturado: "Faturado",
  finalizado: "Finalizado",
  rejeitado: "Rejeitado",
};

export default function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Redirecionar estoquistas para o painel específico
  useEffect(() => {
    if (user?.role === "estoquista") {
      setLocation("/painel-estoque");
    }
  }, [user?.role, setLocation]);

  const { data: ocs } = trpc.purchaseOrders.list.useQuery({ limit: 5 }, { enabled: !!user });
  const { data: alerts } = trpc.products.alerts.useQuery(undefined, { enabled: !!user });
  const { data: products } = trpc.products.list.useQuery(undefined, { enabled: !!user });

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const { data: monthly } = trpc.dashboard.monthly.useQuery({ year }, { enabled: !!user });
  const { data: topProducts } = trpc.stock.topMovedProducts.useQuery({ limit: 10 }, { enabled: !!user });
  type MonthData = { month: string; monthNum: number; revenue?: number; profit?: number; margin?: number; quotations?: number; orders?: number; conversion?: number; purchases?: number; stock?: number | null };
  const currentMonth = monthly?.find((m) => m.monthNum === month) as MonthData | undefined;

  const totalProducts = products?.length ?? 0;
  const lowStockCount = alerts?.lowStock.length ?? 0;
  const expiringCount = (alerts?.expiring1m?.length ?? 0) + (alerts?.expiring2m?.length ?? 0) + (alerts?.expiring6m?.length ?? 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Painel Principal</h1>
        <p className="text-muted-foreground mt-1">Bem-vindo, {user?.name ?? "usuário"}. Aqui está o resumo do sistema.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Receita do Mês</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {currentMonth?.revenue != null ? `R$ ${currentMonth.revenue.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Cotações do Mês</p>
                <p className="text-2xl font-bold text-foreground mt-1">{currentMonth?.quotations ?? 0}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-accent-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Produtos Ativos</p>
                <p className="text-2xl font-bold text-foreground mt-1">{totalProducts}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <Package className="w-5 h-5 text-green-700" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Alertas de Estoque</p>
                <p className="text-2xl font-bold text-foreground mt-1">{lowStockCount + expiringCount}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowStockCount + expiringCount > 0 ? "bg-red-100" : "bg-green-100"}`}>
                {lowStockCount + expiringCount > 0
                  ? <AlertTriangle className="w-5 h-5 text-red-600" />
                  : <CheckCircle className="w-5 h-5 text-green-600" />
                }
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent OCs */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Últimas Ordens de Compra</CardTitle>
              <Link href="/compras">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver todas</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {!ocs || ocs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma OC cadastrada.</p>
            ) : (
              <div className="space-y-3">
                {ocs.slice(0, 5).map((oc) => (
                  <div key={oc.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{oc.ocNumber}</p>
                      <p className="text-xs text-muted-foreground">{oc.clientName ?? "Sem cliente"} · {oc.buyerName}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[oc.status]}`}>
                        {STATUS_LABELS[oc.status]}
                      </span>
                      <span className="text-sm font-semibold text-foreground">
                        R$ {parseFloat(oc.saleValue).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alerts */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Alertas de Estoque</CardTitle>
              <Link href="/estoque">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver estoque</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {lowStockCount === 0 && expiringCount === 0 ? (
              <div className="flex items-center gap-2 text-green-700 py-4">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm">Nenhum alerta no momento.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {alerts?.lowStock.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-orange-500" />
                      <span className="text-sm">{p.name}</span>
                    </div>
                    <span className="text-xs text-orange-600 font-medium">Estoque baixo: {p.currentStock}</span>
                  </div>
                ))}
                {(alerts?.expiring1m ?? []).slice(0, 4).map((item: { batch: { id: number; expiryDate: string }; productName: string }) => (
                  <div key={item.batch.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-red-500" />
                      <span className="text-sm">{item.productName}</span>
                    </div>
                    <span className="text-xs text-red-600 font-medium">Vence: {item.batch.expiryDate}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Ranking dos produtos mais movimentados */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-primary" />
              <CardTitle className="text-base font-semibold">Top 10 Produtos Mais Movimentados</CardTitle>
            </div>
            <Link href="/estoque/movimentacoes">
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver movimentações</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!topProducts || topProducts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhuma movimentação registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/20">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3 w-10">#</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Produto</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Entradas</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Saídas</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Nº Movim.</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Vol. Total</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p, idx) => {
                    const maxQty = Number(topProducts[0]?.totalQty ?? 1);
                    const pct = Math.round((Number(p.totalQty) / maxQty) * 100);
                    return (
                      <tr key={p.productId} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                        <td className="px-6 py-3">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${idx === 0 ? "bg-yellow-100 text-yellow-700" : idx === 1 ? "bg-gray-100 text-gray-600" : idx === 2 ? "bg-orange-100 text-orange-700" : "bg-muted text-muted-foreground"}`}>
                            {idx + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <p className="text-sm font-medium truncate max-w-xs">{p.productName}</p>
                            <div className="mt-1 h-1.5 w-full max-w-xs bg-muted rounded-full overflow-hidden">
                              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium justify-end">
                            <ArrowUpCircle className="w-3 h-3" />{Number(p.totalIn).toLocaleString("pt-BR")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 text-xs text-red-600 font-medium justify-end">
                            <ArrowDownCircle className="w-3 h-3" />{Number(p.totalOut).toLocaleString("pt-BR")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-muted-foreground">{Number(p.totalMovements).toLocaleString("pt-BR")}</td>
                        <td className="px-6 py-3 text-right text-sm font-semibold">{Number(p.totalQty).toLocaleString("pt-BR")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
