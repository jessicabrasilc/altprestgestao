import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { quotations, quotationItems, quotationCounter } from "../drizzle/schema";

const MARGEM = 1.8;

// Itens extraídos da planilha Resp.Cot.nº0109.26-LABORATÓRIO.xlsx
// Orçamento 0109.26 | Data: 05/08/2026 | Fornecedor: LABORATÓRIO
// Álcool etílico com preço 0 (sem cotação de preço neste item)
const itens = [
  { nome: "ALCOOL ETILICO ANIDRO (ABSOLUTO) 99° G.L 1 LITRO", uni: "FRS", qtd: 5,  precoCompra: 0.00 },
  { nome: "PARAFINA HISTOLOGICA 1KG",                          uni: "PCT", qtd: 4,  precoCompra: 59.38 },
  { nome: "ESCOVA CITOLOGICA 3MM (PCT COM 100 UNIDADES)",      uni: "PCT", qtd: 2,  precoCompra: 94.91 },
  { nome: "LAMINA BORDA FOSCA CX C/ 50 UND",                  uni: "CX",  qtd: 12, precoCompra: 17.15 },
  { nome: "LAMINULA VIDRO MICROSCOPIA 24X24MM CX/1000",        uni: "CX",  qtd: 3,  precoCompra: 18.84 },
  { nome: "LAMINULA VIDRO MICROSCOPIA 24X32MM CX/1000",        uni: "CX",  qtd: 3,  precoCompra: 24.87 },
  { nome: "XILENO PA",                                         uni: "FRS", qtd: 4,  precoCompra: 91.93 },
];

async function main() {
  const db = drizzle(process.env.DATABASE_URL!);

  // Gerar número da cotação (COT-2026-XXXX)
  const year = new Date().getFullYear();
  const existing = await db.select().from(quotationCounter).where(eq(quotationCounter.year, year)).limit(1);
  let next = 1;
  if (existing.length > 0) {
    next = existing[0].lastNumber + 1;
    await db.update(quotationCounter).set({ lastNumber: next }).where(eq(quotationCounter.year, year));
  } else {
    await db.insert(quotationCounter).values({ year, lastNumber: 1 });
  }
  const quotationNumber = `COT-${year}-${String(next).padStart(4, "0")}`;

  // Calcular valores com margem
  const itensMapped = itens.map((item) => {
    const totalCompra  = parseFloat((item.precoCompra * item.qtd).toFixed(2));
    const precoVenda   = parseFloat((item.precoCompra * MARGEM).toFixed(2));
    const totalVenda   = parseFloat((precoVenda * item.qtd).toFixed(2));
    return { ...item, totalCompra, precoVenda, totalVenda };
  });

  const totalCostGeral = itensMapped.reduce((s, i) => s + i.totalCompra, 0);
  const totalSaleGeral = itensMapped.reduce((s, i) => s + i.totalVenda, 0);

  console.log(`\nCriando Cotação: ${quotationNumber}`);
  console.log(`Referência externa: 0109.26`);
  console.log(`Total Compra: R$ ${totalCostGeral.toFixed(2)}`);
  console.log(`Total Venda:  R$ ${totalSaleGeral.toFixed(2)} (margem ${MARGEM}x)`);
  console.log(`Itens: ${itensMapped.length}`);

  // Inserir a cotação
  const result = await db.insert(quotations).values({
    quotationNumber,
    clientQuotationRef: "0109.26",
    status: "recebida",
    buyerName: "Kagila",
    totalCostValue: totalCostGeral.toFixed(2),
    totalSaleValue: totalSaleGeral.toFixed(2),
    margin: MARGEM.toFixed(2),
    notes: "Cotação importada da planilha Resp.Cot.nº0109.26 - LABORATÓRIO | Data: 05/08/2026 | Válido por 15 dias",
  });
  const cotId = Number((result as any)[0].insertId);
  console.log(`Cotação inserida com ID: ${cotId}`);

  // Inserir itens
  for (const item of itensMapped) {
    await db.insert(quotationItems).values({
      quotationId: cotId,
      productName: item.nome,
      unit: item.uni,
      quantity: item.qtd,
      unitCostPrice: item.precoCompra.toFixed(2),
      unitSalePrice: item.precoVenda.toFixed(2),
      totalCostPrice: item.totalCompra.toFixed(2),
      totalSalePrice: item.totalVenda.toFixed(2),
    });
    console.log(`  + [${item.uni}x${item.qtd}] ${item.nome}`);
    console.log(`    Compra: R$${item.precoCompra.toFixed(2)} | Venda: R$${item.precoVenda.toFixed(2)} | Total Venda: R$${item.totalVenda.toFixed(2)}`);
  }

  console.log(`\n✅ Cotação ${quotationNumber} (Ref. 0109.26) cadastrada com sucesso!`);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Erro:", err);
  process.exit(1);
});
