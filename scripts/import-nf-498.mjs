import { drizzle } from "drizzle-orm/mysql2";
import { eq, like, or } from "drizzle-orm";

// Dados extraídos da NF 000.000.498 - Série 3 - Folha 2 de 2
const NF_REF = "NF 000.000.498";

const produtos = [
  {
    cod: "198629",
    nome: "FORMOL LIQ. 10 C/ 1LITRO",
    fabricante: "ANTARES",
    unidade: "L",
    lotes: [
      { lote: "040626", validade: "2027-07-01", fabricacao: "2026-06-04", qtd: 1, precoUnit: 5.78 },
      { lote: "020326", validade: "2027-03-01", fabricacao: "2026-03-01", qtd: 9, precoUnit: 5.78 },
    ],
  },
  {
    cod: "213319",
    nome: "FUMARATO QUETIAPINA 25MG CPR GEN",
    fabricante: "BIOLAB",
    unidade: "CP",
    lotes: [
      { lote: "60502433", validade: "2029-06-01", fabricacao: "2026-06-09", qtd: 450, precoUnit: 0.14 },
    ],
  },
  {
    cod: "211807",
    nome: "LEVOTIROXINA SOD 100MCG CPR GEN",
    fabricante: "MERCK",
    unidade: "CP",
    lotes: [
      { lote: "BR187319", validade: "2027-05-01", fabricacao: "2026-05-26", qtd: 90, precoUnit: 0.27 },
    ],
  },
  {
    cod: "211560",
    nome: "LEVOTIROXINA SOD 25MCG CPR GEN",
    fabricante: "MERCK",
    unidade: "CP",
    lotes: [
      { lote: "MS3351", validade: "2027-07-01", fabricacao: "2026-06-21", qtd: 210, precoUnit: 0.335 },
    ],
  },
  {
    cod: "212321",
    nome: "LEVOTIROXINA SOD 50MCG CPR GEN",
    fabricante: "MERCK",
    unidade: "CP",
    lotes: [
      { lote: "BR187310", validade: "2027-06-01", fabricacao: "2026-05-06", qtd: 90, precoUnit: 0.296 },
    ],
  },
  {
    cod: "211998",
    nome: "LEVOTIROXINA SOD 75MCG CPR GEN",
    fabricante: "MERCK",
    unidade: "CP",
    lotes: [
      { lote: "BR183320", validade: "2027-06-01", fabricacao: "2026-02-24", qtd: 90, precoUnit: 0.2337 },
    ],
  },
  {
    cod: "211334",
    nome: "MIRTAZAPINA 30MG CPR REV GEN",
    fabricante: "PRATI",
    unidade: "CP",
    lotes: [
      { lote: "26D01D", validade: "2028-04-01", fabricacao: "2026-04-02", qtd: 180, precoUnit: 0.632 },
    ],
  },
  {
    cod: "138665",
    nome: "NISTATINA 100.000UI 50ML + CONTA GOTAS GEN",
    fabricante: "PRATI",
    unidade: "FR",
    lotes: [
      { lote: "26D56S", validade: "2027-10-01", fabricacao: "2026-04-14", qtd: 15, precoUnit: 4.20 },
    ],
  },
  {
    cod: "209946",
    nome: "PREGABALINA 75MG CPR GEN",
    fabricante: "GERMED",
    unidade: "CP",
    lotes: [
      { lote: "4R7474", validade: "2027-03-01", fabricacao: "2025-03-01", qtd: 420, precoUnit: 0.224 },
    ],
  },
  {
    cod: "209558",
    nome: "SERTRALINA 100MG CPR GEN",
    fabricante: "PRATI",
    unidade: "CP",
    lotes: [
      { lote: "25F23R", validade: "2027-06-01", fabricacao: "2025-06-03", qtd: 300, precoUnit: 0.384 },
    ],
  },
  {
    cod: "106890",
    nome: "SINVASTATINA 20MG CPR GEN",
    fabricante: "CIMED",
    unidade: "CP",
    lotes: [
      { lote: "2526445", validade: "2027-10-01", fabricacao: "2025-10-27", qtd: 210, precoUnit: 0.085 },
    ],
  },
  {
    cod: "150097",
    nome: "SONDA NASOGASTR. LONGA 10 MEDSONDA",
    fabricante: "MEDSONDA",
    unidade: "UN",
    lotes: [
      { lote: "85813", validade: "2030-07-06", fabricacao: "2026-06-06", qtd: 10, precoUnit: 0.931 },
    ],
  },
  {
    cod: "138920",
    nome: "SONDA NASOGASTR. LONGA 12 MEDSONDA",
    fabricante: "MEDSONDA",
    unidade: "UN",
    lotes: [
      { lote: "84861", validade: "2030-04-20", fabricacao: "2026-06-04", qtd: 10, precoUnit: 1.054 },
    ],
  },
  {
    cod: "172371",
    nome: "SONDA NASOGASTR. LONGA 14 MEDSONDA",
    fabricante: "MEDSONDA",
    unidade: "UN",
    lotes: [
      { lote: "85155", validade: "2030-05-08", fabricacao: "2026-05-08", qtd: 10, precoUnit: 1.14 },
    ],
  },
];

