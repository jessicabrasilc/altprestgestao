import { and, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { batches, categories, products, stockMovements } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

export const productsRouter = router({
  list: protectedProcedure
    .input(z.object({
      includeInactive: z.boolean().optional(),
      categoryId: z.number().optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: products.id,
          name: products.name,
          genericName: products.genericName,
          manufacturer: products.manufacturer,
          categoryId: products.categoryId,
          categoryName: categories.name,
          sku: products.sku,
          unit: products.unit,
          minStock: products.minStock,
          currentStock: products.currentStock,
          costPrice: products.costPrice,
          salePrice: products.salePrice,
          marketAvgPrice: products.marketAvgPrice,
          active: products.active,
          createdAt: products.createdAt,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .orderBy(products.name);

      return rows.filter((r) => {
        if (!input?.includeInactive && !r.active) return false;
        if (input?.categoryId && r.categoryId !== input.categoryId) return false;
        if (input?.search) {
          const s = input.search.toLowerCase();
          return r.name.toLowerCase().includes(s) || (r.genericName ?? "").toLowerCase().includes(s);
        }
        return true;
      });
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const rows = await db.select().from(products).where(eq(products.id, input.id)).limit(1);
      return rows[0] ?? null;
    }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      genericName: z.string().optional(),
      manufacturer: z.string().optional(),
      categoryId: z.number().optional(),
      sku: z.string().optional(),
      barcode: z.string().optional(),
      unit: z.string().optional(),
      minStock: z.number().optional(),
      costPrice: z.string().optional(),
      salePrice: z.string().optional(),
      marketAvgPrice: z.string().optional(),
      description: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      try {
        const normalizePrice = (value?: string) => {
          if (!value?.trim()) return null;
          const raw = value.replace(/R\$|\s/g, "").trim();
          const lastComma = raw.lastIndexOf(",");
          const lastDot = raw.lastIndexOf(".");
          const normalized = lastComma > lastDot
            ? raw.replace(/\./g, "").replace(",", ".")
            : raw.replace(/,/g, "");
          const parsed = Number(normalized);
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error("Informe um preço válido. Use, por exemplo, 12,50.");
          }
          return parsed.toFixed(2);
        };
        const result = await db.insert(products).values({
          name: input.name,
          genericName: input.genericName ?? null,
          manufacturer: input.manufacturer ?? null,
          categoryId: input.categoryId ?? null,
          sku: input.sku ?? null,
          barcode: input.barcode ?? null,
          unit: input.unit ?? "UN",
          minStock: input.minStock ?? 0,
          costPrice: normalizePrice(input.costPrice),
          salePrice: normalizePrice(input.salePrice),
          marketAvgPrice: normalizePrice(input.marketAvgPrice),
          description: input.description ?? null,
          active: true,
        });
        return { id: Number(result[0].insertId) };
      } catch (err: any) {
        console.error("[products.create] DB error:", err?.message ?? err);
        throw new Error("Erro ao salvar produto: " + (err?.message ?? "erro desconhecido"));
      }
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).optional(),
      genericName: z.string().optional(),
      manufacturer: z.string().optional(),
      categoryId: z.number().optional(),
      sku: z.string().optional(),
      barcode: z.string().optional(),
      unit: z.string().optional(),
      minStock: z.number().optional(),
      costPrice: z.string().optional(),
      salePrice: z.string().optional(),
      marketAvgPrice: z.string().optional(),
      description: z.string().optional(),
      active: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const { id, ...data } = input;
      const normalizePrice = (value?: string) => {
        if (value === undefined) return undefined;
        if (!value.trim()) return null;
        const raw = value.replace(/R\$|\s/g, "").trim();
        const lastComma = raw.lastIndexOf(",");
        const lastDot = raw.lastIndexOf(".");
        const normalized = lastComma > lastDot
          ? raw.replace(/\./g, "").replace(",", ".")
          : raw.replace(/,/g, "");
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed) || parsed < 0) {
          throw new Error("Informe um preço válido. Use, por exemplo, 12,50.");
        }
        return parsed.toFixed(2);
      };
      await db.update(products).set({
        ...data,
        costPrice: normalizePrice(data.costPrice),
        salePrice: normalizePrice(data.salePrice),
        marketAvgPrice: normalizePrice(data.marketAvgPrice),
      }).where(eq(products.id, id));
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.delete(stockMovements).where(eq(stockMovements.productId, input.id));
      await db.delete(batches).where(eq(batches.productId, input.id));
      await db.delete(products).where(eq(products.id, input.id));
      return { success: true };
    }),

  alerts: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { lowStock: [], expiring6m: [], expiring2m: [], expiring1m: [], expired: [] };
    const now = new Date();
    const nowStr = now.toISOString().split("T")[0];
    const in6m = new Date(now); in6m.setMonth(in6m.getMonth() + 6);
    const in2m = new Date(now); in2m.setMonth(in2m.getMonth() + 2);
    const in1m = new Date(now); in1m.setMonth(in1m.getMonth() + 1);
    const in6mStr = in6m.toISOString().split("T")[0];
    const in2mStr = in2m.toISOString().split("T")[0];
    const in1mStr = in1m.toISOString().split("T")[0];

    const allProducts = await db.select().from(products).where(eq(products.active, true));
    const lowStock = allProducts.filter((p) => p.currentStock <= p.minStock);

    const expiring6m = await db
      .select({ batch: batches, productName: products.name })
      .from(batches)
      .innerJoin(products, eq(batches.productId, products.id))
      .where(and(sql`${batches.expiryDate} <= ${in6mStr}`, sql`${batches.expiryDate} > ${in2mStr}`));
    const expiring2m = await db
      .select({ batch: batches, productName: products.name })
      .from(batches)
      .innerJoin(products, eq(batches.productId, products.id))
      .where(and(sql`${batches.expiryDate} <= ${in2mStr}`, sql`${batches.expiryDate} > ${in1mStr}`));
    const expiring1m = await db
      .select({ batch: batches, productName: products.name })
      .from(batches)
      .innerJoin(products, eq(batches.productId, products.id))
      .where(and(sql`${batches.expiryDate} <= ${in1mStr}`, sql`${batches.expiryDate} >= ${nowStr}`));

    const expired = await db
      .select({ batch: batches, productName: products.name })
      .from(batches)
      .innerJoin(products, eq(batches.productId, products.id))
      .where(lt(batches.expiryDate, nowStr));

    return { lowStock, expiring6m, expiring2m, expiring1m, expired };
  }),
});
