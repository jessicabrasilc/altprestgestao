import { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { generateQuotationPDF } from "@/lib/generatePdf";
import {
  Plus, Search, FileDown, CheckCircle, XCircle, Send, Eye,
  Trash2, Paperclip, X, AlertTriangle, ArrowRight, Pencil
} from "lucide-react";
import { toast } from "sonner";

const BUYERS = ["Kagila", "Virgílio", "Andressa"] as const;
const PAYMENT_METHODS = ["Boleto", "PIX", "Transferência", "Cartão de Crédito", "28 DIAS", "30 DIAS", "A Combinar"];
const MARGIN = 1.8;

const STATUS_CONFIG = {
  recebida:  { label: "Recebida",  color: "bg-blue-100 text-blue-700 border-blue-200" },
  enviada:   { label: "Enviada",   color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  aprovada:  { label: "Aprovada",  color: "bg-green-100 text-green-700 border-green-200" },
  rejeitada: { label: "Rejeitada", color: "bg-red-100 text-red-700 border-red-200" },
};

const OC_STATUS_CONFIG = {
  em_aprovacao: { label: "Em Aprovação", color: "bg-purple-100 text-purple-700 border-purple-200" },
  em_aberto:    { label: "Em Aberto",    color: "bg-orange-100 text-orange-700 border-orange-200" },
  pendente:     { label: "Pendente",     color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  pago:         { label: "Pago",         color: "bg-green-100 text-green-700 border-green-200" },
};

type Item = { productName: string; unit: string; quantity: number; unitCostPrice: string; unitSalePrice: string; notes: string };

function calcSale(cost: string): string {
  const c = parseFloat(cost) || 0;
  return (c * MARGIN).toFixed(2);
}

export default function Quotations() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("__all__");
  const [open, setOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const emptyForm = { clientId: "", supplierId: "", buyerName: "" as typeof BUYERS[number] | "", paymentMethod: "", deliveryDate: "", notes: "", clientQuotationRef: "" };
  const emptyItem: Item = { productName: "", unit: "UN", quantity: 1, unitCostPrice: "", unitSalePrice: "", notes: "" };
  const [form, setForm] = useState(emptyForm);
  const [items, setItems] = useState<Item[]>([{ ...emptyItem }]);

  const utils = trpc.useUtils();
  const { data: quotationsList = [], isLoading } = trpc.quotations.list.useQuery(undefined, { enabled: !!user });
  const { data: detail } = trpc.quotations.get.useQuery({ id: detailId! }, { enabled: !!user && detailId !== null });
  const { data: clients = [] } = trpc.clients.list.useQuery(undefined, { enabled: !!user });
  const { data: suppliers = [] } = trpc.suppliers.list.useQuery(undefined, { enabled: !!user });
  const { data: products = [] } = trpc.products.list.useQuery(undefined, { enabled: !!user });

  const create = trpc.quotations.create.useMutation({
    onSuccess: async (data) => {
      // Upload dos anexos pendentes
      if (pendingFiles.length > 0) {
        setUploadingFiles(true);
        for (const file of pendingFiles) {
          const base64 = await fileToBase64(file);
          await uploadAttachment.mutateAsync({
            quotationId: data.id,
            fileName: file.name,
            fileBase64: base64,
            mimeType: file.type,
            fileSize: file.size,
          });
        }
        setUploadingFiles(false);
        setPendingFiles([]);
      }
      utils.quotations.list.invalidate();
      setOpen(false);
      setForm(emptyForm);
      setItems([{ ...emptyItem }]);
      toast.success(`Cotação ${data.quotationNumber} criada!`);
    },
    onError: () => toast.error("Erro ao criar cotação"),
  });

  const updateMutation = trpc.quotations.update.useMutation({
    onSuccess: () => {
      utils.quotations.list.invalidate();
      utils.quotations.get.invalidate({ id: editId! });
      setOpen(false);
      setEditId(null);
      toast.success("Cotação atualizada!");
    },
    onError: () => toast.error("Erro ao atualizar"),
  });

  const updateStatus = trpc.quotations.updateStatus.useMutation({
    onSuccess: () => { utils.quotations.list.invalidate(); utils.quotations.get.invalidate({ id: detailId! }); },
  });

  const approve = trpc.quotations.approve.useMutation({
    onSuccess: (data) => {
      utils.quotations.list.invalidate();
      utils.quotations.get.invalidate({ id: detailId! });
      toast.success(`✅ Cotação aprovada! OC ${data.ocNumber} gerada automaticamente.`);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.quotations.delete.useMutation({
    onSuccess: () => { utils.quotations.list.invalidate(); setDetailId(null); toast.success("Cotação removida"); },
  });

  const uploadAttachment = trpc.quotations.uploadAttachment.useMutation({
    onSuccess: () => utils.quotations.get.invalidate({ id: detailId! }),
  });

  const deleteAttachment = trpc.quotations.deleteAttachment.useMutation({
    onSuccess: () => utils.quotations.get.invalidate({ id: detailId! }),
  });

  async function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]); // remove data:...;base64,
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function updateItem(idx: number, field: keyof Item, value: string | number) {
    setItems((prev) => {
      const updated = [...prev];
      const item = { ...updated[idx], [field]: value };
      // Calcular preço de venda automaticamente quando custo muda
      if (field === "unitCostPrice") {
        item.unitSalePrice = calcSale(String(value));
      }
      updated[idx] = item;
      return updated;
    });
  }

  function openCreate() {
    setEditId(null);
    setForm(emptyForm);
    setItems([{ ...emptyItem }]);
    setPendingFiles([]);
    setOpen(true);
  }

  function openEdit(q: typeof quotationsList[0]) {
    setEditId(q.id);
    setForm({
      clientId: q.clientId ? String(q.clientId) : "",
      supplierId: q.supplierId ? String(q.supplierId) : "",
      buyerName: q.buyerName,
      paymentMethod: q.paymentMethod ?? "",
      deliveryDate: q.deliveryDate ?? "",
      notes: q.notes ?? "",
      clientQuotationRef: (q as any).clientQuotationRef ?? "",
    });
    setOpen(true);
  }

  function handleSubmit() {
    if (!form.buyerName) return toast.error("Selecione o comprador");
    if (items.some((i) => !i.productName.trim())) return toast.error("Preencha o nome de todos os produtos");
    const payload = {
      clientId: form.clientId ? parseInt(form.clientId) : undefined,
      supplierId: form.supplierId ? parseInt(form.supplierId) : undefined,
      buyerName: form.buyerName as typeof BUYERS[number],
      paymentMethod: form.paymentMethod || undefined,
      deliveryDate: form.deliveryDate || undefined,
      notes: form.notes || undefined,
      clientQuotationRef: form.clientQuotationRef || undefined,
      margin: MARGIN,
      items: items.map((i) => ({
        productName: i.productName,
        unit: i.unit,
        quantity: i.quantity,
        unitCostPrice: i.unitCostPrice || "0",
        notes: i.notes || undefined,
      })),
    };
    if (editId) {
      updateMutation.mutate({ id: editId, ...payload });
    } else {
      create.mutate(payload);
    }
  }

  async function handleGeneratePDF(q: typeof quotationsList[0]) {
    const fullDetail = await utils.quotations.get.fetch({ id: q.id });
    if (!fullDetail) return;
    await generateQuotationPDF({
      ocNumber: fullDetail.quotationNumber,
      clientQuotationRef: fullDetail.clientQuotationRef ?? undefined,
      clientName: fullDetail.clientName ?? undefined,
      clientCnpj: fullDetail.clientCnpj ?? undefined,
      clientAddress: fullDetail.clientAddress ?? undefined,
      clientPhone: fullDetail.clientPhone ?? undefined,
      clientEmail: fullDetail.clientEmail ?? undefined,
      buyerName: fullDetail.buyerName,
      deliveryDate: fullDetail.deliveryDate ?? undefined,
      paymentMethod: fullDetail.paymentMethod ?? undefined,
      notes: fullDetail.notes ?? undefined,
      items: fullDetail.items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        unitSalePrice: i.unitSalePrice,
        totalSalePrice: i.totalSalePrice,
      })),
      totalSale: parseFloat(fullDetail.totalSaleValue),
    });
    // Marcar como enviada automaticamente
    if (q.status === "recebida") {
      await updateStatus.mutateAsync({ id: q.id, status: "enviada" });
    }
    toast.success("PDF gerado e cotação marcada como Enviada!");
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    if (detailId) {
      // Upload imediato se já temos um ID
      for (const file of files) {
        const base64 = await fileToBase64(file);
        await uploadAttachment.mutateAsync({
          quotationId: detailId,
          fileName: file.name,
          fileBase64: base64,
          mimeType: file.type,
          fileSize: file.size,
        });
      }
      toast.success(`${files.length} anexo(s) adicionado(s)!`);
    } else {
      // Guardar para upload após criação
      setPendingFiles((prev) => [...prev, ...files]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const filtered = useMemo(() => {
    let r = quotationsList;
    if (filterStatus !== "__all__") r = r.filter((q) => q.status === filterStatus);
    if (search.trim()) r = r.filter((q) =>
      q.quotationNumber.toLowerCase().includes(search.toLowerCase()) ||
      (q.clientName ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (q.supplierName ?? "").toLowerCase().includes(search.toLowerCase())
    );
    return r;
  }, [quotationsList, filterStatus, search]);

  const totalSaleValue = filtered.reduce((s, q) => s + parseFloat(q.totalSaleValue), 0);
  const totalCostValue = filtered.reduce((s, q) => s + parseFloat(q.totalCostValue), 0);
  const countByStatus = {
    recebida:  quotationsList.filter((q) => q.status === "recebida").length,
    enviada:   quotationsList.filter((q) => q.status === "enviada").length,
    aprovada:  quotationsList.filter((q) => q.status === "aprovada").length,
    rejeitada: quotationsList.filter((q) => q.status === "rejeitada").length,
  };

  function fmt(v: number | string) {
    return parseFloat(String(v)).toLocaleString("pt-BR", { minimumFractionDigits: 2, style: "currency", currency: "BRL" });
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Cotações</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie cotações recebidas e envie propostas aos clientes</p>
        </div>
        <Button onClick={openCreate} className="gap-2"><Plus className="w-4 h-4" />Nova Cotação</Button>
      </div>

      {/* Cards de status */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(Object.entries(STATUS_CONFIG) as [keyof typeof STATUS_CONFIG, typeof STATUS_CONFIG[keyof typeof STATUS_CONFIG]][]).map(([key, cfg]) => (
          <Card key={key} className={`border-0 shadow-sm cursor-pointer transition-all hover:shadow-md ${filterStatus === key ? "ring-2 ring-primary" : ""}`}
            onClick={() => setFilterStatus(filterStatus === key ? "__all__" : key)}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{cfg.label}</p>
              <p className="text-2xl font-bold">{countByStatus[key]}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por número, cliente ou fornecedor..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Todos os status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Tabela */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhuma cotação encontrada</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/20">
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-6 py-3">Cotação</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Cliente</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Fornecedor</th>
                    <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Comprador</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Vl. Compra</th>
                    <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Vl. Venda</th>
                    <th className="text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide px-4 py-3">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((q) => {
                    const sc = STATUS_CONFIG[q.status as keyof typeof STATUS_CONFIG];
                    const oc = q.ocStatus ? OC_STATUS_CONFIG[q.ocStatus as keyof typeof OC_STATUS_CONFIG] : null;
                    return (
                      <tr key={q.id} className="border-b border-border/30 hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-3">
                          <button onClick={() => setDetailId(q.id)} className="font-bold text-primary hover:underline text-sm">
                            {q.quotationNumber}
                          </button>
                          <p className="text-xs text-muted-foreground">{new Date(q.createdAt).toLocaleDateString("pt-BR")}</p>
                        </td>
                        <td className="px-4 py-3 text-sm">{q.clientName ?? <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-4 py-3 text-sm max-w-[160px] truncate">{q.supplierName ?? <span className="text-muted-foreground">—</span>}</td>
                        <td className="px-4 py-3 text-sm">{q.buyerName}</td>
                        <td className="px-4 py-3 text-right text-sm text-muted-foreground">{fmt(q.totalCostValue)}</td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-primary">{fmt(q.totalSaleValue)}</td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <Select
                              value={q.status}
                              onValueChange={(v) => updateStatus.mutate({ id: q.id, status: v as any })}
                            >
                              <SelectTrigger className={`h-7 text-xs border px-2 w-28 font-medium rounded-full ${sc.color}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {oc && <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded-full border font-medium ${oc.color}`}>{oc.label}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Ver detalhes" onClick={() => setDetailId(q.id)}><Eye className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-amber-600" title="Editar cotação" onClick={() => openEdit(q)}><Pencil className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title="Gerar PDF" onClick={() => handleGeneratePDF(q)}><FileDown className="w-3.5 h-3.5" /></Button>
                            {q.status !== "aprovada" && q.status !== "rejeitada" && (
                              <>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Aprovar" onClick={() => approve.mutate({ id: q.id })}><CheckCircle className="w-3.5 h-3.5" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500" title="Rejeitar" onClick={() => updateStatus.mutate({ id: q.id, status: "rejeitada" })}><XCircle className="w-3.5 h-3.5" /></Button>
                              </>
                            )}
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" title="Excluir cotação" onClick={() => { if (window.confirm(`Excluir a cotação ${q.quotationNumber}? Esta ação não pode ser desfeita.`)) deleteMutation.mutate({ id: q.id }); }}><Trash2 className="w-3.5 h-3.5" /></Button>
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

      {/* ── Dialog: Criar/Editar Cotação ─────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditId(null); setPendingFiles([]); } }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? "Editar Cotação" : "Nova Cotação"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Informações gerais */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Cliente</Label>
                <Select value={form.clientId || "__none__"} onValueChange={(v) => setForm({ ...form, clientId: v === "__none__" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Selecionar cliente" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sem cliente</SelectItem>
                    {clients.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Fornecedor</Label>
                <Select value={form.supplierId || "__none__"} onValueChange={(v) => setForm({ ...form, supplierId: v === "__none__" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Selecionar fornecedor" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sem fornecedor</SelectItem>
                    {suppliers.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Comprador *</Label>
                <Select value={form.buyerName || "__none__"} onValueChange={(v) => setForm({ ...form, buyerName: v === "__none__" ? "" : v as any })}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Selecionar</SelectItem>
                    {BUYERS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Forma de Pagamento</Label>
                <Select value={form.paymentMethod || "__none__"} onValueChange={(v) => setForm({ ...form, paymentMethod: v === "__none__" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Não definido</SelectItem>
                    {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Data de Entrega</Label>
                <Input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} />
              </div>
              <div className="space-y-1 col-span-2">
                <Label>Nº Cotação do Cliente <span className="text-xs text-muted-foreground font-normal">(referência enviada pelo cliente)</span></Label>
                <Input value={form.clientQuotationRef} onChange={(e) => setForm({ ...form, clientQuotationRef: e.target.value })} placeholder="Ex: COT-2026-0042, RFQ-123..." />
              </div>
          </div>

          {/* Produtos com cálculo automático */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-sm font-semibold">Produtos</Label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">Margem automática: 1,8x</span>
                  <Button variant="outline" size="sm" onClick={() => setItems((p) => [...p, { ...emptyItem }])} className="gap-1.5 h-7 text-xs">
                    <Plus className="w-3 h-3" />Adicionar
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                {/* Header da tabela de itens */}
                <div className="grid grid-cols-12 gap-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  <div className="col-span-3">Produto</div>
                  <div className="col-span-1">Un.</div>
                  <div className="col-span-2">Qtde</div>
                  <div className="col-span-2">Vl. Compra</div>
                  <div className="col-span-2 text-primary">Vl. Venda (1,8x)</div>
                  <div className="col-span-1">Obs.</div>
                  <div className="col-span-1"></div>
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 bg-muted/30 rounded-lg">
                    <div className="col-span-3">
                      <Input
                        value={item.productName}
                        onChange={(e) => updateItem(idx, "productName", e.target.value)}
                        list={`products-${idx}`}
                        placeholder="Nome do produto"
                        className="h-8 text-sm"
                      />
                      <datalist id={`products-${idx}`}>
                        {products.map((p) => <option key={p.id} value={p.name} />)}
                      </datalist>
                    </div>
                    <div className="col-span-1">
                      <Input value={item.unit} onChange={(e) => updateItem(idx, "unit", e.target.value)} className="h-8 text-sm" placeholder="UN" />
                    </div>
                    <div className="col-span-2">
                      <Input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(idx, "quantity", parseInt(e.target.value) || 1)} className="h-8 text-sm text-center font-semibold" />
                    </div>
                    <div className="col-span-2">
                      <Input
                        value={item.unitCostPrice}
                        onChange={(e) => updateItem(idx, "unitCostPrice", e.target.value)}
                        placeholder="0,00"
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        value={item.unitSalePrice || (item.unitCostPrice ? calcSale(item.unitCostPrice) : "")}
                        readOnly
                        className="h-8 text-sm font-semibold text-primary bg-primary/5 border-primary/20"
                      />
                    </div>
                    <div className="col-span-1">
                      <Input value={item.notes} onChange={(e) => updateItem(idx, "notes", e.target.value)} placeholder="Obs." className="h-8 text-xs" />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))} disabled={items.length === 1}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
                {/* Totais */}
                <div className="flex justify-end gap-6 px-2 pt-2 border-t">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Total Compra</p>
                    <p className="font-medium text-sm">
                      {fmt(items.reduce((s, i) => s + (parseFloat(i.unitCostPrice || "0") * i.quantity), 0))}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-primary font-semibold">Total Venda (1,8x)</p>
                    <p className="font-bold text-primary">
                      {fmt(items.reduce((s, i) => s + (parseFloat(calcSale(i.unitCostPrice || "0")) * i.quantity), 0))}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Observações */}
            <div className="space-y-1">
              <Label>Observações</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="Itens pendentes, condições especiais, informações adicionais..." />
            </div>

            {/* Anexos (para nova cotação) */}
            {!editId && (
              <div className="space-y-2">
                <Label>Anexos da cotação recebida</Label>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Clique para anexar imagens ou PDFs da cotação recebida</p>
                  <p className="text-xs text-muted-foreground mt-1">PNG, JPG, PDF — até 10MB por arquivo</p>
                </div>
                <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={handleFileSelect} />
                {pendingFiles.length > 0 && (
                  <div className="space-y-1">
                    {pendingFiles.map((f, i) => (
                      <div key={i} className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm">
                        <span className="truncate">{f.name}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setPendingFiles((p) => p.filter((_, j) => j !== i))}>
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={create.isPending || updateMutation.isPending || uploadingFiles}>
              {create.isPending || uploadingFiles ? "Salvando..." : editId ? "Salvar Alterações" : "Criar Cotação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog: Detalhes da Cotação ──────────────────────────────────────── */}
      <Dialog open={detailId !== null} onOpenChange={(v) => { if (!v) setDetailId(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {detail && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <DialogTitle className="flex items-center gap-2">
                    {detail.quotationNumber}
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_CONFIG[detail.status as keyof typeof STATUS_CONFIG]?.color}`}>
                      {STATUS_CONFIG[detail.status as keyof typeof STATUS_CONFIG]?.label}
                    </span>
                    {detail.ocStatus && (
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${OC_STATUS_CONFIG[detail.ocStatus as keyof typeof OC_STATUS_CONFIG]?.color}`}>
                        {OC_STATUS_CONFIG[detail.ocStatus as keyof typeof OC_STATUS_CONFIG]?.label}
                      </span>
                    )}
                  </DialogTitle>
                </div>
              </DialogHeader>

              <div className="space-y-5">
                {/* Dados gerais */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-muted-foreground">Cliente:</span> <span className="font-medium">{detail.clientName ?? "—"}</span></div>
                  <div><span className="text-muted-foreground">Fornecedor:</span> <span className="font-medium">{detail.supplierName ?? "—"}</span></div>
                  <div><span className="text-muted-foreground">Comprador:</span> <span className="font-medium">{detail.buyerName}</span></div>
                  <div><span className="text-muted-foreground">Pagamento:</span> <span className="font-medium">{detail.paymentMethod ?? "—"}</span></div>
                  <div><span className="text-muted-foreground">Entrega:</span> <span className="font-medium">{detail.deliveryDate ?? "—"}</span></div>
                  <div><span className="text-muted-foreground">Margem:</span> <span className="font-medium">{parseFloat(detail.margin).toFixed(1)}x</span></div>
                </div>

                {/* Itens */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Produtos</p>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 bg-muted/20">
                        <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground">Produto</th>
                        <th className="text-center px-2 py-2 text-xs font-semibold text-muted-foreground">Un.</th>
                        <th className="text-center px-2 py-2 text-xs font-semibold text-muted-foreground">Qtde</th>
                        <th className="text-right px-2 py-2 text-xs font-semibold text-muted-foreground">Vl. Compra</th>
                        <th className="text-right px-2 py-2 text-xs font-semibold text-primary">Vl. Venda</th>
                        <th className="text-right px-2 py-2 text-xs font-semibold text-primary">Total Venda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((item, i) => (
                        <tr key={i} className="border-b border-border/20">
                          <td className="px-3 py-2 font-medium">{item.productName}</td>
                          <td className="px-2 py-2 text-center text-muted-foreground">{item.unit}</td>
                          <td className="px-2 py-2 text-center">{item.quantity}</td>
                          <td className="px-2 py-2 text-right text-muted-foreground">{fmt(item.unitCostPrice)}</td>
                          <td className="px-2 py-2 text-right text-primary font-semibold">{fmt(item.unitSalePrice)}</td>
                          <td className="px-2 py-2 text-right text-primary font-bold">{fmt(item.totalSalePrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30">
                        <td colSpan={4} className="px-3 py-2 text-sm font-semibold text-right text-muted-foreground">TOTAL VENDA:</td>
                        <td colSpan={2} className="px-2 py-2 text-right text-primary font-bold text-base">{fmt(detail.totalSaleValue)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Observações */}
                {detail.notes && (
                  <div className="p-3 bg-muted/30 rounded-lg text-sm">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Observações</p>
                    <p>{detail.notes}</p>
                  </div>
                )}

                {/* Anexos */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Anexos ({detail.attachments.length})</p>
                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => fileInputRef.current?.click()}>
                      <Paperclip className="w-3 h-3" />Adicionar
                    </Button>
                    <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" className="hidden" onChange={handleFileSelect} />
                  </div>
                  {detail.attachments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum anexo.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {detail.attachments.map((att) => (
                        <div key={att.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg text-sm">
                          <a href={att.signedUrl} target="_blank" rel="noopener noreferrer" className="truncate text-primary hover:underline flex-1">
                            {att.fileName}
                          </a>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500 shrink-0" onClick={() => deleteAttachment.mutate({ id: att.id })}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Ações */}
                {detail.status !== "aprovada" && detail.status !== "rejeitada" && (
                  <div className="flex gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={() => handleGeneratePDF(detail as any)}>
                      <FileDown className="w-4 h-4" />Gerar PDF para Cliente
                    </Button>
                    <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700" onClick={() => approve.mutate({ id: detail.id })} disabled={approve.isPending}>
                      <CheckCircle className="w-4 h-4" />
                      {approve.isPending ? "Aprovando..." : "Aprovar → Gerar OC"}
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50" onClick={() => updateStatus.mutate({ id: detail.id, status: "rejeitada" })}>
                      <XCircle className="w-4 h-4" />Rejeitar
                    </Button>
                  </div>
                )}

                {/* Se aprovada: mostrar status da OC */}
                {detail.status === "aprovada" && detail.ocStatus && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm font-semibold text-green-800 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      Cotação aprovada — OC gerada
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <p className="text-sm text-green-700">Status da OC:</p>
                      <Select
                        value={detail.ocStatus}
                        onValueChange={(v) => updateStatus.mutate({ id: detail.id, ocStatus: v as any })}
                      >
                        <SelectTrigger className="h-7 w-44 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(OC_STATUS_CONFIG).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