async function main() {
  const db = drizzle(process.env.DATABASE_URL);

  // Import schema dynamically
  const { products, batches, stockMovements } = await import("../drizzle/schema.js");

  let totalCriados = 0;
  let totalExistentes = 0;
  let totalLotes = 0;
  let totalMovimentacoes = 0;

  for (const p of produtos) {
    // Verificar se o produto já existe pelo SKU ou nome similar
    const existentes = await db.select()
      .from(products)
      .where(
        or(
          eq(products.sku, p.cod),
          like(products.name, `%${p.nome.substring(0, 20)}%`)
        )
      )
      .limit(1);

    let produtoId;

    if (existentes.length > 0) {
      produtoId = existentes[0].id;
      totalExistentes++;
      console.log(`✓ Produto existente: [${p.cod}] ${p.nome} (ID: ${produtoId})`);
    } else {
      // Criar o produto
      const res = await db.insert(products).values({
        name: p.nome,
        manufacturer: p.fabricante,
        sku: p.cod,
        unit: p.unidade,
        currentStock: 0,
        minStock: 0,
        costPrice: p.lotes[0]?.precoUnit?.toFixed(2) ?? null,
        active: true,
      });
      produtoId = Number(res[0].insertId);
      totalCriados++;
      console.log(`+ Produto criado: [${p.cod}] ${p.nome} (ID: ${produtoId})`);
    }

    // Cadastrar lotes e movimentações de entrada
    for (const l of p.lotes) {
      // Criar lote
      const batchRes = await db.insert(batches).values({
        productId: produtoId,
        batchNumber: l.lote,
        quantity: l.qtd,
        expiryDate: l.validade,
        manufactureDate: l.fabricacao,
        notes: `Importado da ${NF_REF}`,
      });
      const batchId = Number(batchRes[0].insertId);
      totalLotes++;

      // Registrar movimentação de entrada
      await db.insert(stockMovements).values({
        productId: produtoId,
        batchId: batchId,
        type: "in",
        quantity: l.qtd,
        reason: "Entrada por nota fiscal",
        reference: NF_REF,
        notes: `Lote: ${l.lote} | Validade: ${l.validade} | Fabricação: ${l.fabricacao}`,
      });
      totalMovimentacoes++;

      // Atualizar estoque do produto
      await db.execute(
        `UPDATE products SET currentStock = currentStock + ${l.qtd} WHERE id = ${produtoId}`
      );

      console.log(`  → Lote ${l.lote}: ${l.qtd} ${p.unidade} | Validade: ${l.validade}`);
    }
  }

  console.log("\n=== RESUMO ===");
  console.log(`Produtos criados:    ${totalCriados}`);
  console.log(`Produtos existentes: ${totalExistentes}`);
  console.log(`Lotes cadastrados:   ${totalLotes}`);
  console.log(`Movimentações:       ${totalMovimentacoes}`);
  console.log("✅ Importação concluída!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Erro na importação:", err);
  process.exit(1);
});
