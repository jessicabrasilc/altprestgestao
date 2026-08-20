import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Pencil, Trash2, ShoppingCart, Info, FileDown } from "lucide-react";
import { generateOcPDF } from "@/lib/generatePdf";
import { Link } from "wouter";
import { useMemo } from "react";
import { toast } from "sonner";

const STATUS_COLORS: Record<string, string> = {
  pendente: "bg-yellow-100 text-yellow-800 border-yellow-200",
  aprovado: "bg-blue-100 text-blue-800 border-blue-200",
  a_pagar: "bg-orange-100 text-orange-800 border-orange-200",
  faturado: "bg-purple-100 text-purple-800 border-purple-200",
  finalizado: "bg-green-100 text-green-800 border-green-200",
  rejeitado: "bg-red-100 text-red-800 border-red-200",
};

const STATUS_LABELS: Record<string, string> = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  a_pagar: "A Pagar",
  faturado: "Faturado",
  finalizado: "Finalizado",
  rejeitado: "Rejeitado",
};

export default function PurchaseOrders() {
  const { user } = useAuth();
  const [showGuide, setShowGuide] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("__all__");
  const [filterBuyer, setFilterBuyer] = useState("__all__");
  const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const nowOC = new Date();
  const [selectedYear, setSelectedYear] = useState(nowOC.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(nowOC.getMonth());

  async function handleExportOcPDF(ocId: number) {
    try {
      const oc = await utils.purchaseOrders.get.fetch({ id: ocId });
      if (!oc) { toast.error("OC não encontrada."); return; }
      await generateOcPDF({
        ocNumber: oc.ocNumber,
        status: oc.status,
        buyerName: oc.buyerName,
        clientName: oc.clientName ?? undefined,
        clientCnpj: oc.clientCnpj ?? undefined,
        clientEmail: oc.clientEmail ?? undefined,
        clientPhone: oc.clientPhone ?? undefined,
        clientAddress: oc.clientAddress ?? undefined,
        supplierName: oc.supplierName ?? undefined,
        paymentMethod: oc.paymentMethod ?? undefined,
        deliveryDate: oc.deliveryDate ?? undefined,
        notes: oc.notes ?? undefined,
        items: (oc.items ?? []).map((it: any) => ({
          productName: it.productName,
          quantity: it.quantity,
          unitCostPrice: it.unitCostPrice,
          unitSalePrice: it.unitSalePrice,
          totalCostPrice: it.totalCostPrice,
          totalSalePrice: it.totalSalePrice,
        })),
        totalCost: parseFloat(oc.purchaseValue ?? "0"),
        totalSale: parseFloat(oc.saleValue ?? "0"),
      });
      toast.success(`PDF da ${oc.ocNumber} gerado!`);
    } catch (e) {
      console.error(e);
      toast.error("Erro ao gerar PDF da OC.");
    }
  }

  const utils = trpc.useUtils();
  const { data: ocs = [], isLoading } = trpc.purchaseOrders.list.useQuery(undefined, { enabled: !!user });
  const updateStatus = trpc.purchaseOrders.updateStatus.useMutation({ onSuccess: () => { utils.purchaseOrders.list.invalidate(); toast.success("Status atualizado!"); }});
  const remove = trpc.purchaseOrders.delete.useMutation({ onSuccess: () => { utils.purchaseOrders.list.invalidate(); toast.success("OC removida!"); }});

  const monthFiltered = useMemo(() => ocs.filter((oc) => {
    const d = new Date(oc.createdAt);
    return d.getFullYear() === selectedYear && d.getMonth() === selectedMonth;
  }), [ocs, selectedYear, selectedMonth]);
  const monthsWithData = useMemo(() => {
    const s = new Set<number>();
    ocs.forEach((oc) => { const d = new Date(oc.createdAt); if (d.getFullYear() === selectedYear) s.add(d.getMonth()); });
    return s;
  }, [ocs, selectedYear]);
  const filtered = monthFiltered.filter((oc) => {
    if (filterStatus !== "__all__" && oc.status !== filterStatus) return false;
    if (filterBuyer !== "__all__" && oc.buyerName !== filterBuyer) return false;
    if (search) { const s = search.toLowerCase(); return oc.ocNumber.toLowerCase().includes(s) || (oc.clientName ?? "").toLowerCase().includes(s) || (oc.supplierName ?? "").toLowerCase().includes(s); }
    return true;
  });

  const totalSale = filtered.reduce((s, oc) => s + parseFloat(oc.saleValue ?? "0"), 0);
  const totalCost = filtered.reduce((s, oc) => s + parseFloat(oc.purchaseValue ?? "0"), 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Ordens de Compra</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie todas as cotações e pedidos</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowGuide((v) => !v)}>
            <Info className="w-4 h-4" />Como funciona
          </Button>
          <Link href="/compras/nova">
            <Button className="gap-2"><Plus className="w-4 h-4" />Nova OC</Button>
          </Link>
        </div>
      </div>

      {/* Status flow guide */}
      {showGuide && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 space-y-3">
          <p className="text-sm font-semibold text-primary">Como os status alimentam os indicadores dos Dashboards</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Fluxo de uma cotação</p>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-yellow-400 shrink-0" />
                <div><span className="font-medium">Pendente</span> — cotação recebida do cliente, ainda não respondida. Conta como <em>Cotação Recebida</em>.</div>
              </div>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                <div><span className="font-medium">Aprovado</span> — proposta enviada ao cliente e aceita. Conta como <em>Proposta Respondida</em>.</div>
              </div>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-orange-400 shrink-0" />
                <div><span className="font-medium">A Pagar</span> — pedido confirmado, aguardando pagamento. Conta como <em>Pedido Ganho</em>.</div>
              </div>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-purple-400 shrink-0" />
                <div><span className="font-medium">Faturado</span> — nota fiscal emitida. Conta como <em>Pedido Ganho</em> e entra na <em>Receita</em>.</div>
              </div>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-green-500 shrink-0" />
                <div><span className="font-medium">Finalizado</span> — entregue e concluído. Conta como <em>Pedido Ganho</em> e entra na <em>Receita</em>.</div>
              </div>
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 w-2 h-2 rounded-full bg-red-400 shrink-0" />
                <div><span className="font-medium">Rejeitado</span> — cliente não aceitou ou perdemos para concorrente. Conta como <em>Pedido Perdido</em>.</div>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">O que cada indicador mede</p>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p><span className="font-semibold text-foreground">Cotações Recebidas</span> = total de OCs criadas no mês (qualquer status)</p>
                <p><span className="font-semibold text-foreground">Propostas Respondidas</span> = OCs com status Aprovado, A Pagar, Faturado ou Finalizado</p>
                <p><span className="font-semibold text-foreground">Pedidos Ganhos</span> = OCs com status A Pagar, Faturado ou Finalizado</p>
                <p><span className="font-semibold text-foreground">Pedidos Perdidos</span> = OCs com status Rejeitado</p>
                <p><span className="font-semibold text-foreground">Taxa de Conversão</span> = Pedidos Ganhos ÷ Cotações Recebidas × 100</p>
                <p><span className="font-semibold text-foreground">Receita</span> = soma do Valor de Venda das OCs Faturadas + Finalizadas</p>
                <p><span className="font-semibold text-foreground">Lucro</span> = Receita − Valor de Compra das OCs Faturadas + Finalizadas</p>
                <p><span className="font-semibold text-foreground">Ticket Médio</span> = Receita ÷ Pedidos Ganhos</p>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground border-t pt-3">
            <strong>Resumo prático:</strong> Crie uma OC assim que receber uma cotação (status <em>Pendente</em>). Conforme o negócio avança, atualize o status diretamente na tabela abaixo — os dashboards se atualizam automaticamente.
          </p>
        </div>
      )}

      {/* Abas mensais */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Ano:</span>
          {[nowOC.getFullYear() - 1, nowOC.getFullYear(), nowOC.getFullYear() + 1].map((y) => (
            <button key={y} onClick={() => setSelectedYear(y)} className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${selectedYear === y ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>{y}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MONTHS.map((m, i) => {
            const isActive = selectedMonth === i;
            const hasData = monthsWithData.has(i);
            return (
              <button key={i} onClick={() => setSelectedMonth(i)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${isActive ? "bg-primary text-primary-foreground border-primary shadow-sm" : hasData ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20" : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"}`}>
                {m.substring(0, 3)}{hasData && !isActive && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-primary inline-block align-middle" />}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">Exibindo OCs de <strong>{MONTHS[selectedMonth]} {selectedYear}</strong> — {monthFiltered.length} registro{monthFiltered.length !== 1 ? "s" : ""}</p>
      </div>
      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total de OCs</p>
            <p className="text-2xl font-bold mt-1">{filtered.length}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Valor de Venda</p>
            <p className="text-2xl font-bold mt-1">R$ {totalSale.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Valor de Compra</p>
            <p className="text-2xl font-bold mt-1">R$ {totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar OC, cliente, fornecedor..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos os status</SelectItem>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterBuyer} onValueChange={setFilterBuyer}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Comprador" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos</SelectItem>
            <SelectItem value="Kagila">Kagila</SelectItem>
            <SelectItem value="Virgílio">Virgílio</SelectItem>
            <SelectItem value="Andressa">Andressa</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <ShoppingCart className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p>Nenhuma OC encontrada.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/50 bg-muted/20">
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-6 py-3">OC</th>
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Status</th>
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Cliente</th>
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Fornecedor</th>
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Comprador</th>
                  <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Venda</th>
                  <th className="text-right text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Compra</th>
                  <th className="text-left text-xs font-medium text-muted-foreground uppercase tracking-wide px-4 py-3">Entrega</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((oc) => (
                  <tr key={oc.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                    <td className="px-6 py-3">
                      <p className="font-mono text-sm font-semibold text-primary">{oc.ocNumber}</p>
                      <p className="text-xs text-muted-foreground">{new Date(oc.createdAt).toLocaleDateString("pt-BR")}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Select value={oc.status} onValueChange={(v) => updateStatus.mutate({ id: oc.id, status: v as any })}>
                        <SelectTrigger className={`h-7 text-xs border px-2 w-32 ${STATUS_COLORS[oc.status]}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-sm">{oc.clientName ?? <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-sm">{oc.supplierName ?? <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3 text-sm font-medium">{oc.buyerName}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold">R$ {parseFloat(oc.saleValue).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-right text-sm text-muted-foreground">R$ {parseFloat(oc.purchaseValue).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{oc.deliveryDate ?? "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <Link href={`/compras/${oc.id}/editar`}>
                          <Button variant="ghost" size="icon" className="h-7 w-7"><Pencil className="w-3.5 h-3.5" /></Button>
                        </Link>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => { if (confirm("Remover esta OC?")) remove.mutate({ id: oc.id }); }}><Trash2 className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title="Exportar PDF" onClick={() => handleExportOcPDF(oc.id)}><FileDown className="w-3.5 h-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
