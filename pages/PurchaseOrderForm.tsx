import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateQuotationPDF } from "@/lib/generatePdf";
import { ArrowLeft, Plus, Trash2, FileDown } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { toast } from "sonner";

type Item = { productId?: number; productName: string; quantity: number; unitCostPrice: string; unitSalePrice: string; totalCostPrice: string; totalSalePrice: string };

const BUYERS = ["Kagila", "Virgílio", "Andressa"] as const;
const PAYMENT_METHODS = ["Boleto", "PIX", "Transferência", "Cartão de Crédito", "Cheque", "28 Dias", "30 Dias", "A Combinar"];
const MARGINS = [
  { value: "1.8", label: "1,8x — Padrão" },
  { value: "1.7", label: "1,7x — Reduzida" },
  { value: "1.6", label: "1,6x — Mínima" },
];
const STATUSES = [
  { value: "pendente", label: "Pendente" },
  { value: "aprovado", label: "Aprovado" },
  { value: "a_pagar", label: "A Pagar" },
  { value: "faturado", label: "Faturado" },
  { value: "finalizado", label: "Finalizado" },
  { value: "rejeitado", label: "Rejeitado" },
];

function calcItem(item: Item): Item {
  const qty = item.quantity || 0;
  const cost = parseFloat(item.unitCostPrice) || 0;
  const sale = parseFloat(item.unitSalePrice) || 0;
  return { ...item, totalCostPrice: (qty * cost).toFixed(2), totalSalePrice: (qty * sale).toFixed(2) };
}

function calcItemWithMargin(item: Item, changedField: keyof Item): Item {
  const qty = item.quantity || 0;
  const cost = parseFloat(item.unitCostPrice) || 0;
  const sale = parseFloat(item.unitSalePrice) || 0;
  return { ...item, totalCostPrice: (qty * cost).toFixed(2), totalSalePrice: (qty * sale).toFixed(2) };
}

