import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  quotations, quotationItems, quotationAttachments, quotationCounter,
  purchaseOrders, purchaseOrderItems, ocCounter, clients, suppliers,
} from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { storagePut, storageGet } from "../storage";

const MARGIN = 1.8;

// Gera número sequencial COT-YYYY-NNNN
async function nextQuotationNumber(db: Awaited<ReturnType<typeof getDb>>): Promise<string> {
  if (!db) throw new Error("DB unavailable");
  const year = new Date().getFullYear();
  const rows = await db.select().from(quotationCounter).where(eq(quotationCounter.year, year)).limit(1);
  if (rows.length === 0) {
    await db.insert(quotationCounter).values({ year, lastNumber: 1 });
    return `COT-${year}-0001`;
  }
  const next = rows[0].lastNumber + 1;
  await db.update(quotationCounter).set({ lastNumber: next }).where(eq(quotationCounter.year, year));
  return `COT-${year}-${String(next).padStart(4, "0")}`;
}

// Gera número sequencial OC-YYYY-NNNN
async function nextOcNumber(db: Awaited<ReturnType<typeof getDb>>): Promise<string> {
  if (!db) throw new Error("DB unavailable");
  const year = new Date().getFullYear();
  const rows = await db.select().from(ocCounter).where(eq(ocCounter.year, year)).limit(1);
  if (rows.length === 0) {
    await db.insert(ocCounter).values({ year, lastNumber: 1 });
    return `OC-${year}-0001`;
  }
  const next = rows[0].lastNumber + 1;
  await db.update(ocCounter).set({ lastNumber: next }).where(eq(ocCounter.year, year));
  return `OC-${year}-${String(next).padStart(4, "0")}`;
}

const itemSchema = z.object({
  productId: z.number().optional(),
  productName: z.string().min(1),
  unit: z.string().default("UN"),
  quantity: z.number().min(1),
  unitCostPrice: z.string(),   // valor de compra (digitado pelo comprador)
  notes: z.string().optional(),
});

