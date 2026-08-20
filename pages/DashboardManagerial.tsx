import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, ShoppingCart, Package, DollarSign, Target, Users, Lightbulb } from "lucide-react";

const fmt = (v: number | null | undefined, d = 2) => v != null ? v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—";
const fmtR = (v: number | null | undefined) => v != null ? `R$ ${fmt(v)}` : "—";
const fmtP = (v: number | null | undefined) => v != null ? `${fmt(v, 1)}%` : "—";
const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

export default function DashboardManagerial() {
  const { user } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const { data, isLoading } = trpc.dashboard.managerial.useQuery({ year, month }, { enabled: !!user });

  const kpis = data?.kpis;
  const insights = data?.insights;

  const kpiCards = kpis ? [
    { icon: DollarSign, label: "Receita", value: fmtR(kpis.revenue), color: "bg-blue-50 text-blue-700" },
    { icon: TrendingUp, label: "Lucro", value: fmtR(kpis.profit), color: kpis.profit >= 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700" },
    { icon: Target, label: "Margem", value: fmtP(kpis.margin), color: "bg-purple-50 text-purple-700" },
    { icon: ShoppingCart, label: "Cotações", value: String(kpis.quotations), color: "bg-amber-50 text-amber-700" },
    { icon: TrendingUp, label: "Conversão", value: fmtP(kpis.conversion), color: "bg-teal-50 text-teal-700" },
    { icon: Users, label: "Pedidos Ganhos", value: String(kpis.ordersWon), color: "bg-green-50 text-green-700" },
    { icon: Users, label: "Pedidos Perdidos", value: String(kpis.ordersLost), color: "bg-red-50 text-red-700" },
    { icon: DollarSign, label: "Total Comprado", value: fmtR(kpis.totalPurchased), color: "bg-orange-50 text-orange-700" },
    { icon: Package, label: "Estoque Total", value: String(kpis.totalStock), color: "bg-indigo-50 text-indigo-700" },
    { icon: TrendingUp, label: "Crescimento", value: kpis.revenueGrowth != null ? fmtP(kpis.revenueGrowth) : "—", color: "bg-cyan-50 text-cyan-700" },
  ] : [];

  const insightQuestions = insights ? [
    { q: "O que melhorou em relação ao mês anterior?", a: insights.improved },
    { q: "Onde perdemos mais oportunidades?", a: insights.lostOpportunities },
    { q: "Qual comprador teve a melhor performance e por quê?", a: insights.bestBuyer },
    { q: "Quais fornecedores merecem maior volume de compras?", a: insights.suppliersToExpand },
    { q: "Quais fornecedores precisam ser substituídos ou renegociados?", a: insights.suppliersToReplace },
    { q: "Quais ações serão executadas no próximo mês?", a: insights.nextMonthActions },
  ] : [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Gerencial</h1>
          <p className="text-muted-foreground text-sm mt-1">KPIs estratégicos e insights do período</p>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {isLoading ? (
          Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)
        ) : kpiCards.map((k) => (
          <Card key={k.label} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className={`w-8 h-8 rounded-lg ${k.color} flex items-center justify-center mb-2`}>
                <k.icon className="w-4 h-4" />
              </div>
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <p className="text-lg font-bold mt-0.5">{k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Insights */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-accent" />
            Insights do Mês — {MONTHS[month - 1]} {year}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="text-center text-muted-foreground py-4">Carregando insights...</div>
          ) : insightQuestions.map((item, i) => (
            <div key={i} className="border border-border/50 rounded-lg p-4">
              <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-1.5">{item.q}</p>
              <p className="text-sm text-foreground leading-relaxed">{item.a}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

