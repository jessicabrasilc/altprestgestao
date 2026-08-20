import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const fmt = (v: number | null | undefined, decimals = 2) =>
  v != null ? v.toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : "—";
const fmtR = (v: number | null | undefined) => v != null ? `R$ ${fmt(v)}` : "—";
const fmtP = (v: number | null | undefined) => v != null ? `${fmt(v, 1)}%` : "—";

export default function DashboardMonthly() {
  const { user } = useAuth();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const { data: months = [], isLoading } = trpc.dashboard.monthly.useQuery({ year }, { enabled: !!user });

  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Mensal</h1>
          <p className="text-muted-foreground text-sm mt-1">Visão consolidada do ano por mês</p>
        </div>
        <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v))}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <Card className="border-0 shadow-sm overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="text-left text-xs font-semibold uppercase tracking-wide px-6 py-3.5">Mês</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Receita</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Lucro</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Margem</th>
                <th className="text-center text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Cotações</th>
                <th className="text-center text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Pedidos</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Conversão</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Compras</th>
                <th className="text-center text-xs font-semibold uppercase tracking-wide px-4 py-3.5">Estoque</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={9} className="text-center py-8 text-muted-foreground">Carregando...</td></tr>
              ) : months.map((m, idx) => {
                const isCurrentMonth = m.monthNum === new Date().getMonth() + 1 && year === currentYear;
                const hasData = (m as any).revenue != null;
                return (
                  <tr key={m.monthNum} className={`border-b border-border/30 transition-colors ${isCurrentMonth ? "bg-accent/10 font-semibold" : idx % 2 === 0 ? "bg-white" : "bg-muted/20"} hover:bg-primary/5`}>
                    <td className="px-6 py-3 text-sm font-medium">{m.month}</td>
                    <td className="px-4 py-3 text-right text-sm">{hasData ? fmtR((m as any).revenue) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-right text-sm">{hasData ? <span className={(m as any).profit >= 0 ? "text-green-700" : "text-red-600"}>{fmtR((m as any).profit)}</span> : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-right text-sm">{hasData ? fmtP((m as any).margin) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-center text-sm">{hasData ? (m as any).quotations : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-center text-sm">{hasData ? (m as any).orders : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-right text-sm">{hasData ? fmtP((m as any).conversion) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-right text-sm">{hasData ? fmtR((m as any).purchases) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-center text-sm">{(m as any).stock != null ? (m as any).stock : <span className="text-muted-foreground">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
