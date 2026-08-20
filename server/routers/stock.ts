import { desc, eq, sql } from "drizzle-orm";
import { count } from "drizzle-orm";
import { z } from "zod";
import { batches, products, stockMovements, suppliers, users } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";

export const stockRouter = router({
  // ── Batches ──────────────────────────────────────────────────────────────
  listBatches: protectedProcedure
    .input(z.object({ productId: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          id: batches.id,
          productId: batches.productId,
          productName: products.name,
          batchNumber: batches.batchNumber,
          quantity: batches.quantity,
          manufactureDate: batches.manufactureDate,
          expiryDate: batches.expiryDate,
          supplierId: batches.supplierId,
          supplierName: suppliers.name,
          notes: batches.notes,
          createdAt: batches.createdAt,
        })
        .from(batches)
        .innerJoin(products, eq(batches.productId, products.id))
        .leftJoin(suppliers, eq(batches.supplierId, suppliers.id))
        .orderBy(desc(batches.createdAt));
      if (input.productId) return rows.filter((r) => r.productId === input.productId);
      return rows;
    }),

  createBatch: protectedProcedure
    .input(z.object({
      productId: z.number(),
      batchNumber: z.string().min(1),
      quantity: z.number().min(1),
      expiryDate: z.string(),
      manufactureDate: z.string().optional(),
      supplierId: z.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const result = await db.transaction(async (tx) => {
        const inserted = await tx.insert(batches).values({
          productId: input.productId,
          batchNumber: input.batchNumber,
          quantity: input.quantity,
          expiryDate: input.expiryDate,
          manufactureDate: input.manufactureDate ?? null,
          supplierId: input.supplierId ?? null,
          notes: input.notes ?? null,
        });
        const batchId = Number(inserted[0].insertId);
        await tx.update(products)
          .set({ currentStock: sql`currentStock + ${input.quantity}` })
          .where(eq(products.id, input.productId));
        await tx.insert(stockMovements).values({
          productId: input.productId,
          batchId,
          userId: ctx.user.id,
          type: "in",
          quantity: input.quantity,
          reason: "Cadastro de lote",
          reference: `Lote ${input.batchNumber}`,
          notes: input.notes ?? null,
        });
        return { id: batchId };
      });
      return result;
    }),

  updateBatch: protectedProcedure
    .input(z.object({
      id: z.number(),
      quantity: z.number().min(0).optional(),
      batchNumber: z.string().min(1).optional(),
      expiryDate: z.string().optional(),
      manufactureDate: z.string().optional(),
      supplierId: z.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const { id, ...data } = input;
      const current = await db.select().from(batches).where(eq(batches.id, id)).limit(1);
      const batch = current[0];
      if (!batch) throw new TRPCError({ code: "NOT_FOUND", message: "Lote não encontrado." });
      const newQuantity = data.quantity ?? batch.quantity;
      const quantityDelta = newQuantity - batch.quantity;
      await db.transaction(async (tx) => {
        await tx.update(batches).set(data).where(eq(batches.id, id));
        if (quantityDelta !== 0) {
          await tx.update(products)
            .set({ currentStock: sql`currentStock + ${quantityDelta}` })
            .where(eq(products.id, batch.productId));
          await tx.insert(stockMovements).values({
            productId: batch.productId,
            batchId: id,
            userId: ctx.user.id,
            type: quantityDelta > 0 ? "in" : "out",
            quantity: Math.abs(quantityDelta),
            reason: "Ajuste de quantidade do lote",
            reference: `Lote ${data.batchNumber ?? batch.batchNumber}`,
            notes: data.notes ?? batch.notes ?? null,
          });
        }
      });
      return { success: true };
    }),

  deleteBatch: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const current = await db.select().from(batches).where(eq(batches.id, input.id)).limit(1);
      const batch = current[0];
      if (!batch) throw new TRPCError({ code: "NOT_FOUND", message: "Lote não encontrado." });
      const linkedMovements = await db
        .select({ id: stockMovements.id, type: stockMovements.type, quantity: stockMovements.quantity, reason: stockMovements.reason })
        .from(stockMovements)
        .where(eq(stockMovements.batchId, input.id));
      const canRemoveInitialRecord = linkedMovements.length === 1
        && linkedMovements[0].type === "in"
        && linkedMovements[0].quantity === batch.quantity
        && linkedMovements[0].reason === "Cadastro de lote";
      if (linkedMovements.length > 0 && !canRemoveInitialRecord) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Este lote possui movimentações registradas e não pode ser excluído. Ajuste a quantidade ou registre uma movimentação de saída.",
        });
      }
      await db.transaction(async (tx) => {
        if (canRemoveInitialRecord) {
          await tx.delete(stockMovements).where(eq(stockMovements.id, linkedMovements[0].id));
        }
        await tx.delete(batches).where(eq(batches.id, input.id));
        await tx.update(products)
          .set({ currentStock: sql`GREATEST(0, currentStock - ${batch.quantity})` })
          .where(eq(products.id, batch.productId));
      });
      return { success: true };
    }),


  // ── Movements ────────────────────────────────────────────────────────────
  listMovements: protectedProcedure
    .input(z.object({
      productId: z.number().optional(),
      limit: z.number().optional(),
      offset: z.number().optional(),
    }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const query = db
        .select({
          id: stockMovements.id,
          productId: stockMovements.productId,
          productName: products.name,
          batchId: stockMovements.batchId,
          type: stockMovements.type,
          quantity: stockMovements.quantity,
          reason: stockMovements.reason,
          reference: stockMovements.reference,
          notes: stockMovements.notes,
          userName: users.name,
          createdAt: stockMovements.createdAt,
        })
        .from(stockMovements)
        .innerJoin(products, eq(stockMovements.productId, products.id))
        .leftJoin(users, eq(stockMovements.userId, users.id))
        .orderBy(desc(stockMovements.createdAt));
      if (input.productId) {
        return query
          .where(eq(stockMovements.productId, input.productId))
          .limit(input.limit ?? 100)
          .offset(input.offset ?? 0);
      }
      return query.limit(input.limit ?? 100).offset(input.offset ?? 0);
    }),

  registerMovement: protectedProcedure
    .input(z.object({
      productId: z.number(),
      batchId: z.number().optional(),
      type: z.enum(["in", "out"]),
      quantity: z.number().min(1),
      reason: z.string().optional(),
      reference: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");

      const productRows = await db
        .select({ id: products.id, currentStock: products.currentStock })
        .from(products)
        .where(eq(products.id, input.productId))
        .limit(1);
      const product = productRows[0];
      if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Produto não encontrado." });

      let selectedBatch: typeof batches.$inferSelect | undefined;
      if (input.batchId) {
        const rows = await db.select().from(batches).where(eq(batches.id, input.batchId)).limit(1);
        selectedBatch = rows[0];
        if (!selectedBatch || selectedBatch.productId !== input.productId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "O lote selecionado não pertence ao produto informado." });
        }
      }

      if (input.type === "out") {
        const today = new Date().toISOString().split("T")[0];
        const productBatches = await db
          .select({ quantity: batches.quantity, expiryDate: batches.expiryDate })
          .from(batches)
          .where(eq(batches.productId, input.productId));
        const batchesWithStock = productBatches.filter((b) => b.quantity > 0);
        const trackedBatchStock = batchesWithStock.reduce((total, batch) => total + batch.quantity, 0);
        const untrackedStock = Math.max(0, product.currentStock - trackedBatchStock);
        if (product.currentStock < input.quantity) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Quantidade insuficiente em estoque para registrar a saída." });
        }
        if (batchesWithStock.length > 0 && !selectedBatch) {
          if (untrackedStock <= 0) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Selecione o lote de onde esta saída será retirada." });
          }
          if (input.quantity > untrackedStock) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `O saldo sem lote é de ${untrackedStock} unidade(s). Para uma saída maior, selecione um lote.`,
            });
          }
        }
        if (selectedBatch) {
          if (selectedBatch.quantity < input.quantity) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Quantidade insuficiente no lote selecionado." });
          }
          if (selectedBatch.expiryDate <= today) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Saída bloqueada: o lote selecionado está vencido." });
          }
        }
      }

      const delta = input.type === "in" ? input.quantity : -input.quantity;
      await db.transaction(async (tx) => {
        await tx.insert(stockMovements).values({ ...input, userId: ctx.user.id });
        await tx.update(products)
          .set({ currentStock: sql`currentStock + ${delta}` })
          .where(eq(products.id, input.productId));
        if (selectedBatch) {
          await tx.update(batches)
            .set({ quantity: sql`quantity + ${delta}` })
            .where(eq(batches.id, selectedBatch.id));
        }
      });
      return { success: true };
    }),

  updateMovement: protectedProcedure
    .input(z.object({
      id: z.number(),
      reason: z.string().optional(),
      reference: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const { id, ...data } = input;
      await db.update(stockMovements).set(data).where(eq(stockMovements.id, id));
      return { success: true };
    }),

  deleteMovement: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      const movementRows = await db.select().from(stockMovements).where(eq(stockMovements.id, input.id)).limit(1);
      const movement = movementRows[0];
      if (!movement) throw new TRPCError({ code: "NOT_FOUND", message: "Movimentação não encontrada." });
      if (movement.reason === "Cadastro de lote") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A entrada inicial de um lote deve ser ajustada na tela de Lotes para preservar a rastreabilidade.",
        });
      }
      const delta = movement.type === "in" ? -movement.quantity : movement.quantity;
      await db.transaction(async (tx) => {
        await tx.delete(stockMovements).where(eq(stockMovements.id, input.id));
        await tx.update(products)
          .set({ currentStock: sql`currentStock + ${delta}` })
          .where(eq(products.id, movement.productId));
        if (movement.batchId) {
          const batchRows = await tx.select().from(batches).where(eq(batches.id, movement.batchId)).limit(1);
          const batch = batchRows[0];
          if (batch && batch.quantity + delta < 0) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Esta entrada não pode ser excluída porque a quantidade já foi utilizada em movimentações posteriores.",
            });
          }
          if (batch) {
            await tx.update(batches)
              .set({ quantity: sql`quantity + ${delta}` })
              .where(eq(batches.id, movement.batchId));
          }
        }
      });
      return { success: true };
    }),

  topMovedProducts: protectedProcedure
    .input(z.object({ limit: z.number().optional() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db
        .select({
          productId: stockMovements.productId,
          productName: products.name,
          totalMovements: count(stockMovements.id),
          totalIn: sql<number>`CAST(SUM(CASE WHEN ${stockMovements.type} = 'in' THEN ${stockMovements.quantity} ELSE 0 END) AS UNSIGNED)`,
          totalOut: sql<number>`CAST(SUM(CASE WHEN ${stockMovements.type} = 'out' THEN ${stockMovements.quantity} ELSE 0 END) AS UNSIGNED)`,
          totalQty: sql<number>`CAST(SUM(${stockMovements.quantity}) AS UNSIGNED)`,
        })
        .from(stockMovements)
        .innerJoin(products, eq(stockMovements.productId, products.id))
        .groupBy(stockMovements.productId, products.name)
        .orderBy(desc(sql`SUM(${stockMovements.quantity})`))
        .limit(input.limit ?? 10);
      return rows;
    }),
});
