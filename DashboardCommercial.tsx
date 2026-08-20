import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const fmt = (v: number | null | undefined, d = 2) => v != null ? v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
const fmtR = (v: number | null | undefined) => v != null ? `R$ ${fmt(v)}` : "—";
const fmtP = (v: number | null | undefined) => v != null ? `${fmt(v, 1)}%` : "—";

const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

export default function DashboardCommercial() {
  const { user } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const { data, isLoading } = trpc.dashboard.commercial.useQuery({ year, month }, { enabled: !!user });

  const curr = data?.current;
  const prev = data?.previous;

  function Var({ curr, prev }: { curr: number; prev: number }) {
    if (!prev) return <span className="text-muted-foreground text-xs">—</span>;
    const d = curr - prev;
    const pct = prev > 0 ? (d / prev) * 100 : 0;
    if (d > 0) return <span className="text-green-600 text-xs flex items-center gap-0.5"><TrendingUp className="w-3 h-3" />+{fmt(pct, 1)}%</span>;
    if (d < 0) return <span className="text-red-600 text-xs flex items-center gap-0.5"><TrendingDown className="w-3 h-3" />{fmt(pct, 1)}%</span>;
    return <span className="text-muted-foreground text-xs flex items-center gap-0.5"><Minus className="w-3 h-3" />0%</span>;
  }

  const indicators = curr ? [
    { label: "Cotações Recebidas", meta: "—", curr: curr.total, prev: prev?.total ?? 0 },
    { label: "Propostas Respondidas", meta: "—", curr: (curr as any).responded ?? curr.won, prev: (prev as any)?.responded ?? prev?.won ?? 0 },
    { label: "Pedidos Ganhos", meta: "—", curr: curr.won, prev: prev?.won ?? 0 },
    { label: "Pedidos Perdidos", meta: "—", curr: curr.lost, prev: prev?.lost ?? 0 },
    { label: "Taxa de Conversão", meta: "—", curr: curr.conversion, prev: prev?.conversion ?? 0, isPercent: true },
    { label: "Tempo Médio Resposta (h)", meta: "—", curr: curr.avgResponse, prev: prev?.avgResponse ?? 0 },
    { label: "Clientes Novos", meta: "—", curr: curr.newClients, prev: 0 },
    { label: "Clientes Recorrentes", meta: "—", curr: curr.recurringClients, prev: 0 },
    { label: "Ticket Médio", meta: "—", curr: curr.avgTicket, prev: prev?.avgTicket ?? 0, isCurrency: true },
    { label: "Valor Médio da OC", meta: "—", curr: curr.avgOcValue, prev: prev?.avgOcValue ?? 0, isCurrency: true },
  ] : [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Comercial</h1>
          <p className="text-muted-foreground text-sm mt-1">Indicadores de desempenho comercial</p>
        </div>
        <div className="flex gap-2">
          <Select value={String(month)} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i+1} value={String(i+1)}>{m}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>{[now.getFullYear()-1, now.getFullYear()].map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {/* Indicators Table */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-base">Indicadores do Período</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-6 py-3">Indicador</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Meta</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">{MONTHS[month-1]}</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">{MONTHS[month-2] ?? "Mês Ant."}</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Variação</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">Carregando...</td></tr>
              ) : indicators.map((ind) => (
                <tr key={ind.label} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="px-6 py-3 text-sm font-medium">{ind.label}</td>
                  <td className="px-4 py-3 text-center text-sm text-muted-foreground">{ind.meta}</td>
                  <td className="px-4 py-3 text-center text-sm font-semibold">
                    {ind.isCurrency ? fmtR(ind.curr) : ind.isPercent ? fmtP(ind.curr) : fmt(ind.curr, 0)}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-muted-foreground">
                    {ind.isCurrency ? fmtR(ind.prev) : ind.isPercent ? fmtP(ind.prev) : fmt(ind.prev, 0)}
                  </td>
                  <td className="px-4 py-3 text-center"><Var curr={ind.curr} prev={ind.prev} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Buyer Ranking */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-base">Ranking dos Compradores</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-6 py-3">Comprador</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Cotações</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Ganhas</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Perdidas</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Conversão</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Valor Vendido</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Ticket Médio</th>
              </tr>
            </thead>
            <tbody>
              {(data?.buyerRanking ?? []).map((b) => (
                <tr key={b.name} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="px-6 py-3 text-sm font-semibold">{b.name}</td>
                  <td className="px-4 py-3 text-center text-sm">{b.quotations}</td>
                  <td className="px-4 py-3 text-center text-sm text-green-700 font-medium">{b.won}</td>
                  <td className="px-4 py-3 text-center text-sm text-red-600 font-medium">{b.lost}</td>
                  <td className="px-4 py-3 text-center text-sm">{fmtP(b.conversion)}</td>
                  <td className="px-4 py-3 text-right text-sm font-semibold">{fmtR(b.revenue)}</td>
                  <td className="px-4 py-3 text-right text-sm">{fmtR(b.avgTicket)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Supplier Ranking */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-base">Ranking dos Fornecedores</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-6 py-3">Fornecedor</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Valor Comprado</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Nº Pedidos</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Economia</th>
              </tr>
            </thead>
            <tbody>
              {(data?.supplierRanking ?? []).map((s) => (
                <tr key={s.id} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="px-6 py-3 text-sm font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-right text-sm font-semibold">{fmtR(s.total)}</td>
                  <td className="px-4 py-3 text-center text-sm">{s.count}</td>
                  <td className="px-4 py-3 text-right text-sm">{fmtR(s.economy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Products Bought */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-base">Produtos Comprados</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-6 py-3">Produto</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Qtde</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Valor Compra</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Preço Médio Mercado</th>
                <th className="text-center text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Acima/Abaixo</th>
                <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Economia</th>
              </tr>
            </thead>
            <tbody>
              {(data?.productsBought ?? []).map((p) => (
                <tr key={p.productName} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="px-6 py-3 text-sm font-medium">{p.productName}</td>
                  <td className="px-4 py-3 text-center text-sm">{p.quantity}</td>
                  <td className="px-4 py-3 text-right text-sm">{fmtR(p.avgCost)}</td>
                  <td className="px-4 py-3 text-right text-sm">{p.marketAvg ? fmtR(p.marketAvg) : "—"}</td>
                  <td className="px-4 py-3 text-center">
                    {p.marketAvg ? (
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.diff > 5 ? "bg-red-100 text-red-700" : p.diff < -5 ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                        {p.diff > 0 ? "+" : ""}{fmt(p.diff, 1)}%
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-sm">{p.marketAvg ? <span className={p.economy >= 0 ? "text-green-700" : "text-red-600"}>{fmtR(p.economy)}</span> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
