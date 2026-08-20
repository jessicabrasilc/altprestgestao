import { eq } from "drizzle-orm";
import { z } from "zod";
import { users } from "../../drizzle/schema";
import * as userDb from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

export const usersRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new Error("Acesso negado");
    const db = await getDb();
    if (!db) return [];
    return db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      buyerName: users.buyerName,
      lastSignedIn: users.lastSignedIn,
      createdAt: users.createdAt,
    }).from(users).orderBy(users.name);
  }),

  create: protectedProcedure
    .input(z.object({
      email: z.string().email(),
      password: z.string().min(6, "Mínimo de 6 caracteres"),
      name: z.string().min(1).optional(),
      role: z.enum(["user", "admin", "comprador", "estoquista"]).default("user"),
      buyerName: z.enum(["Kagila", "Virgílio", "Andressa"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Acesso negado");
      const existing = await userDb.getUserByEmail(input.email);
      if (existing) throw new Error("Já existe um usuário com este e-mail");
      const user = await userDb.createUser(input);
      return { success: true, user };
    }),

  updateRole: protectedProcedure
    .input(z.object({
      id: z.number(),
      role: z.enum(["user", "admin", "comprador", "estoquista"]),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Acesso negado");
      const db = await getDb();
      if (!db) throw new Error("DB unavailable");
      await db.update(users).set({ role: input.role }).where(eq(users.id, input.id));
      return { success: true };
    }),
});

