import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { clients, ocCounter, products, purchaseOrderItems, purchaseOrders, suppliers } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

async function generateOcNumber(db: Awaited<ReturnType<typeof import("../db").getDb>>): Promise<string> {
  if (!db) throw new Error("DB unavailable");
  const year = new Date().getFullYear();
  const existing = await db.select().from(ocCounter).where(eq(ocCounter.year, year)).limit(1);
  let next = 1;
  if (existing.length > 0) {
    next = existing[0].lastNumber + 1;
    await db.update(ocCounter).set({ lastNumber: next }).where(eq(ocCounter.year, year));
  } else {
    await db.insert(ocCounter).values({ year, lastNumber: 1 });
  }
  return `OC-${year}-${String(next).padStart(4, "0")}`;
}

const ocStatusEnum = z.enum(["pendente", "aprovado", "a_pagar", "faturado", "finalizado", "rejeitado"]);
const buyerEnum = z.enum(["Kagila", "Virgílio", "Andressa"]);

const itemSchema = z.object({
  productId: z.number().optional(),
  productName: z.string().min(1),
  quantity: z.number().min(1),
  unitCostPrice: z.string(),
  unitSalePrice: z.string(),
  totalCostPrice: z.string(),
  totalSalePrice: z.string(),
});

export const purchaseOrdersRouter = router({
  list: protectedProcedure
    .input(z.object({
      status: ocStatusEnum.optional(),
      buyerName: buyerEnum.optional(),
      clientId: z.number().optional(),
      supplierId: z.number().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      limit: z.number().optional(),
      offset: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: purchaseOrders.id,
          ocNumber: purchaseOrders.ocNumber,
          status: purchaseOrders.status,
          buyerName: purchaseOrders.buyerName,
          paymentMethod: purchaseOrders.paymentMethod,
          deliveryDate: purchaseOrders.deliveryDate,
          purchaseValue: purchaseOrders.purchaseValue,
          saleValue: purchaseOrders.saleValue,
          notes: purchaseOrders.notes,
          isWon: purchaseOrders.isWon,
          responseTime: purchaseOrders.responseTime,
          createdAt: purchaseOrders.createdAt,
          updatedAt: purchaseOrders.updatedAt,
          clientId: purchaseOrders.clientId,
          supplierId: purchaseOrders.supplierId,
          clientName: clients.name,
          supplierName: suppliers.name,
        })
        .from(purchaseOrders)
        .leftJoin(clients, eq(purchaseOrders.clientId, clients.id))
        .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
        .orderBy(desc(purchaseOrders.createdAt))
        .limit(input?.limit ?? 200)
        .offset(input?.offset ?? 0);

      return rows.filter((r) => {
        if (input?.status && r.status !== input.status) return false;
        if (input?.buyerName && r.buyerName !== input.buyerName) return false;
        if (input?.clientId && r.clientId !== input.clientId) return false;
        if (input?.supplierId && r.supplierId !== input.supplierId) return false;
        return true;
      });
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const rows = await db
        .select({
          id: purchaseOrders.id,
          ocNumber: purchaseOrders.ocNumber,
          status: purchaseOrders.status,
          buyerName: purchaseOrders.buyerName,
          paymentMethod: purchaseOrders.paymentMethod,
          deliveryDate: purchaseOrders.deliveryDate,
          purchaseValue: purchaseOrders.purchaseValue,
          saleValue: purchaseOrders.saleValue,
          notes: purchaseOrders.notes,
          isWon: purchaseOrders.isWon,
          responseTime: purchaseOrders.responseTime,
          createdAt: purchaseOrders.createdAt,
          clientId: purchaseOrders.clientId,
          supplierId: purchaseOrders.supplierId,
          clientName: clients.name,
          supplierName: suppliers.name,
          clientEmail: clients.email,
          clientPhone: clients.phone,
          clientAddress: clients.address,
          clientCnpj: clients.cnpj,
        })
        .from(purchaseOrders)
        .leftJoin(clients, eq(purchaseOrders.clientId, clients.id))
        .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
        .where(eq(purchaseOrders.id, input.id))
        .limit(1);

      if (!rows[0]) return null;
      const items = await db
        .select()
        .from(purchaseOrderItems)
        .where(eq(purchaseOrderItems.purchaseOrderId, input.id));

      return { ...rows[0], items };
    }),

  create: protectedProcedure
    .input(z.object({
      clientId: z.number().optional(),
      supplierId: z.number().optional(),
      buyerName: buyerEnum,
      paymentMethod: z.string().optional(),
      deliveryDate: z.string().optional(),
      purchaseValue: z.string(),
      saleValue: z.string(),
      notes: z.string().optional(),
      responseTime: z.number().optional(),
      isWon: z.boolean().optional(),
      items: z.array(itemSchema),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const ocNumber = await generateOcNumber(db);
      const { items, ...ocData } = input;
      const result = await db.insert(purchaseOrders).values({ ...ocData, ocNumber });
      const ocId = Number(result[0].insertId);
      if (items.length > 0) {
        await db.insert(purchaseOrderItems).values(
          items.map((item) => ({ ...item, purchaseOrderId: ocId }))
        );
      }
      return { id: ocId, ocNumber };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: ocStatusEnum.optional(),
      clientId: z.number().optional(),
      supplierId: z.number().optional(),
      buyerName: buyerEnum.optional(),
      paymentMethod: z.string().optional(),
      deliveryDate: z.string().optional(),
      purchaseValue: z.string().optional(),
      saleValue: z.string().optional(),
      notes: z.string().optional(),
      responseTime: z.number().optional(),
      isWon: z.boolean().optional(),
      items: z.array(itemSchema).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const { id, items, ...data } = input;
      await db.update(purchaseOrders).set(data).where(eq(purchaseOrders.id, id));
      if (items !== undefined) {
        await db.delete(purchaseOrderItems).where(eq(purchaseOrderItems.purchaseOrderId, id));
        if (items.length > 0) {
          await db.insert(purchaseOrderItems).values(
            items.map((item) => ({ ...item, purchaseOrderId: id }))
          );
        }
      }
      return { success: true };
    }),

  updateStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: ocStatusEnum }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.update(purchaseOrders).set({ status: input.status }).where(eq(purchaseOrders.id, input.id));
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.delete(purchaseOrders).where(eq(purchaseOrders.id, input.id));
      return { success: true };
    }),
});
