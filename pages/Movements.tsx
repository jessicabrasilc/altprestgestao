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
import { Plus, ArrowUpCircle, ArrowDownCircle, Activity, Pencil, Trash2, Search, X, Filter, AlertTriangle, FileDown } from "lucide-react";
import { generateMovementsPDF, MovementPdfItem } from "@/lib/generatePdf";
import { toast } from "sonner";

export default function Movements() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number; productId: number; type: "in" | "out"; quantity: number; productName: string;
  } | null>(null);
  const [form, setForm] = useState({
    productId: "", batchId: "", type: "in" as "in" | "out", quantity: "", reason: "", reference: "", notes: "",
  });
  const [editForm, setEditForm] = useState({ reason: "", reference: "", notes: "" });

  // Filtros
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterType, setFilterType] = useState<"all" | "in" | "out">("all");
  const [filterSearch, setFilterSearch] = useState("");

  const utils = trpc.useUtils();
  const { data: movements = [], isLoading } = trpc.stock.listMovements.useQuery({ limit: 500 }, { enabled: !!user });
  const { data: products = [] } = trpc.products.list.useQuery(undefined, { enabled: !!user });

  // Buscar lotes do produto selecionado para verificar vencimentos
  const selectedProductId = form.productId ? parseInt(form.productId) : undefined;
  const { data: productBatches = [] } = trpc.stock.listBatches.useQuery(
    { productId: selectedProductId },
    { enabled: !!user && !!selectedProductId }
  );
  const selectedProduct = products.find((product) => product.id === selectedProductId);
  const batchStock = useMemo(
    () => productBatches.filter((batch) => batch.quantity > 0).reduce((total, batch) => total + batch.quantity, 0),
    [productBatches]
  );
  const untrackedStock = Math.max(0, (selectedProduct?.currentStock ?? 0) - batchStock);
  const hasBatchesWithStock = productBatches.some((batch) => batch.quantity > 0);

  // Calcular lotes vencidos do produto selecionado
  const today = new Date().toISOString().split("T")[0];
  const expiredBatches = useMemo(() => {
    if (!selectedProductId || form.type !== "out") return [];
    return productBatches.filter(
      (b) => b.expiryDate && b.expiryDate <= today && b.quantity > 0
    );
  }, [productBatches, selectedProductId, form.type, today]);

  // Bloqueio: todos os lotes com estoque do produto selecionado estão vencidos?
  const allBatchesExpired = useMemo(() => {
    if (!selectedProductId || form.type !== "out") return false;
    const batchesWithStock = productBatches.filter((b) => b.quantity > 0);
    if (batchesWithStock.length === 0) return false;
    return batchesWithStock.every((b) => b.expiryDate && b.expiryDate <= today);
  }, [productBatches, selectedProductId, form.type, today]);

  async function handleExportPDF() {
    if (filteredMovements.length === 0) {
      toast.info("Nenhum registro para exportar.");
      return;
    }
    try {
      toast.loading("Gerando PDF...", { id: "mov-pdf" });
      const items: MovementPdfItem[] = filteredMovements.map((m) => ({
        type: m.type as "in" | "out",
        productName: m.productName,
        quantity: m.quantity,
        reason: m.reason ?? undefined,
        reference: m.reference ?? undefined,
        userName: m.userName ?? undefined,
        createdAt: m.createdAt instanceof Date ? m.createdAt.getTime() : Number(m.createdAt),
      }));
      await generateMovementsPDF(items, {
        dateFrom: filterDateFrom || undefined,
        dateTo: filterDateTo || undefined,
        filterType,
      });
      toast.success("PDF gerado com sucesso!", { id: "mov-pdf" });
    } catch {
      toast.error("Erro ao gerar PDF.", { id: "mov-pdf" });
    }
  }

  const register = trpc.stock.registerMovement.useMutation({
    onSuccess: () => {
      utils.stock.listMovements.invalidate();
      utils.stock.listBatches.invalidate();
      utils.products.list.invalidate();
      utils.products.alerts.invalidate();
      setOpen(false);
      setForm({ productId: "", batchId: "", type: "in", quantity: "", reason: "", reference: "", notes: "" });
      toast.success("Movimentação registrada!");
    },
    onError: (err) => toast.error("Erro: " + err.message),
  });

  const updateMovement = trpc.stock.updateMovement.useMutation({
    onSuccess: () => {
      utils.stock.listMovements.invalidate();
      setEditId(null);
      toast.success("Movimentação atualizada!");
    },
    onError: (err) => toast.error("Erro: " + err.message),
  });

  const deleteMovement = trpc.stock.deleteMovement.useMutation({
    onSuccess: () => {
      utils.stock.listMovements.invalidate();
      utils.stock.listBatches.invalidate();
      utils.products.list.invalidate();
      utils.products.alerts.invalidate();
      setDeleteTarget(null);
      toast.success("Movimentação excluída e estoque revertido!");
    },
    onError: (err) => toast.error("Erro: " + err.message),
  });

  function handleSubmit() {
    const quantity = Number(form.quantity);
    if (!form.productId || !form.quantity) return toast.error("Preencha os campos obrigatórios");
    if (!Number.isInteger(quantity) || quantity < 1) return toast.error("Informe uma quantidade inteira válida");
    register.mutate({
      productId: Number(form.productId),
      batchId: form.batchId ? Number(form.batchId) : undefined,
      type: form.type,
      quantity,
      reason: form.reason || undefined,
      reference: form.reference || undefined,
      notes: form.notes || undefined,
    });
  }

  function openEdit(m: typeof movements[0]) {
    setEditId(m.id);
    setEditForm({ reason: m.reason ?? "", reference: m.reference ?? "", notes: m.notes ?? "" });
  }

  function handleEditSubmit() {
    if (!editId) return;
    updateMovement.mutate({
      id: editId,
      reason: editForm.reason || undefined,
      reference: editForm.reference || undefined,
      notes: editForm.notes || undefined,
    });
  }

  // Aplicar filtros no frontend
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (filterType !== "all" && m.type !== filterType) return false;
      if (filterSearch) {
        const q = filterSearch.toLowerCase();
        const match =
          m.productName.toLowerCase().includes(q) ||
          (m.reason ?? "").toLowerCase().includes(q) ||
          (m.reference ?? "").toLowerCase().includes(q) ||
          (m.userName ?? "").toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filterDateFrom) {
        const from = new Date(filterDateFrom + "T00:00:00");
        if (new Date(m.createdAt) < from) return false;
      }
      if (filterDateTo) {
        const to = new Date(filterDateTo + "T23:59:59");
        if (new Date(m.createdAt) > to) return false;
      }
      return true;
    });
  }, [movements, filterType, filterSearch, filterDateFrom, filterDateTo]);

  const hasActiveFilters = filterType !== "all" || !!filterSearch || !!filterDateFrom || !!filterDateTo;

  function clearFilters() {
    setFilterType("all");
    setFilterSearch("");
    setFilterDateFrom("");
    setFilterDateTo("");
  }

  const filteredEntradas = filteredMovements.filter((m) => m.type === "in").reduce((s, m) => s + m.quantity, 0);
  const filteredSaidas = filteredMovements.filter((m) => m.type === "out").reduce((s, m) => s + m.quantity, 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Movimentações</h1>
          <p className="text-muted-foreground text-sm mt-1">Histórico de entradas e saídas de estoque</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportPDF}
            disabled={filteredMovements.length === 0}
          >
            <FileDown className="w-4 h-4" />
            Exportar PDF
          </Button>
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />Registrar Movimentação
          </Button>
        </div>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Registros</p>
            <p className="text-2xl font-bold">{filteredMovements.length}</p>
            {hasActiveFilters && (
              <p className="text-xs text-muted-foreground mt-0.5">de {movements.length} total</p>
            )}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-green-50">
          <CardContent className="p-4">
            <p className="text-xs text-green-700 uppercase tracking-wide mb-1">Entradas</p>
            <p className="text-2xl font-bold text-green-700">{filteredEntradas.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-green-600 mt-1">unidades recebidas</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm bg-red-50">
          <CardContent className="p-4">
            <p className="text-xs text-red-700 uppercase tracking-wide mb-1">Saídas</p>
            <p className="text-2xl font-bold text-red-700">{filteredSaidas.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-red-600 mt-1">unidades retiradas</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-3">
            {/* Busca por texto */}
            <div className="flex-1 min-w-[200px] space-y-1">
              <Label className="text-xs text-muted-foreground">Buscar produto / motivo / referência</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Digite para filtrar..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                />
              </div>
            </div>
            {/* Tipo */}
            <div className="w-36 space-y-1">
              <Label className="text-xs text-muted-foreground">Tipo</Label>
              <Select value={filterType} onValueChange={(v) => setFilterType(v as "all" | "in" | "out")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="in">Entradas</SelectItem>
                  <SelectItem value="out">Saídas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* Data de */}
            <div className="w-44 space-y-1">
              <Label className="text-xs text-muted-foreground">Data de</Label>
              <Input
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
              />
            </div>
            {/* Data até */}
            <div className="w-44 space-y-1">
              <Label className="text-xs text-muted-foreground">Data até</Label>
              <Input
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
              />
            </div>
            {/* Limpar filtros */}
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={clearFilters} className="gap-1.5 h-10 self-end">
                <X className="w-3.5 h-3.5" />
                Limpar
              </Button>
            )}
          </div>
          {hasActiveFilters && (
            <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
              <Filter className="w-3 h-3" />
              Exibindo {filteredMovements.length} de {movements.length} registros
            </p>
          )}
        </CardContent>
      </Card>

      {/* Tabela */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filteredMovements.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Activity className="w-8 h-8 mx-auto mb-2 opacity-40" />
              {movements.length === 0 ? (
                <p>Nenhuma movimentação registrada.</p>
              ) : (
                <>
                  <p className="font-medium">Nenhum resultado para os filtros aplicados.</p>
                  <button onClick={clearFilters} className="text-primary text-sm underline mt-1">
                    Limpar filtros
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/20">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Tipo</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Produto</th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Qtde</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Motivo</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Referência</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Responsável</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Data</th>
                    <th className="px-4 py-3 w-20"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.map((m) => (
                    <tr key={m.id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-3">
                        {m.type === "in"
                          ? <span className="flex items-center gap-1.5 text-green-700 text-sm font-medium"><ArrowUpCircle className="w-4 h-4" />Entrada</span>
                          : <span className="flex items-center gap-1.5 text-red-600 text-sm font-medium"><ArrowDownCircle className="w-4 h-4" />Saída</span>
                        }
                      </td>
                      <td className="px-4 py-3 font-medium text-sm">{m.productName}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-base font-bold tabular-nums ${m.type === "in" ? "text-green-700" : "text-red-600"}`}>
                          {m.type === "in" ? "+" : "-"}{m.quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{m.reason ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{m.reference ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{m.userName ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {new Date(m.createdAt).toLocaleDateString("pt-BR")}
                        <span className="block text-xs text-muted-foreground/60">
                          {new Date(m.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => openEdit(m)}
                            title="Editar observações"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={() => setDeleteTarget({
                              id: m.id, productId: m.productId, type: m.type,
                              quantity: m.quantity, productName: m.productName,
                            })}
                            title="Excluir movimentação"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: Registrar nova movimentação */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Registrar Movimentação</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Produto *</Label>
              <Select value={form.productId} onValueChange={(v) => setForm({ ...form, productId: v, batchId: "" })}>
                <SelectTrigger><SelectValue placeholder="Selecione o produto" /></SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name} (estoque: {p.currentStock})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.type === "out" && selectedProductId && (
              <div className="space-y-1">
                <Label>Lote de saída {hasBatchesWithStock && untrackedStock <= 0 ? "*" : ""}</Label>
                <Select value={form.batchId || "__none__"} onValueChange={(v) => setForm({ ...form, batchId: v === "__none__" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione o lote" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{untrackedStock > 0 ? `Saldo sem lote — ${untrackedStock} un.` : "Sem lote registrado"}</SelectItem>
                    {productBatches.filter((batch) => batch.quantity > 0).map((batch) => (
                      <SelectItem key={batch.id} value={String(batch.id)}>
                        {batch.batchNumber} · {batch.quantity} un. · Val. {new Date(`${batch.expiryDate}T12:00:00`).toLocaleDateString("pt-BR")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {hasBatchesWithStock && !form.batchId && (
                  <p className="text-xs text-amber-700">
                    {untrackedStock > 0
                      ? `Há ${untrackedStock} unidade(s) de saldo histórico sem lote. Escolha um lote para saída rastreada ou mantenha “Saldo sem lote”.`
                      : "Selecione o lote para manter a rastreabilidade desta saída."}
                  </p>
                )}
              </div>
            )}

            {/* Alerta de lotes vencidos — exibido apenas para saídas */}
            {expiredBatches.length > 0 && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-3 space-y-2">
                <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Atenção: produto com lote(s) vencido(s)
                </div>
                <p className="text-xs text-red-600">
                  Este produto possui <strong>{expiredBatches.length} lote{expiredBatches.length > 1 ? "s" : ""} vencido{expiredBatches.length > 1 ? "s" : ""}</strong> com estoque disponível. Verifique antes de confirmar a saída:
                </p>
                <ul className="space-y-1">
                  {expiredBatches.map((b) => (
                    <li key={b.id} className="flex items-center justify-between text-xs bg-red-100 rounded px-2 py-1">
                      <span className="font-medium text-red-800">Lote: {b.batchNumber || "s/n"}</span>
                      <span className="text-red-700">
                        Venc.: {b.expiryDate ? new Date(b.expiryDate + "T12:00:00").toLocaleDateString("pt-BR") : "—"}
                        {" · "}{b.quantity} un.
                      </span>
                    </li>
                  ))}
                </ul>
                {allBatchesExpired ? (
                  <p className="text-xs font-semibold text-red-700">
                    ⛔ Saída bloqueada: todos os lotes com estoque estão vencidos. Regularize os lotes antes de registrar uma saída.
                  </p>
                ) : (
                  <p className="text-xs text-red-500 italic">
                    Você pode prosseguir, mas certifique-se de que a saída está autorizada.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Tipo *</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as "in" | "out", batchId: "" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in">Entrada</SelectItem>
                    <SelectItem value="out">Saída</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Quantidade *</Label>
                <Input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1"><Label>Motivo</Label><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ex: Compra, Venda, Ajuste..." /></div>
            <div className="space-y-1"><Label>Referência (OC/NF)</Label><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Ex: OC-2026-001" /></div>
            <div className="space-y-1"><Label>Observações</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={register.isPending || (allBatchesExpired && untrackedStock <= 0) || (form.type === "out" && hasBatchesWithStock && untrackedStock <= 0 && !form.batchId)}>
              {register.isPending ? "Registrando..." : "Registrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Editar movimentação */}
      <Dialog open={editId !== null} onOpenChange={(o) => { if (!o) setEditId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Editar Movimentação</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground -mt-2">
            Você pode editar apenas o motivo, referência e observações. Quantidade e produto não podem ser alterados.
          </p>
          <div className="space-y-4 py-2">
            <div className="space-y-1"><Label>Motivo</Label><Input value={editForm.reason} onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })} /></div>
            <div className="space-y-1"><Label>Referência (OC/NF)</Label><Input value={editForm.reference} onChange={(e) => setEditForm({ ...editForm, reference: e.target.value })} /></div>
            <div className="space-y-1"><Label>Observações</Label><Input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditId(null)}>Cancelar</Button>
            <Button onClick={handleEditSubmit} disabled={updateMovement.isPending}>
              {updateMovement.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog: Confirmar exclusão */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="w-5 h-5" />
              Excluir movimentação?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-foreground">
                <p>Você está prestes a excluir a seguinte movimentação:</p>
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5">
                  <div className="flex items-center gap-2">
                    {deleteTarget?.type === "in"
                      ? <ArrowUpCircle className="w-4 h-4 text-green-600 shrink-0" />
                      : <ArrowDownCircle className="w-4 h-4 text-red-500 shrink-0" />
                    }
                    <span className="font-semibold">{deleteTarget?.productName}</span>
                  </div>
                  <p className="text-muted-foreground pl-6">
                    {deleteTarget?.type === "in" ? "Entrada" : "Saída"} de{" "}
                    <strong className="text-foreground">{deleteTarget?.quantity} unidades</strong>
                  </p>
                </div>
                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-orange-800 text-xs space-y-1">
                  <p className="font-semibold">⚠ Atenção:</p>
                  <p>O estoque do produto será <strong>revertido automaticamente</strong> ({deleteTarget?.type === "in" ? "-" : "+"}{deleteTarget?.quantity} unidades).</p>
                  <p className="font-semibold text-red-700">Esta ação não pode ser desfeita.</p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => { if (deleteTarget) deleteMovement.mutate(deleteTarget); }}
            >
              {deleteMovement.isPending ? "Excluindo..." : "Sim, excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