export default function PurchaseOrderForm() {
  const { user } = useAuth();
  const params = useParams<{ id?: string }>();
  const [, navigate] = useLocation();
  const isEdit = !!params.id;
  const ocId = params.id ? parseInt(params.id) : undefined;

  const [form, setForm] = useState({
    clientId: "" as string,
    supplierId: "" as string,
    buyerName: "" as typeof BUYERS[number] | "",
    status: "pendente" as string,
    paymentMethod: "",
    deliveryDate: "",
    notes: "",
    responseTime: "",
    isWon: false,
  });
  const [items, setItems] = useState<Item[]>([{ productName: "", quantity: 1, unitCostPrice: "0", unitSalePrice: "0", totalCostPrice: "0", totalSalePrice: "0" }]);

  const [margin, setMargin] = useState("1.8");
  const utils = trpc.useUtils();
  const { data: clients = [] } = trpc.clients.list.useQuery(undefined, { enabled: !!user });
  const { data: suppliers = [] } = trpc.suppliers.list.useQuery(undefined, { enabled: !!user });
  const { data: products = [] } = trpc.products.list.useQuery(undefined, { enabled: !!user });
  const { data: existing } = trpc.purchaseOrders.get.useQuery({ id: ocId! }, { enabled: !!user && isEdit });

  useEffect(() => {
    if (existing) {
      setForm({
        clientId: existing.clientId ? String(existing.clientId) : "",
        supplierId: existing.supplierId ? String(existing.supplierId) : "",
        buyerName: existing.buyerName,
        status: existing.status,
        paymentMethod: existing.paymentMethod ?? "",
        deliveryDate: existing.deliveryDate ?? "",
        notes: existing.notes ?? "",
        responseTime: existing.responseTime ? String(existing.responseTime) : "",
        isWon: existing.isWon ?? false,
      });
      if (existing.items && existing.items.length > 0) {
        setItems(existing.items.map((i) => ({
          productId: i.productId ?? undefined,
          productName: i.productName,
          quantity: i.quantity,
          unitCostPrice: i.unitCostPrice,
          unitSalePrice: i.unitSalePrice,
          totalCostPrice: i.totalCostPrice,
          totalSalePrice: i.totalSalePrice,
        })));
      }
    }
  }, [existing]);

  const create = trpc.purchaseOrders.create.useMutation({
    onSuccess: (data) => { utils.purchaseOrders.list.invalidate(); toast.success(`OC ${data.ocNumber} criada!`); navigate("/compras"); }
  });
  const update = trpc.purchaseOrders.update.useMutation({
    onSuccess: () => { utils.purchaseOrders.list.invalidate(); toast.success("OC atualizada!"); navigate("/compras"); }
  });

  const totalCost = items.reduce((s, i) => s + parseFloat(i.totalCostPrice || "0"), 0);
  const totalSale = items.reduce((s, i) => s + parseFloat(i.totalSalePrice || "0"), 0);

  function updateItem(idx: number, field: keyof Item, value: string | number) {
    setItems((prev) => {
      const updated = [...prev];
      updated[idx] = calcItemWithMargin({ ...updated[idx], [field]: value }, field);
      return updated;
    });
  }

  function addItem() { setItems((prev) => [...prev, { productName: "", quantity: 1, unitCostPrice: "0", unitSalePrice: "0", totalCostPrice: "0", totalSalePrice: "0" }]); }
  function applyMarginToItem(idx: number) {
    setItems((prev) => {
      const updated = [...prev];
      const item = updated[idx];
      const cost = parseFloat(item.unitCostPrice) || 0;
      const m = parseFloat(margin);
      const sale = parseFloat((cost * m).toFixed(2));
      const qty = item.quantity || 0;
      updated[idx] = { ...item, unitSalePrice: sale.toFixed(2), totalCostPrice: (qty * cost).toFixed(2), totalSalePrice: (qty * sale).toFixed(2) };
      return updated;
    });
  }
  function applyMarginToAll() {
    setItems((prev) => prev.map((item) => {
      const cost = parseFloat(item.unitCostPrice) || 0;
      const m = parseFloat(margin);
      const sale = parseFloat((cost * m).toFixed(2));
      const qty = item.quantity || 0;
      return { ...item, unitSalePrice: sale.toFixed(2), totalCostPrice: (qty * cost).toFixed(2), totalSalePrice: (qty * sale).toFixed(2) };
    }));
  }
  function removeItem(idx: number) { setItems((prev) => prev.filter((_, i) => i !== idx)); }

  function handleSubmit() {
    if (!form.buyerName) return toast.error("Selecione o comprador");
    if (items.some((i) => !i.productName.trim())) return toast.error("Preencha o nome de todos os produtos");
    const payload = {
      clientId: form.clientId ? parseInt(form.clientId) : undefined,
      supplierId: form.supplierId ? parseInt(form.supplierId) : undefined,
      buyerName: form.buyerName as typeof BUYERS[number],
      status: form.status as any,
      paymentMethod: form.paymentMethod || undefined,
      deliveryDate: form.deliveryDate || undefined,
      notes: form.notes || undefined,
      responseTime: form.responseTime ? parseInt(form.responseTime) : undefined,
      isWon: form.isWon,
      purchaseValue: totalCost.toFixed(2),
      saleValue: totalSale.toFixed(2),
      items,
    };
    if (isEdit && ocId) update.mutate({ id: ocId, ...payload });
    else create.mutate(payload);
  }

  async function generatePDF() {
    const client = clients.find((c) => c.id === parseInt(form.clientId));
    const ocNum = existing?.ocNumber ?? "COTAÇÃO";
    await generateQuotationPDF({
      ocNumber: ocNum,
      clientName: client?.name,
      clientCnpj: client?.cnpj ?? undefined,
      clientEmail: client?.email ?? undefined,
      clientPhone: client?.phone ?? undefined,
      clientAddress: client?.address ?? undefined,
      buyerName: form.buyerName,
      deliveryDate: form.deliveryDate || undefined,
      paymentMethod: form.paymentMethod || undefined,
      notes: form.notes || undefined,
      items,
      totalSale,
    });
    toast.success("PDF de cotação gerado e baixado com sucesso!");
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div className="flex items-center gap-4">
        <Link href="/compras"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? `Editar OC ${existing?.ocNumber ?? ""}` : "Nova Ordem de Compra"}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{isEdit ? "Atualize os dados da ordem de compra" : "Preencha os dados para criar uma nova OC"}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main form */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3"><CardTitle className="text-base">Informações Gerais</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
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
                  <SelectTrigger><SelectValue placeholder="Selecionar comprador" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Selecionar</SelectItem>
                    {BUYERS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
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
              <div className="col-span-2 space-y-1">
                <Label>Observações</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
            </CardContent>
          </Card>

          {/* Items */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Produtos</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Margem:</span>
                  <Select value={margin} onValueChange={setMargin}>
                    <SelectTrigger className="h-7 w-36 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{MARGINS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" className="h-7 text-xs px-2" onClick={applyMarginToAll}>Todos</Button>
                  <Button variant="outline" size="sm" onClick={addItem} className="gap-1.5"><Plus className="w-3.5 h-3.5" />Adicionar</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end p-3 bg-muted/30 rounded-lg">
                  <div className="col-span-4 space-y-1">
                    <Label className="text-xs">Produto</Label>
                    <Input
                      value={item.productName}
                      onChange={(e) => updateItem(idx, "productName", e.target.value)}
                      list={`products-${idx}`}
                      placeholder="Nome do produto"
                    />
                    <datalist id={`products-${idx}`}>
                      {products.map((p) => <option key={p.id} value={p.name} />)}
                    </datalist>
                  </div>
                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs">Qtde</Label>
                    <Input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(idx, "quantity", parseInt(e.target.value) || 1)} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Custo Unit.</Label>
                    <Input
                      value={item.unitCostPrice === "0" ? "" : item.unitCostPrice}
                      onChange={(e) => updateItem(idx, "unitCostPrice", e.target.value)}
                      placeholder="0,00"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Venda Unit.</Label>
                    <Input
                      value={item.unitSalePrice === "0" ? "" : item.unitSalePrice}
                      onChange={(e) => updateItem(idx, "unitSalePrice", e.target.value)}
                      placeholder="→ aplicar margem"
                      className="text-primary font-semibold col-span-2"
                    />
                  </div>
                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs opacity-0">.</Label>
                    <Button variant="outline" size="sm" className="h-9 w-full text-xs font-bold text-primary border-primary/40 px-1" onClick={() => applyMarginToItem(idx)}>×{margin}</Button>
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Total Venda</Label>
                    <Input value={`R$ ${parseFloat(item.totalSalePrice).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} readOnly className="bg-muted/50 text-sm font-semibold" />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => removeItem(idx)} disabled={items.length === 1}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar summary */}
        <div className="space-y-4">
          <Card className="border-0 shadow-sm sticky top-6">
            <CardHeader className="pb-3"><CardTitle className="text-base">Resumo</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total de Compra</span>
                <span className="font-medium">R$ {totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total de Venda</span>
                <span className="font-semibold text-primary">R$ {totalSale.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Margem</span>
                <span className={`font-medium ${totalSale > 0 ? "text-green-700" : "text-muted-foreground"}`}>
                  {totalSale > 0 ? `${(((totalSale - totalCost) / totalSale) * 100).toFixed(1)}%` : "—"}
                </span>
              </div>
              <div className="flex justify-between text-sm border-t pt-3">
                <span className="text-muted-foreground">Itens</span>
                <span className="font-medium">{items.length}</span>
              </div>
              <div className="space-y-2 pt-2">
                <Button className="w-full" onClick={handleSubmit} disabled={create.isPending || update.isPending}>
                  {isEdit ? "Salvar Alterações" : "Criar OC"}
                </Button>
                <Button variant="outline" className="w-full gap-2" onClick={generatePDF}>
                  <FileDown className="w-4 h-4" />Gerar Cotação PDF
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
