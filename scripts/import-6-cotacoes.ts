import { getDb } from "../server/db";
import { quotations, quotationItems } from "../drizzle/schema";
import { desc, eq } from "drizzle-orm";
import fs from "fs";

const data = JSON.parse(fs.readFileSync("/home/ubuntu/cotacoes_data.json", "utf-8"));

const COTACOES = [
  { key: "0104-PAPELARIA",    ref: "0104.26", buyer: "Kagila"   as const, notes: "Papelaria" },
  { key: "0105-LIMPEZA",      ref: "0105.26", buyer: "Kagila"   as const, notes: "Limpeza" },
  { key: "0106-INSUMOS",      ref: "0106.26", buyer: "Kagila"   as const, notes: "Insumos" },
  { key: "0107-MEDICAMENTOS", ref: "0107.26", buyer: "Kagila"   as const, notes: "Medicamentos" },
  { key: "0108-SANEANTES",    ref: "0108.26", buyer: "Kagila"   as const, notes: "Saneantes" },
  { key: "0109-LABORATORIO",  ref: "0109.26", buyer: "Kagila"   as const, notes: "Laboratório" },
];

async function main() {
  const db = await getDb();
  if (!db) { console.error("❌ DB não disponível"); process.exit(1); }

  for (const cot of COTACOES) {
    // Verificar duplicata
    const existing = await db
      .select({ id: quotations.id, num: quotations.quotationNumber })
      .from(quotations)
      .where(eq(quotations.clientQuotationRef, cot.ref))
      .limit(1);

    if (existing.length > 0) {
      console.log(`⚠️  Ref ${cot.ref} já existe: ${existing[0].num} — pulando`);
      continue;
    }

    const cotData = data[cot.key];
    if (!cotData || cotData.items.length === 0) {
      console.log(`❌ Dados não encontrados para ${cot.key}`);
      continue;
    }

    // Gerar número sequencial
    const year = new Date().getFullYear();
    const last = await db.select({ num: quotations.quotationNumber }).from(quotations).orderBy(desc(quotations.id)).limit(1);
    let seq = 1;
    if (last.length > 0) {
      const match = last[0].num.match(/COT-\d{4}-(\d+)/);
      if (match) seq = parseInt(match[1]) + 1;
    }
    const quotationNumber = `COT-${year}-${String(seq).padStart(4, "0")}`;

    console.log(`Criando ${quotationNumber} (ref ${cot.ref}) — ${cotData.items.length} itens...`);

    const [result] = await db.insert(quotations).values({
      quotationNumber,
      clientQuotationRef: cot.ref,
      status: "recebida",
      buyerName: cot.buyer,
      totalCostValue: String(cotData.total_purchase),
      totalSaleValue: String(cotData.total_sale),
      margin: "1.80",
      notes: cot.notes,
    });

    const quotationId = (result as any).insertId;

    // Inserir itens em lotes de 50
    for (let i = 0; i < cotData.items.length; i += 50) {
      const batch = cotData.items.slice(i, i + 50);
      await db.insert(quotationItems).values(
        batch.map((item: any) => ({
          quotationId,
          productName: item.productName,
          unit: "UN",
          quantity: Math.round(item.quantity),
          unitCostPrice: String(item.unitPurchasePrice),
          unitSalePrice: String(item.unitSalePrice),
          totalCostPrice: String(item.totalPurchase),
          totalSalePrice: String(item.totalSale),
        }))
      );
    }

    console.log(`✅ ${quotationNumber} — Compra: R$ ${cotData.total_purchase.toFixed(2)} | Venda: R$ ${cotData.total_sale.toFixed(2)}`);
  }

  console.log("\n🎉 Importação concluída!");
  process.exit(0);
}

main().catch((e) => { console.error("❌ Erro:", e.message || e); process.exit(1); });
