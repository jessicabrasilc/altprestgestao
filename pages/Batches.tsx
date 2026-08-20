import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Layers, Search, Package, AlertTriangle, CheckCircle, Clock, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { FileDown } from "lucide-react";
import { generateBatchesPDF, type BatchPdfItem } from "@/lib/generatePdf";

type BatchRow = {
  id: number;
  productId: number;
  productName: string;
  batchNumber: string;
  quantity: number;
  manufactureDate: string | null;
  expiryDate: string;
  supplierId?: number | null;
  supplierName?: string | null;
  notes?: string | null;
};

export default function Batches() {
  const { user } = useAuth();
  const [editId, setEditId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filterProduct, setFilterProduct] = useState("__all__");
  const [filterSupplier, setFilterSupplier] = useState("__all__");
  const [filterStatus, setFilterStatus] = useState("__all__");
  const [filterExpiryFrom, setFilterExpiryFrom] = useState("");
  const [filterExpiryTo, setFilterExpiryTo] = useState("");
  const emptyForm = { productId: "", batchNumber: "", quantity: "", expiryDate: "", manufactureDate: "", supplierId: "", notes: "" };
  const [form, setForm] = useState(emptyForm);

  const utils = trpc.useUtils();
  const { data: batchesRaw = [], isLoading } = trpc.stock.listBatches.useQuery(
    { productId: undefined },
    { enabled: !!user }
  );
  const batches = batchesRaw as BatchRow[];
  const { data: products = [] } = trpc.products.list.useQuery(undefined, { enabled: !!user });
  const { data: suppliers = [] } = trpc.suppliers.list.useQuery(undefined, { enabled: !!user });

  const create = trpc.stock.createBatch.useMutation({
    onSuccess: () => { utils.stock.listBatches.invalidate(); utils.stock.listMovements.invalidate(); utils.products.list.invalidate(); utils.products.alerts.invalidate(); setOpen(false); setForm(emptyForm); toast.success("Lote criado e estoque atualizado!"); },
    onError: (err) => toast.error(`Erro ao criar lote: ${err.message}`),
  });
  const update = trpc.stock.updateBatch.useMutation({
    onSuccess: () => { utils.stock.listBatches.invalidate(); utils.stock.listMovements.invalidate(); utils.products.list.invalidate(); utils.products.alerts.invalidate(); setOpen(false); setEditId(null); toast.success("Lote atualizado e estoque sincronizado!"); },
    onError: (err) => toast.error(`Erro ao atualizar lote: ${err.message}`),
  });
  const remove = trpc.stock.deleteBatch.useMutation({
    onSuccess: () => { utils.stock.listBatches.invalidate(); utils.stock.listMovements.invalidate(); utils.products.list.invalidate(); utils.products.alerts.invalidate(); toast.success("Lote removido e estoque atualizado!"); },
    onError: (err) => toast.error(`Não foi possível remover o lote: ${err.message}`),
  });

  const now = new Date().toISOString().split("T")[0];
  const d30 = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

  function getStatus(expiryDate: string) {
    if (expiryDate < now) return { label: "Vencido", color: "bg-red-100 text-red-700 border border-red-200", icon: <AlertTriangle className="w-3 h-3" /> };
    if (expiryDate <= d30) return { label: "Vencendo", color: "bg-orange-100 text-orange-700 border border-orange-200", icon: <Clock className="w-3 h-3" /> };
    return { label: "Válido", color: "bg-emerald-100 text-emerald-700 border border-emerald-200", icon: <CheckCircle className="w-3 h-3" /> };
  }

  function openCreate() { setEditId(null); setForm(emptyForm); setOpen(true); }
  function openEdit(b: BatchRow) {
    setEditId(b.id);
    setForm({ productId: String(b.productId), batchNumber: b.batchNumber, quantity: String(b.quantity), expiryDate: b.expiryDate, manufactureDate: b.manufactureDate ?? "", supplierId: b.supplierId ? String(b.supplierId) : "", notes: b.notes ?? "" });
    setOpen(true);
  }

  function handleSubmit() {
    const quantity = Number(form.quantity);
    if (!form.batchNumber || !form.quantity || !form.expiryDate) return toast.error("Preencha os campos obrigatórios");
    if (!Number.isInteger(quantity) || quantity < 0 || (!editId && quantity < 1)) return toast.error("Informe uma quantidade inteira válida");
    if (editId) {
      update.mutate({ id: editId, batchNumber: form.batchNumber, quantity, expiryDate: form.expiryDate, manufactureDate: form.manufactureDate || undefined, supplierId: form.supplierId ? Number(form.supplierId) : undefined, notes: form.notes || undefined });
    } else {
      if (!form.productId) return toast.error("Selecione o produto");
      create.mutate({ productId: Number(form.productId), batchNumber: form.batchNumber, quantity, expiryDate: form.expiryDate, manufactureDate: form.manufactureDate || undefined, supplierId: form.supplierId ? Number(form.supplierId) : undefined, notes: form.notes || undefined });
    }
  }

  const filtered = useMemo(() => {
    let r = batches;
    if (filterProduct !== "__all__") r = r.filter((b) => b.productId === parseInt(filterProduct));
    if (search.trim()) r = r.filter((b) => b.productName.toLowerCase().includes(search.toLowerCase()) || b.batchNumber.toLowerCase().includes(search.toLowerCase()));
    if (filterSupplier !== "__all__") r = r.filter((b) => b.supplierName === filterSupplier);
    if (filterStatus === "valid") r = r.filter((b) => b.expiryDate > d30);
    if (filterStatus === "expiring") r = r.filter((b) => b.expiryDate >= now && b.expiryDate <= d30);
    if (filterStatus === "expired") r = r.filter((b) => b.expiryDate < now);
    if (filterExpiryFrom) r = r.filter((b) => b.expiryDate >= filterExpiryFrom);
    if (filterExpiryTo) r = r.filter((b) => b.expiryDate <= filterExpiryTo);
    return r;
  }, [batches, filterProduct, search, filterSupplier, filterStatus, filterExpiryFrom, filterExpiryTo]);

  const supplierOptions = useMemo(() => {
    const names = Array.from(new Set(batches.map((b) => b.supplierName).filter(Boolean))) as string[];
    return names.sort();
  }, [batches]);

  const hasActiveFilters = filterProduct !== "__all__" || filterSupplier !== "__all__" || filterStatus !== "__all__" || !!filterExpiryFrom || !!filterExpiryTo || !!search.trim();

  function clearFilters() {
    setSearch(""); setFilterProduct("__all__"); setFilterSupplier("__all__");
    setFilterStatus("__all__"); setFilterExpiryFrom(""); setFilterExpiryTo("");
  }

  function handleExportPDF() {
    if (filtered.length === 0) { toast.error("Nenhum lote para exportar"); return; }
    const items: BatchPdfItem[] = filtered.map((b) => ({
      productName: b.productName,
      batchNumber: b.batchNumber,
      quantity: b.quantity,
      manufactureDate: b.manufactureDate,
      expiryDate: b.expiryDate,
      status: b.expiryDate < now ? "expired" : b.expiryDate <= d30 ? "expiring" : "valid",
      supplierName: b.supplierName,
    }));
    const parts: string[] = [];
    if (search.trim()) parts.push(`Busca: "${search}"`);
    if (filterProduct !== "__all__") { const p = products.find((x) => String(x.id) === filterProduct); if (p) parts.push(`Produto: ${p.name}`); }
    if (filterSupplier !== "__all__") parts.push(`Fornecedor: ${filterSupplier}`);
    if (filterStatus !== "__all__") parts.push(`Status: ${filterStatus === "valid" ? "Válidos" : filterStatus === "expiring" ? "Vencendo" : "Vencidos"}`);
    if (filterExpiryFrom) parts.push(`Validade de: ${filterExpiryFrom}`);
    if (filterExpiryTo) parts.push(`Validade até: ${filterExpiryTo}`);
    generateBatchesPDF(items, parts.length ? parts.join(" | ") : undefined);
    toast.success(`PDF gerado com ${items.length} lote(s)`);
  }

  const totalQty = filtered.reduce((s, b) => s + b.quantity, 0);
  const validQty = filtered.filter((b) => b.expiryDate > d30).reduce((s, b) => s + b.quantity, 0);
  const expiringQty = filtered.filter((b) => b.expiryDate >= now && b.expiryDate <= d30).reduce((s, b) => s + b.quantity, 0);
  const expiredQty = filtered.filter((b) => b.expiryDate < now).reduce((s, b) => s + b.quantity, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Lotes</h1>
          <p className="text-muted-foreground text-sm mt-1">Controle de lotes, quantidades e datas de validade</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" />Novo Lote</Button>
          <Button variant="outline" onClick={handleExportPDF} className="gap-2"><FileDown className="w-4 h-4" />Exportar PDF</Button>
        </div>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total em Lotes</p>
            <p className="text-2xl font-bold">{totalQty.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground mt-1">{filtered.length} lote(s)</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-emerald-50">
          <CardContent className="p-4">
            <p className="text-xs text-emerald-700 uppercase tracking-wide mb-1">Válidos</p>
            <p className="text-2xl font-bold text-emerald-700">{validQty.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-emerald-600 mt-1">{filtered.filter((b) => b.expiryDate > d30).length} lote(s)</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-orange-50">
          <CardContent className="p-4">
            <p className="text-xs text-orange-700 uppercase tracking-wide mb-1">Vencendo (30d)</p>
            <p className="text-2xl font-bold text-orange-600">{expiringQty.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-orange-600 mt-1">{filtered.filter((b) => b.expiryDate >= now && b.expiryDate <= d30).length} lote(s)</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-red-50">
          <CardContent className="p-4">
            <p className="text-xs text-red-700 uppercase tracking-wide mb-1">Vencidos</p>
            <p className="text-2xl font-bold text-red-600">{expiredQty.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-red-600 mt-1">{filtered.filter((b) => b.expiryDate < now).length} lote(s)</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por produto ou número do lote..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterProduct} onValueChange={setFilterProduct}>
          <SelectTrigger className="w-full sm:w-64"><SelectValue placeholder="Filtrar por produto" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos os produtos</SelectItem>
            {products.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
          <Select value={filterSupplier} onValueChange={setFilterSupplier}>
            <SelectTrigger className="w-full sm:w-52"><SelectValue placeholder="Fornecedor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos os fornecedores</SelectItem>
              {supplierOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Status validade" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos os status</SelectItem>
              <SelectItem value="valid">Válidos</SelectItem>
              <SelectItem value="expiring">Vencendo em 30d</SelectItem>
              <SelectItem value="expired">Vencidos</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-end flex-wrap">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Validade a partir de</label>
            <Input type="date" className="w-44" value={filterExpiryFrom} onChange={(e) => setFilterExpiryFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Validade até</label>
            <Input type="date" className="w-44" value={filterExpiryTo} onChange={(e) => setFilterExpiryTo(e.target.value)} />
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground h-9" onClick={clearFilters}>
              <X className="w-3.5 h-3.5" />Limpar filtros
            </Button>
          )}
          {hasActiveFilters && (
            <span className="text-xs text-muted-foreground self-center">
              {filtered.length} lote(s) encontrado(s)
            </span>
          )}
        </div>
      </div>

      {/* Tabela */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Layers className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum lote encontrado</p>
              <p className="text-sm mt-1">Tente ajustar os filtros ou cadastre um novo lote.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/20">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Produto</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Nº Lote</th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Quantidade</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Fabricação</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Validade</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Status</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Fornecedor</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => {
                    const status = getStatus(b.expiryDate);
                    return (
                      <tr key={b.id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-muted-foreground shrink-0" />
                            <span className="font-medium text-sm">{b.productName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm font-mono bg-muted/50 px-2 py-0.5 rounded">{b.batchNumber}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-[3rem] px-3 py-1 rounded-full bg-primary/10 text-primary font-bold text-sm">
                            {b.quantity.toLocaleString("pt-BR")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{b.manufactureDate ?? "—"}</td>
                        <td className="px-4 py-3 text-sm font-medium">{b.expiryDate}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${status.color}`}>
                            {status.icon}{status.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">{b.supplierName ?? "—"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(b)}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-700" onClick={() => remove.mutate({ id: b.id })} disabled={remove.isPending}><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog criar/editar */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              {editId ? "Editar Lote" : "Novo Lote"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!editId && (
              <div className="space-y-1">
                <Label>Produto *</Label>
                <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione o produto" /></SelectTrigger>
                  <SelectContent>{products.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1"><Label>Número do Lote *</Label><Input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} placeholder="Ex: LOT-2024-001" /></div>
              <div className="space-y-1"><Label>Quantidade *</Label><Input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="0" /></div>
              <div className="space-y-1"><Label>Data de Fabricação</Label><Input type="date" value={form.manufactureDate} onChange={(e) => setForm({ ...form, manufactureDate: e.target.value })} /></div>
              <div className="space-y-1"><Label>Data de Validade *</Label><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></div>
            </div>
            <div className="space-y-1">
              <Label>Fornecedor</Label>
              <Select value={form.supplierId || "__none__"} onValueChange={(v) => setForm({ ...form, supplierId: v === "__none__" ? "" : v })}>
                <SelectTrigger><SelectValue placeholder="Selecione o fornecedor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Não informado</SelectItem>
                  {suppliers.map((supplier) => <SelectItem key={supplier.id} value={String(supplier.id)}>{supplier.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Observações</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Informações adicionais..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={create.isPending || update.isPending}>
              {create.isPending || update.isPending ? "Salvando..." : editId ? "Salvar Alterações" : "Criar Lote"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
