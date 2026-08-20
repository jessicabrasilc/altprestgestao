import React, { useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Package, AlertTriangle, ArrowUpCircle, ArrowDownCircle,
  CheckCircle, TrendingDown, Clock, Activity, FileDown
} from "lucide-react";
import { generateExpiryPDF, ExpiryItem } from "@/lib/generatePdf";
import { toast } from "sonner";

function ExpiryBadge({ date }: { date: string }) {
  const now = new Date();
  const d1m = new Date(now); d1m.setMonth(d1m.getMonth() + 1);
  const d2m = new Date(now); d2m.setMonth(d2m.getMonth() + 2);
  if (date <= now.toISOString().split("T")[0])
    return <span className="text-xs font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">Vencido</span>;
  if (date <= d1m.toISOString().split("T")[0])
    return <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">Vence em &lt;30d</span>;
  if (date <= d2m.toISOString().split("T")[0])
    return <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">Vence em &lt;60d</span>;
  return <span className="text-xs font-medium text-yellow-700 bg-yellow-50 px-2 py-0.5 rounded-full">Vence em &lt;6m</span>;
}

export default function StockHome() {
  const { user } = useAuth();
  const { data: alerts } = trpc.products.alerts.useQuery(undefined, { enabled: !!user });
  const { data: products = [] } = trpc.products.list.useQuery(undefined, { enabled: !!user });
  const { data: movements = [] } = trpc.stock.listMovements.useQuery({ limit: 20 }, { enabled: !!user });

  const totalProducts = products.length;
  const zeroStock = products.filter((p) => p.currentStock === 0).length;
  const lowStockCount = alerts?.lowStock.length ?? 0;
  const count1m = alerts?.expiring1m?.length ?? 0;
  const count2m = alerts?.expiring2m?.length ?? 0;
  const count6m = alerts?.expiring6m?.length ?? 0;
  const expiredCount = alerts?.expired?.length ?? 0;
  const totalAlerts = lowStockCount + count1m + count2m + count6m + expiredCount;

  // Juntar todos os alertas de vencimento em uma lista única ordenada por urgência
  const allExpiryAlerts = useMemo(() => {
    const items: { productName: string; batchId: number; expiryDate: string; urgency: number }[] = [];
    (alerts?.expired ?? []).forEach((i) => items.push({ productName: i.productName, batchId: i.batch.id, expiryDate: i.batch.expiryDate, urgency: 0 }));
    (alerts?.expiring1m ?? []).forEach((i) => items.push({ productName: i.productName, batchId: i.batch.id, expiryDate: i.batch.expiryDate, urgency: 1 }));
    (alerts?.expiring2m ?? []).forEach((i) => items.push({ productName: i.productName, batchId: i.batch.id, expiryDate: i.batch.expiryDate, urgency: 2 }));
    (alerts?.expiring6m ?? []).forEach((i) => items.push({ productName: i.productName, batchId: i.batch.id, expiryDate: i.batch.expiryDate, urgency: 3 }));
    return items.sort((a, b) => a.urgency - b.urgency || a.expiryDate.localeCompare(b.expiryDate));
  }, [alerts]);

  const urgencyKey = ["expired", "1m", "2m", "6m"] as const;

  async function handleExportExpiryPDF() {
    if (allExpiryAlerts.length === 0) {
      toast.info("Não há alertas de vencimento para exportar.");
      return;
    }
    try {
      toast.loading("Gerando PDF...", { id: "expiry-pdf" });
      const pdfItems: ExpiryItem[] = allExpiryAlerts.map((item) => ({
        productName: item.productName,
        expiryDate: item.expiryDate
          ? new Date(item.expiryDate + "T12:00:00").toLocaleDateString("pt-BR")
          : "—",
        urgency: urgencyKey[item.urgency] ?? "6m",
      }));
      await generateExpiryPDF(pdfItems);
      toast.success("PDF gerado com sucesso!", { id: "expiry-pdf" });
    } catch {
      toast.error("Erro ao gerar PDF.", { id: "expiry-pdf" });
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground">Painel do Estoquista</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Olá, {user?.name?.split(" ")[0] ?? "usuário"}. Aqui está o resumo do estoque.
          </p>
        </div>
        <Button
          variant="outline"
          className="w-full gap-2 sm:w-auto"
          onClick={handleExportExpiryPDF}
          disabled={allExpiryAlerts.length === 0}
        >
          <FileDown className="w-4 h-4" />
          Exportar Vencimentos PDF
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Produtos Ativos</p>
                <p className="text-2xl font-bold mt-1">{totalProducts}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Package className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border-0 shadow-sm ${totalAlerts > 0 ? "bg-red-50" : "bg-green-50"}`}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs font-medium uppercase tracking-wide ${totalAlerts > 0 ? "text-red-700" : "text-green-700"}`}>Alertas Ativos</p>
                <p className={`text-2xl font-bold mt-1 ${totalAlerts > 0 ? "text-red-600" : "text-green-600"}`}>{totalAlerts}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${totalAlerts > 0 ? "bg-red-100" : "bg-green-100"}`}>
                {totalAlerts > 0
                  ? <AlertTriangle className="w-5 h-5 text-red-600" />
                  : <CheckCircle className="w-5 h-5 text-green-600" />
                }
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border-0 shadow-sm ${zeroStock > 0 ? "bg-red-50" : ""}`}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs font-medium uppercase tracking-wide ${zeroStock > 0 ? "text-red-700" : "text-muted-foreground"}`}>Estoque Zerado</p>
                <p className={`text-2xl font-bold mt-1 ${zeroStock > 0 ? "text-red-600" : ""}`}>{zeroStock}</p>
                <p className="text-xs text-muted-foreground mt-0.5">produtos sem estoque</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${zeroStock > 0 ? "bg-red-100" : "bg-muted/30"}`}>
                <TrendingDown className={`w-5 h-5 ${zeroStock > 0 ? "text-red-600" : "text-muted-foreground"}`} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={`border-0 shadow-sm ${lowStockCount > 0 ? "bg-orange-50" : ""}`}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs font-medium uppercase tracking-wide ${lowStockCount > 0 ? "text-orange-700" : "text-muted-foreground"}`}>Estoque Baixo</p>
                <p className={`text-2xl font-bold mt-1 ${lowStockCount > 0 ? "text-orange-600" : ""}`}>{lowStockCount}</p>
                <p className="text-xs text-muted-foreground mt-0.5">abaixo do mínimo</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowStockCount > 0 ? "bg-orange-100" : "bg-muted/30"}`}>
                <AlertTriangle className={`w-5 h-5 ${lowStockCount > 0 ? "text-orange-600" : "text-muted-foreground"}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alertas de Vencimento — 3 níveis */}
      {(count1m > 0 || count2m > 0 || count6m > 0 || expiredCount > 0) && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-red-500" />
            Alertas de Vencimento
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {expiredCount > 0 && (
              <Link href="/estoque/lotes">
                <div className="p-4 rounded-xl border-2 border-red-400 bg-red-50 cursor-pointer hover:border-red-600 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                    <span className="text-xs font-bold text-red-800 uppercase tracking-wide">Vencidos</span>
                  </div>
                  <p className="text-2xl font-bold text-red-700">{expiredCount}</p>
                  <p className="text-xs text-red-600 mt-0.5">lote(s) vencidos</p>
                </div>
              </Link>
            )}
            {count1m > 0 && (
              <Link href="/estoque">
                <div className="p-4 rounded-xl border-2 border-red-300 bg-red-50/70 cursor-pointer hover:border-red-500 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs font-bold text-red-700 uppercase tracking-wide">⚠ Crítico — 1 mês</span>
                  </div>
                  <p className="text-2xl font-bold text-red-600">{count1m}</p>
                  <p className="text-xs text-red-600 mt-0.5">vencem em até 30 dias</p>
                </div>
              </Link>
            )}
            {count2m > 0 && (
              <Link href="/estoque">
                <div className="p-4 rounded-xl border-2 border-orange-300 bg-orange-50/70 cursor-pointer hover:border-orange-500 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                    <span className="text-xs font-bold text-orange-700 uppercase tracking-wide">⚡ Atenção — 2 meses</span>
                  </div>
                  <p className="text-2xl font-bold text-orange-600">{count2m}</p>
                  <p className="text-xs text-orange-600 mt-0.5">vencem em 31–60 dias</p>
                </div>
              </Link>
            )}
            {count6m > 0 && (
              <Link href="/estoque">
                <div className="p-4 rounded-xl border-2 border-yellow-300 bg-yellow-50/70 cursor-pointer hover:border-yellow-500 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                    <span className="text-xs font-bold text-yellow-700 uppercase tracking-wide">📅 Aviso — 6 meses</span>
                  </div>
                  <p className="text-2xl font-bold text-yellow-600">{count6m}</p>
                  <p className="text-xs text-yellow-600 mt-0.5">vencem em 61–180 dias</p>
                </div>
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lista de alertas de vencimento */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" />
                Produtos com Alerta de Validade
              </CardTitle>
              <Link href="/estoque/lotes">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver lotes</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {allExpiryAlerts.length === 0 ? (
              <div className="flex items-center gap-2 text-green-700 py-4">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm">Nenhum produto com alerta de validade.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {allExpiryAlerts.slice(0, 15).map((item) => (
                  <div key={item.batchId} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                    <span className="text-sm font-medium truncate max-w-[60%]">{item.productName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">{item.expiryDate}</span>
                      <ExpiryBadge date={item.expiryDate} />
                    </div>
                  </div>
                ))}
                {allExpiryAlerts.length > 15 && (
                  <p className="text-xs text-muted-foreground text-center pt-2">
                    +{allExpiryAlerts.length - 15} itens — <Link href="/estoque/lotes"><span className="text-primary underline cursor-pointer">ver todos</span></Link>
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Movimentações recentes */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                Movimentações Recentes
              </CardTitle>
              <Link href="/estoque/movimentacoes">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver todas</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {movements.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma movimentação registrada.</p>
            ) : (
              <div className="space-y-2">
                {movements.slice(0, 8).map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {m.type === "in"
                        ? <ArrowUpCircle className="w-4 h-4 text-green-600 shrink-0" />
                        : <ArrowDownCircle className="w-4 h-4 text-red-500 shrink-0" />
                      }
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{m.productName}</p>
                        {m.reason && <p className="text-xs text-muted-foreground truncate">{m.reason}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span className={`text-sm font-bold tabular-nums ${m.type === "in" ? "text-green-700" : "text-red-600"}`}>
                        {m.type === "in" ? "+" : "-"}{m.quantity}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(m.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Estoque baixo */}
      {lowStockCount > 0 && (
        <Card className="border-0 shadow-sm border-orange-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-orange-500" />
                Produtos com Estoque Baixo
              </CardTitle>
              <Link href="/estoque">
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground">Ver estoque</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {alerts?.lowStock.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-sm font-medium">{p.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{p.unit}</span>
                    <span className={`text-sm font-bold tabular-nums ${p.currentStock === 0 ? "text-red-600" : "text-orange-600"}`}>
                      {p.currentStock}
                    </span>
                    {p.currentStock === 0
                      ? <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-semibold">Zerado</span>
                      : <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-semibold">Baixo</span>
                    }
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
