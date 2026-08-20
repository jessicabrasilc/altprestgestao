import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createSessionToken } from "./_core/auth";
import { getSessionCookieOptions } from "./_core/cookies";
import { verifyPassword } from "./_core/password";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { categoriesRouter } from "./routers/categories";
import { clientsRouter } from "./routers/clients";
import { dashboardRouter } from "./routers/dashboard";
import { productsRouter } from "./routers/products";
import { purchaseOrdersRouter } from "./routers/purchaseOrders";
import { quotationsRouter } from "./routers/quotations";
import { stockRouter } from "./routers/stock";
import { suppliersRouter } from "./routers/suppliers";
import { usersRouter } from './routers/users';

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    login: publicProcedure
      .input(z.object({ email: z.string().email(), password: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const user = await db.getUserByEmail(input.email);
        const ok = await verifyPassword(input.password, user?.passwordHash);
        if (!user || !ok) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "E-mail ou senha inválidos" });
        }

        await db.touchLastSignedIn(user.id);

        const token = await createSessionToken(user.id);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return { user };
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  suppliers: suppliersRouter,
  clients: clientsRouter,
  categories: categoriesRouter,
  products: productsRouter,
  stock: stockRouter,
  purchaseOrders: purchaseOrdersRouter,
  quotations: quotationsRouter,
  dashboard: dashboardRouter,
  users: usersRouter,
});

export type AppRouter = typeof appRouter;
