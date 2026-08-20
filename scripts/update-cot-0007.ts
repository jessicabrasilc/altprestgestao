import { drizzle } from "drizzle-orm/mysql2";
import { eq, like } from "drizzle-orm";
import { clients, suppliers, quotations } from "../drizzle/schema";

async function main() {
  const db = drizzle(process.env.DATABASE_URL!);

  // Buscar cliente DESAM
  const clientRows = await db.select({ id: clients.id, name: clients.name })
    .from(clients)
    .where(like(clients.name, "%DESAM%"))
    .limit(5);
  console.log("Clientes DESAM encontrados:", clientRows);

  // Buscar fornecedor ALTPREST
  const supplierRows = await db.select({ id: suppliers.id, name: suppliers.name })
    .from(suppliers)
    .where(like(suppliers.name, "%ALTPREST%"))
    .limit(5);
  console.log("Fornecedores ALTPREST encontrados:", supplierRows);

  // Buscar a cotação COT-2026-0007
  const cotRows = await db.select({ id: quotations.id, quotationNumber: quotations.quotationNumber })
    .from(quotations)
    .where(eq(quotations.quotationNumber, "COT-2026-0007"))
    .limit(1);
  console.log("Cotação COT-2026-0007:", cotRows);

  if (cotRows.length === 0) {
    console.error("❌ Cotação não encontrada!");
    process.exit(1);
  }

  const cotId = cotRows[0].id;

  // Definir IDs
  const clientId = clientRows.length > 0 ? clientRows[0].id : null;
  const supplierId = supplierRows.length > 0 ? supplierRows[0].id : null;

  if (!clientId) {
    console.log("⚠️  Cliente DESAM não encontrado no cadastro. Criando...");
    const res = await db.insert(clients).values({
      name: "DESAM",
      type: "recorrente",
    });
    const newClientId = Number((res as any)[0].insertId);
    console.log(`✅ Cliente DESAM criado com ID: ${newClientId}`);
    await db.update(quotations).set({ clientId: newClientId }).where(eq(quotations.id, cotId));
  } else {
    await db.update(quotations).set({ clientId }).where(eq(quotations.id, cotId));
    console.log(`✅ Cliente atualizado: ${clientRows[0].name} (ID: ${clientId})`);
  }

  if (!supplierId) {
    console.log("⚠️  Fornecedor ALTPREST não encontrado no cadastro. Criando...");
    const res = await db.insert(suppliers).values({
      name: "ALTPREST COMÉRCIO E REPRESENTAÇÕES",
    });
    const newSupplierId = Number((res as any)[0].insertId);
    console.log(`✅ Fornecedor ALTPREST criado com ID: ${newSupplierId}`);
    await db.update(quotations).set({ supplierId: newSupplierId }).where(eq(quotations.id, cotId));
  } else {
    await db.update(quotations).set({ supplierId }).where(eq(quotations.id, cotId));
    console.log(`✅ Fornecedor atualizado: ${supplierRows[0].name} (ID: ${supplierId})`);
  }

  console.log("\n✅ Cotação COT-2026-0007 atualizada com sucesso!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Erro:", err);
  process.exit(1);
});