export const quotationsRouter = router({
  // ── Listar ───────────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["recebida", "enviada", "aprovada", "rejeitada"]).optional(),
      ocStatus: z.enum(["em_aprovacao", "em_aberto", "pendente", "pago"]).optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: quotations.id,
          quotationNumber: quotations.quotationNumber,
          clientQuotationRef: quotations.clientQuotationRef,
          status: quotations.status,
          ocStatus: quotations.ocStatus,
          buyerName: quotations.buyerName,
          paymentMethod: quotations.paymentMethod,
          deliveryDate: quotations.deliveryDate,
          totalCostValue: quotations.totalCostValue,
          totalSaleValue: quotations.totalSaleValue,
          margin: quotations.margin,
          notes: quotations.notes,
          purchaseOrderId: quotations.purchaseOrderId,
          createdAt: quotations.createdAt,
          updatedAt: quotations.updatedAt,
          clientId: quotations.clientId,
          supplierId: quotations.supplierId,
          clientName: clients.name,
          supplierName: suppliers.name,
        })
        .from(quotations)
        .leftJoin(clients, eq(quotations.clientId, clients.id))
        .leftJoin(suppliers, eq(quotations.supplierId, suppliers.id))
        .orderBy(desc(quotations.createdAt));
      let result = rows;
      if (input?.status) result = result.filter((r) => r.status === input.status);
      if (input?.ocStatus) result = result.filter((r) => r.ocStatus === input.ocStatus);
      return result;
    }),

  // ── Buscar por ID ─────────────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const rows = await db
        .select({
          id: quotations.id,
          quotationNumber: quotations.quotationNumber,
          clientQuotationRef: quotations.clientQuotationRef,
          status: quotations.status,
          ocStatus: quotations.ocStatus,
          buyerName: quotations.buyerName,
          paymentMethod: quotations.paymentMethod,
          deliveryDate: quotations.deliveryDate,
          totalCostValue: quotations.totalCostValue,
          totalSaleValue: quotations.totalSaleValue,
          margin: quotations.margin,
          notes: quotations.notes,
          purchaseOrderId: quotations.purchaseOrderId,
          createdAt: quotations.createdAt,
          clientId: quotations.clientId,
          supplierId: quotations.supplierId,
          clientName: clients.name,
          clientCnpj: clients.cnpj,
          clientAddress: clients.address,
          clientPhone: clients.phone,
          clientEmail: clients.email,
          supplierName: suppliers.name,
        })
        .from(quotations)
        .leftJoin(clients, eq(quotations.clientId, clients.id))
        .leftJoin(suppliers, eq(quotations.supplierId, suppliers.id))
        .where(eq(quotations.id, input.id))
        .limit(1);
      if (!rows[0]) return null;
      const items = await db.select().from(quotationItems).where(eq(quotationItems.quotationId, input.id));
      const attachments = await db.select().from(quotationAttachments).where(eq(quotationAttachments.quotationId, input.id));
      // Gerar URLs assinadas para os anexos
      const attachmentsWithUrls = await Promise.all(
        attachments.map(async (a) => {
          try {
            const { url } = await storageGet(a.fileKey);
            return { ...a, signedUrl: url };
          } catch {
            return { ...a, signedUrl: a.fileUrl };
          }
        })
      );
      return { ...rows[0], items, attachments: attachmentsWithUrls };
    }),

  // ── Criar cotação ─────────────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      clientId: z.number().optional(),
      supplierId: z.number().optional(),
      buyerName: z.enum(["Kagila", "Virgílio", "Andressa"]),
      paymentMethod: z.string().optional(),
      deliveryDate: z.string().optional(),
      notes: z.string().optional(),
      clientQuotationRef: z.string().optional(),
      margin: z.number().default(1.8),
      items: z.array(itemSchema),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const quotationNumber = await nextQuotationNumber(db);
      const margin = input.margin ?? MARGIN;

      // Calcular totais com margem automática
      const processedItems = input.items.map((item) => {
        const cost = parseFloat(item.unitCostPrice) || 0;
        const sale = parseFloat((cost * margin).toFixed(2));
        const qty = item.quantity;
        return {
          ...item,
          unitCostPrice: cost.toFixed(2),
          unitSalePrice: sale.toFixed(2),
          totalCostPrice: (cost * qty).toFixed(2),
          totalSalePrice: (sale * qty).toFixed(2),
        };
      });

      const totalCost = processedItems.reduce((s, i) => s + parseFloat(i.totalCostPrice), 0);
      const totalSale = processedItems.reduce((s, i) => s + parseFloat(i.totalSalePrice), 0);

      const [result] = await db.insert(quotations).values({
        quotationNumber,
        status: "recebida",
        clientId: input.clientId ?? null,
        supplierId: input.supplierId ?? null,
        buyerName: input.buyerName,
        paymentMethod: input.paymentMethod ?? null,
        deliveryDate: input.deliveryDate ?? null,
        totalCostValue: totalCost.toFixed(2),
        totalSaleValue: totalSale.toFixed(2),
        margin: margin.toFixed(2),
        notes: input.notes ?? null,
        clientQuotationRef: input.clientQuotationRef ?? null,
      });
      const quotationId = Number(result.insertId);

      if (processedItems.length > 0) {
        for (const item of processedItems) {
          await db.insert(quotationItems).values({
            quotationId,
            productId: item.productId ?? null,
            productName: item.productName,
            unit: item.unit,
            quantity: item.quantity,
            unitCostPrice: item.unitCostPrice,
            unitSalePrice: item.unitSalePrice,
            totalCostPrice: item.totalCostPrice,
            totalSalePrice: item.totalSalePrice,
            notes: item.notes ?? null,
          });
        }
      }

      return { id: quotationId, quotationNumber };
    }),

  // ── Atualizar cotação ─────────────────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      clientId: z.number().optional().nullable(),
      supplierId: z.number().optional().nullable(),
      buyerName: z.enum(["Kagila", "Virgílio", "Andressa"]).optional(),
      paymentMethod: z.string().optional().nullable(),
      deliveryDate: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      clientQuotationRef: z.string().optional().nullable(),
      margin: z.number().optional(),
      items: z.array(itemSchema).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const { id, items, margin: marginInput, ...rest } = input;
      const margin = marginInput ?? MARGIN;

      const updateData: Record<string, unknown> = { ...rest };
      if (marginInput !== undefined) updateData.margin = margin.toFixed(2);

      if (items) {
        const processedItems = items.map((item) => {
          const cost = parseFloat(item.unitCostPrice) || 0;
          const sale = parseFloat((cost * margin).toFixed(2));
          const qty = item.quantity;
          return {
            ...item,
            unitCostPrice: cost.toFixed(2),
            unitSalePrice: sale.toFixed(2),
            totalCostPrice: (cost * qty).toFixed(2),
            totalSalePrice: (sale * qty).toFixed(2),
          };
        });
        const totalCost = processedItems.reduce((s, i) => s + parseFloat(i.totalCostPrice), 0);
        const totalSale = processedItems.reduce((s, i) => s + parseFloat(i.totalSalePrice), 0);
        updateData.totalCostValue = totalCost.toFixed(2);
        updateData.totalSaleValue = totalSale.toFixed(2);

        await db.delete(quotationItems).where(eq(quotationItems.quotationId, id));
        for (const item of processedItems) {
          await db.insert(quotationItems).values({
            quotationId: id,
            productId: item.productId ?? null,
            productName: item.productName,
            unit: item.unit,
            quantity: item.quantity,
            unitCostPrice: item.unitCostPrice,
            unitSalePrice: item.unitSalePrice,
            totalCostPrice: item.totalCostPrice,
            totalSalePrice: item.totalSalePrice,
            notes: item.notes ?? null,
          });
        }
      }

      if (Object.keys(updateData).length > 0) {
        await db.update(quotations).set(updateData).where(eq(quotations.id, id));
      }
      return { success: true };
    }),

  // ── Mudar status ──────────────────────────────────────────────────────────
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["recebida", "enviada", "aprovada", "rejeitada"]).optional(),
      ocStatus: z.enum(["em_aprovacao", "em_aberto", "pendente", "pago"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const updateData: Record<string, unknown> = {};
      if (input.status) updateData.status = input.status;
      if (input.ocStatus) updateData.ocStatus = input.ocStatus;
      await db.update(quotations).set(updateData).where(eq(quotations.id, input.id));
      return { success: true };
    }),

  // ── Aprovar cotação → gera OC automaticamente ─────────────────────────────
  approve: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      // Buscar cotação completa
      const [quot] = await db.select().from(quotations).where(eq(quotations.id, input.id)).limit(1);
      if (!quot) throw new Error("Cotação não encontrada");
      if (quot.status === "aprovada") throw new Error("Cotação já aprovada");

      const items = await db.select().from(quotationItems).where(eq(quotationItems.quotationId, input.id));

      // Gerar OC
      const ocNumber = await nextOcNumber(db);
      const [ocResult] = await db.insert(purchaseOrders).values({
        ocNumber,
        status: "pendente",
        clientId: quot.clientId ?? null,
        supplierId: quot.supplierId ?? null,
        buyerName: quot.buyerName,
        paymentMethod: quot.paymentMethod ?? null,
        deliveryDate: quot.deliveryDate ?? null,
        purchaseValue: quot.totalCostValue,
        saleValue: quot.totalSaleValue,
        notes: quot.notes ?? null,
        isWon: true,
      });
      const ocId = Number(ocResult.insertId);

      // Inserir itens na OC
      for (const item of items) {
        await db.insert(purchaseOrderItems).values({
          purchaseOrderId: ocId,
          productId: item.productId ?? null,
          productName: item.productName,
          quantity: item.quantity,
          unitCostPrice: item.unitCostPrice,
          unitSalePrice: item.unitSalePrice,
          totalCostPrice: item.totalCostPrice,
          totalSalePrice: item.totalSalePrice,
        });
      }

      // Atualizar cotação: aprovada + ocStatus em_aprovacao + vincular OC
      await db.update(quotations).set({
        status: "aprovada",
        ocStatus: "em_aprovacao",
        purchaseOrderId: ocId,
      }).where(eq(quotations.id, input.id));

      return { success: true, ocNumber, ocId };
    }),

  // ── Upload de anexo ───────────────────────────────────────────────────────
  uploadAttachment: protectedProcedure
    .input(z.object({
      quotationId: z.number(),
      fileName: z.string(),
      fileBase64: z.string(),   // base64 da imagem/PDF
      mimeType: z.string(),
      fileSize: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      // Decodificar base64 e fazer upload para S3
      const buffer = Buffer.from(input.fileBase64, "base64");
      const key = `quotations/${input.quotationId}/${Date.now()}-${input.fileName}`;
      const { key: savedKey, url } = await storagePut(key, buffer, input.mimeType);

      const [result] = await db.insert(quotationAttachments).values({
        quotationId: input.quotationId,
        fileName: input.fileName,
        fileUrl: url,
        fileKey: savedKey,
        mimeType: input.mimeType,
        fileSize: input.fileSize ?? null,
      });

      return { id: Number(result.insertId), fileUrl: url, fileName: input.fileName };
    }),

  // ── Remover anexo ─────────────────────────────────────────────────────────
  deleteAttachment: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.delete(quotationAttachments).where(eq(quotationAttachments.id, input.id));
      return { success: true };
    }),

  // ── Excluir cotação ───────────────────────────────────────────────────────
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.delete(quotations).where(eq(quotations.id, input.id));
      return { success: true };
    }),
});
