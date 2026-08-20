import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Pencil, Trash2, Package, AlertTriangle, TrendingDown, CheckCircle, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Link } from "wouter";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FileDown, History, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import { generateInventoryPDF, InventoryPdfItem } from "@/lib/generatePdf";

export default function Inventory() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("__all__");
  const [filterStatus, setFilterStatus] = useState("__all__");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [expandedProduct, setExpandedProduct] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteProductName, setDeleteProductName] = useState<string>("");
  const [historyProduct, setHistoryProduct] = useState<{ id: number; name: string } | null>(null);
  const [form, setForm] = useState({
    name: "", genericName: "", manufacturer: "", unit: "UN",
    minStock: "0", costPrice: "", salePrice: "", marketAvgPrice: "", description: "",
    categoryId: "",
  });

  const utils = trpc.useUtils();
  const { data: products = [], isLoading } = trpc.products.list.useQuery(undefined, { enabled: !!user });
  const { data: alerts } = trpc.products.alerts.useQuery(undefined, { enabled: !!user });
  const { data: categories = [] } = trpc.categories.list.useQuery(undefined, { enabled: !!user });
  const { data: allBatches = [] } = trpc.stock.listBatches.useQuery({}, { enabled: !!user });
  const { data: productMovements = [], isLoading: movLoading } = trpc.stock.listMovements.useQuery(
    { productId: historyProduct?.id, limit: 50 },
    { enabled: !!user && !!historyProduct }
  );

  const create = trpc.products.create.useMutation({
    onSuccess: () => { utils.products.list.invalidate(); setOpen(false); toast.success("Produto criado com sucesso!"); },
    onError: (err) => { toast.error("Erro ao criar produto: " + err.message); },
  });
  const update = trpc.products.update.useMutation({
    onSuccess: () => { utils.products.list.invalidate(); setOpen(false); toast.success("Produto atualizado!"); },
    onError: (err) => { toast.error("Erro ao atualizar: " + err.message); },
  });
  const deleteProduct = trpc.products.delete.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      setDeleteId(null);
      toast.success("Produto excluído com sucesso!");
    },
    onError: (err) => { toast.error("Erro ao excluir: " + err.message); },
  });

  const lowStockIds = useMemo(() => new Set(alerts?.lowStock.map((p) => p.id) ?? []), [alerts]);
  const expiredProductIds = useMemo(() => new Set(alerts?.expired.map((b) => b.batch.productId) ?? []), [alerts]);
  const expiring1mIds = useMemo(() => new Set(alerts?.expiring1m?.map((b) => b.batch.productId) ?? []), [alerts]);
  const expiring2mIds = useMemo(() => new Set(alerts?.expiring2m?.map((b) => b.batch.productId) ?? []), [alerts]);
  const expiring6mIds = useMemo(() => new Set(alerts?.expiring6m?.map((b) => b.batch.productId) ?? []), [alerts]);

  // Agrupar lotes por produto
  const batchesByProduct = useMemo(() => {
    const map = new Map<number, typeof allBatches>();
    allBatches.forEach((b: any) => {
      if (!map.has(b.productId)) map.set(b.productId, []);
      map.get(b.productId)!.push(b);
    });
    return map;
  }, [allBatches]);

  const filtered = useMemo(() => {
    let result = products;
    if (search.trim()) result = result.filter((p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.genericName ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (p.manufacturer ?? "").toLowerCase().includes(search.toLowerCase())
    );
    if (filterCategory !== "__all__") result = result.filter((p) => String(p.categoryId) === filterCategory);
    if (filterStatus === "low") result = result.filter((p) => lowStockIds.has(p.id));
    if (filterStatus === "zero") result = result.filter((p) => p.currentStock === 0);
    if (filterStatus === "expiring1m") result = result.filter((p) => expiring1mIds.has(p.id));
    if (filterStatus === "expiring2m") result = result.filter((p) => expiring2mIds.has(p.id));
    if (filterStatus === "expiring6m") result = result.filter((p) => expiring6mIds.has(p.id));
    if (filterStatus === "expiring") result = result.filter((p) => expiring1mIds.has(p.id) || expiring2mIds.has(p.id) || expiring6mIds.has(p.id));
    if (filterStatus === "expired") result = result.filter((p) => expiredProductIds.has(p.id));
    return result;
  }, [products, search, filterCategory, filterStatus, lowStockIds, expiredProductIds, expiring1mIds, expiring2mIds, expiring6mIds]);

  function getStockBadge(p: typeof products[0]) {
    if (p.currentStock === 0)
      return <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-red-100 text-red-700 border border-red-200 font-semibold"><AlertTriangle className="w-3 h-3" />Zerado</span>;
    if (lowStockIds.has(p.id))
      return <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200 font-semibold"><TrendingDown className="w-3 h-3" />Baixo</span>;
    return <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold"><CheckCircle className="w-3 h-3" />OK</span>;
  }

  function getExpiryColor(expiryDate: string) {
    const now = new Date();
    const d1m = new Date(now); d1m.setMonth(d1m.getMonth() + 1);
    const d2m = new Date(now); d2m.setMonth(d2m.getMonth() + 2);
    if (expiryDate <= now.toISOString().split("T")[0]) return "text-red-700 font-bold";
    if (expiryDate <= d1m.toISOString().split("T")[0]) return "text-red-600 font-semibold";
    if (expiryDate <= d2m.toISOString().split("T")[0]) return "text-orange-600";
    return "text-muted-foreground";
  }

  function openCreate() {
    setEditId(null);
    setForm({ name: "", genericName: "", manufacturer: "", unit: "UN", minStock: "0", costPrice: "", salePrice: "", marketAvgPrice: "", description: "", categoryId: "" });
    setOpen(true);
  }
  function openEdit(p: typeof products[0]) {
    setEditId(p.id);
    setForm({
      name: p.name, genericName: p.genericName ?? "", manufacturer: p.manufacturer ?? "",
      unit: p.unit, minStock: String(p.minStock), costPrice: p.costPrice ?? "",
      salePrice: p.salePrice ?? "", marketAvgPrice: p.marketAvgPrice ?? "", description: "",
      categoryId: p.categoryId ? String(p.categoryId) : "",
    });
    setOpen(true);
  }
  function handleSubmit() {
    if (!form.name.trim()) return toast.error("Nome é obrigatório");
    const payload = {
      name: form.name.trim(),
      genericName: form.genericName || undefined,
      manufacturer: form.manufacturer || undefined,
      unit: form.unit || "UN",
      minStock: parseInt(form.minStock) || 0,
      costPrice: form.costPrice || undefined,
      salePrice: form.salePrice || undefined,
      marketAvgPrice: form.marketAvgPrice || undefined,
      description: form.description || undefined,
      categoryId: form.categoryId ? parseInt(form.categoryId) : undefined,
    };
    if (editId) update.mutate({ id: editId, ...payload });
    else create.mutate(payload);
  }

  const totalProducts = products.length;
  const zeroStock = products.filter((p) => p.currentStock === 0).length;
  const lowStock = products.filter((p) => lowStockIds.has(p.id)).length;
  const totalUnits = products.reduce((s, p) => s + p.currentStock, 0);

  async function handleExportPDF() {
    if (products.length === 0) { toast.info("Nenhum produto para exportar."); return; }
    try {
      toast.loading("Gerando PDF...", { id: "inv-pdf" });
      const items: InventoryPdfItem[] = filtered.map((p) => ({
        name: p.name,
        manufacturer: p.manufacturer,
        categoryName: (p as any).categoryName ?? null,
        unit: p.unit,
        currentStock: p.currentStock,
        minStock: p.minStock,
        status: p.currentStock === 0 ? "critical" : lowStockIds.has(p.id) ? "low" : "ok",
      }));
      await generateInventoryPDF(items);
      toast.success("PDF gerado com sucesso!", { id: "inv-pdf" });
    } catch {
      toast.error("Erro ao gerar PDF.", { id: "inv-pdf" });
    }
  }

  const count1m = alerts?.expiring1m?.length ?? 0;
  const count2m = alerts?.expiring2m?.length ?? 0;
  const count6m = alerts?.expiring6m?.length ?? 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Estoque de Produtos</h1>
          <p className="text-muted-foreground text-sm mt-1">Controle de inventário, lotes e validades</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Link href="/estoque/movimentacoes"><Button variant="outline" size="sm">Movimentações</Button></Link>
          <Link href="/estoque/lotes"><Button variant="outline" size="sm">Lotes</Button></Link>
          <Button variant="outline" size="sm" className="gap-2" onClick={handleExportPDF} disabled={products.length === 0}>
            <FileDown className="w-4 h-4" />Exportar PDF
          </Button>
          <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" />Novo Produto</Button>
        </div>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Produtos</p>
            <p className="text-2xl font-bold">{totalProducts}</p>
            <p className="text-xs text-muted-foreground mt-1">produtos ativos</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total em Estoque</p>
            <p className="text-2xl font-bold">{totalUnits.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground mt-1">unidades totais</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-orange-50">
          <CardContent className="p-4">
            <p className="text-xs text-orange-700 uppercase tracking-wide mb-1">Estoque Baixo</p>
            <p className="text-2xl font-bold text-orange-600">{lowStock}</p>
            <p className="text-xs text-orange-600 mt-1">produto(s) abaixo do mínimo</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-red-50">
          <CardContent className="p-4">
            <p className="text-xs text-red-700 uppercase tracking-wide mb-1">Estoque Zerado</p>
            <p className="text-2xl font-bold text-red-600">{zeroStock}</p>
            <p className="text-xs text-red-600 mt-1">produto(s) sem estoque</p>
          </CardContent>
        </Card>
      </div>

      {/* Alertas de Vencimento — 3 níveis */}
      {(count1m > 0 || count2m > 0 || count6m > 0) && (
        <div className="space-y-2">
          <p className="text-sm font-semibold flex items-center gap-2">⏰ Alertas de Vencimento</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {count1m > 0 && (
              <button onClick={() => setFilterStatus("expiring1m")} className={`text-left p-4 rounded-xl border-2 transition-all ${filterStatus === "expiring1m" ? "border-red-500 bg-red-50" : "border-red-200 bg-red-50/60 hover:border-red-400"}`}>
                <div className="flex items-center gap-2 mb-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" /><span className="text-xs font-bold text-red-700 uppercase tracking-wide">⚠ Crítico — 1 mês</span></div>
                <p className="text-2xl font-bold text-red-600">{count1m}</p>
                <p className="text-xs text-red-600 mt-0.5">lote(s) vencem em até 30 dias</p>
              </button>
            )}
            {count2m > 0 && (
              <button onClick={() => setFilterStatus("expiring2m")} className={`text-left p-4 rounded-xl border-2 transition-all ${filterStatus === "expiring2m" ? "border-orange-500 bg-orange-50" : "border-orange-200 bg-orange-50/60 hover:border-orange-400"}`}>
                <div className="flex items-center gap-2 mb-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /><span className="text-xs font-bold text-orange-700 uppercase tracking-wide">⚡ Atenção — 2 meses</span></div>
                <p className="text-2xl font-bold text-orange-600">{count2m}</p>
                <p className="text-xs text-orange-600 mt-0.5">lote(s) vencem em 31–60 dias</p>
              </button>
            )}
            {count6m > 0 && (
              <button onClick={() => setFilterStatus("expiring6m")} className={`text-left p-4 rounded-xl border-2 transition-all ${filterStatus === "expiring6m" ? "border-yellow-500 bg-yellow-50" : "border-yellow-200 bg-yellow-50/60 hover:border-yellow-400"}`}>
                <div className="flex items-center gap-2 mb-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /><span className="text-xs font-bold text-yellow-700 uppercase tracking-wide">📅 Aviso — 6 meses</span></div>
                <p className="text-2xl font-bold text-yellow-600">{count6m}</p>
                <p className="text-xs text-yellow-600 mt-0.5">lote(s) vencem em 61–180 dias</p>
              </button>
            )}
          </div>
          {(filterStatus === "expiring1m" || filterStatus === "expiring2m" || filterStatus === "expiring6m") && (
            <button onClick={() => setFilterStatus("__all__")} className="text-xs text-primary underline">Limpar filtro de vencimento</button>
          )}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome, genérico ou fabricante..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todas as categorias</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Status estoque" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos os status</SelectItem>
            <SelectItem value="low">Estoque baixo</SelectItem>
            <SelectItem value="zero">Estoque zerado</SelectItem>
            <SelectItem value="expiring">Vencendo em 30d</SelectItem>
            <SelectItem value="expired">Vencidos</SelectItem>
          </SelectContent>
        </Select>
        {(search.trim() || filterCategory !== "__all__" || filterStatus !== "__all__") && (
          <>
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground h-9 shrink-0"
              onClick={() => { setSearch(""); setFilterCategory("__all__"); setFilterStatus("__all__"); }}>
              <X className="w-3.5 h-3.5" />Limpar
            </Button>
            <span className="text-xs text-muted-foreground shrink-0">{filtered.length} produto(s)</span>
          </>
        )}
      </div>

      {/* Tabela */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum produto encontrado</p>
              <p className="text-sm mt-1">Tente ajustar os filtros ou cadastre um novo produto.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/20">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Produto</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Fabricante / Cat.</th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Qtde</th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Status</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Lote / Validade</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Preço Venda</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Preço Mercado</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const productBatches = batchesByProduct.get(p.id) ?? [];
                    const isExpanded = expandedProduct === p.id;
                    const nearestExpiry = productBatches.length > 0
                      ? productBatches.reduce((a: any, b: any) => (a.expiryDate < b.expiryDate ? a : b))
                      : null;
                    return (
                      <React.Fragment key={p.id}>
                        <tr
                          className={`border-b border-border/30 hover:bg-muted/30 transition-colors cursor-pointer ${isExpanded ? "bg-primary/5" : ""}`}
                          onClick={() => setExpandedProduct(isExpanded ? null : p.id)}
                        >
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-2">
                              {productBatches.length > 0
                                ? (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-primary shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />)
                                : <span className="w-3.5 h-3.5 shrink-0" />
                              }
                              <div>
                                <p className="font-medium text-sm leading-tight">{p.name}</p>
                                {p.genericName && <p className="text-xs text-muted-foreground">{p.genericName}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm text-muted-foreground">{p.manufacturer ?? "—"}</p>
                            {p.categoryName && <p className="text-xs text-muted-foreground/60">{p.categoryName}</p>}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className={`text-xl font-bold tabular-nums ${p.currentStock === 0 ? "text-red-600" : lowStockIds.has(p.id) ? "text-orange-600" : "text-foreground"}`}>
                                {p.currentStock.toLocaleString("pt-BR")}
                              </span>
                              <span className="text-xs text-muted-foreground">{p.unit}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">{getStockBadge(p)}</td>
                          <td className="px-4 py-3">
                            {nearestExpiry ? (
                              <div>
                                <p className="text-xs font-medium text-foreground">{(nearestExpiry as any).batchNumber}</p>
                                <p className={`text-xs mt-0.5 ${getExpiryColor((nearestExpiry as any).expiryDate)}`}>
                                  Val: {(nearestExpiry as any).expiryDate}
                                </p>
                                {productBatches.length > 1 && <p className="text-xs text-muted-foreground/60">+{productBatches.length - 1} lote(s)</p>}
                              </div>
                            ) : <span className="text-xs text-muted-foreground">—</span>}
                          </td>
                          <td className="px-4 py-3 text-right text-sm">
                            {p.salePrice ? `R$ ${parseFloat(p.salePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-sm">
                            {p.marketAvgPrice ? `R$ ${parseFloat(p.marketAvgPrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}
                          </td>
                          <td className="px-4 py-3">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); openEdit(p); }}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                          <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={(e) => { e.stopPropagation(); setDeleteId(p.id); setDeleteProductName(p.name); }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              title="Histórico de movimentações"
                              onClick={(e) => { e.stopPropagation(); setHistoryProduct({ id: p.id, name: p.name }); }}
                            >
                              <History className="w-3.5 h-3.5" />
                            </Button>
                          </td>
                        </tr>
                        {isExpanded && productBatches.length > 0 && (
                          <tr className="bg-muted/20 border-b border-border/20">
                            <td colSpan={8} className="px-8 py-3">
                              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                                Lotes cadastrados — {productBatches.length} lote(s)
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                {productBatches.map((b: any) => (
                                  <div key={b.id} className="bg-background rounded-lg border border-border/50 px-3 py-2">
                                    <div className="flex justify-between items-start">
                                      <p className="text-xs font-semibold text-foreground">Lote: {b.batchNumber}</p>
                                      <span className="text-xs font-bold text-primary">{b.quantity} {p.unit}</span>
                                    </div>
                                    <p className={`text-xs mt-1 ${getExpiryColor(b.expiryDate)}`}>
                                      Validade: {b.expiryDate}
                                    </p>
                                    {b.supplierName && <p className="text-xs text-muted-foreground/60 mt-0.5">Fornecedor: {b.supplierName}</p>}
                                    {b.notes && <p className="text-xs text-muted-foreground/60 mt-0.5 italic">{b.notes}</p>}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog de criação/edição */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Produto" : "Novo Produto"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1">
              <Label>Nome *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome do produto" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Nome Genérico</Label>
              <Input value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} placeholder="Nome genérico / princípio ativo" />
            </div>
            <div className="space-y-1">
              <Label>Fabricante</Label>
              <Input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} placeholder="Ex: PRATI, HIPOLABOR" />
            </div>
            <div className="space-y-1">
              <Label>Categoria</Label>
              <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
                <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Unidade</Label>
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="UN, CX, AMP, KIT..." />
            </div>
            <div className="space-y-1">
              <Label>Estoque Mínimo</Label>
              <Input type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Preço de Custo</Label>
              <Input value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} placeholder="0,00" />
            </div>
            <div className="space-y-1">
              <Label>Preço de Venda</Label>
              <Input value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} placeholder="0,00" />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Preço Médio de Mercado</Label>
              <Input value={form.marketAvgPrice} onChange={(e) => setForm({ ...form, marketAvgPrice: e.target.value })} placeholder="0,00" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={create.isPending || update.isPending}>
              {create.isPending || update.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog de confirmação de exclusão */}

      {/* Sheet: Histórico de movimentações do produto */}
      <Sheet open={!!historyProduct} onOpenChange={(o) => { if (!o) setHistoryProduct(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              Histórico de Movimentações
            </SheetTitle>
            {historyProduct && (
              <p className="text-sm text-muted-foreground leading-snug">{historyProduct.name}</p>
            )}
          </SheetHeader>
          {movLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">Carregando...</div>
          ) : productMovements.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <History className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">Nenhuma movimentação registrada para este produto.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground mb-3">Últimas {productMovements.length} movimentações</p>
              {productMovements.map((m) => {
                const prod = products.find((p) => p.id === historyProduct?.id);
                return (
                  <div key={m.id} className={`rounded-lg border px-4 py-3 flex items-start gap-3 ${m.type === "in" ? "border-green-200 bg-green-50/60" : "border-red-200 bg-red-50/60"}`}>
                    <div className="mt-0.5 shrink-0">
                      {m.type === "in"
                        ? <ArrowUpCircle className="w-5 h-5 text-green-600" />
                        : <ArrowDownCircle className="w-5 h-5 text-red-500" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-bold ${m.type === "in" ? "text-green-700" : "text-red-600"}`}>
                          {m.type === "in" ? "+" : "-"}{m.quantity} {prod?.unit ?? ""}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {new Date(m.createdAt).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                      {m.reason && <p className="text-xs text-muted-foreground mt-0.5">{m.reason}</p>}
                      {m.reference && <p className="text-xs text-muted-foreground/70 mt-0.5">Ref: {m.reference}</p>}
                      {m.userName && <p className="text-xs text-muted-foreground/60 mt-0.5">Por: {m.userName}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <strong>{deleteProductName}</strong>?
              Esta ação também removerá todos os lotes e movimentações vinculados a este produto.
              <br /><br />
              <span className="text-red-600 font-semibold">Esta ação não pode ser desfeita.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => { if (deleteId) deleteProduct.mutate({ id: deleteId }); }}
            >
              {deleteProduct.isPending ? "Excluindo..." : "Sim, excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
