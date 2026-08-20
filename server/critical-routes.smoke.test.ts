import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { describe, expect, it } from "vitest";

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 1,
      passwordHash: "test-hash",
      name: "Administrador de teste",
      email: "admin@example.com",
      loginMethod: "test",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("rotas críticas autenticadas", () => {
  it("carrega os dados necessários para Clientes, Produtos e Estoque", async () => {
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.clients.list()).resolves.toBeInstanceOf(Array);
    await expect(caller.products.list()).resolves.toBeInstanceOf(Array);
    await expect(caller.categories.list()).resolves.toBeInstanceOf(Array);
    await expect(caller.stock.listBatches({})).resolves.toBeInstanceOf(Array);
    await expect(caller.stock.listMovements({ limit: 10 })).resolves.toBeInstanceOf(Array);
  });
});
