import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  getDb: vi.fn(),
}));

vi.mock("./db", () => ({
  getDb: dbMocks.getDb,
}));

import { appRouter } from "./routers";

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

function createInsertDb(insertId: number) {
  const values = vi.fn().mockResolvedValue([{ insertId }]);
  return {
    insert: vi.fn().mockReturnValue({ values }),
    values,
  };
}

describe("contratos de cadastro do catálogo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cadastra um cliente válido e devolve o identificador criado", async () => {
    const db = createInsertDb(101);
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createAdminContext());
    const payload = {
      name: "Cliente de teste",
      cnpj: "12.345.678/0001-90",
      email: "compras@cliente.test",
      phone: "(21) 99999-9999",
      isNew: true,
    };

    await expect(caller.clients.create(payload)).resolves.toEqual({ id: 101 });
    expect(db.insert).toHaveBeenCalledOnce();
    expect(db.values).toHaveBeenCalledWith(payload);
  });

  it("cadastra um produto válido com os valores padrão esperados", async () => {
    const db = createInsertDb(202);
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createAdminContext());

    await expect(
      caller.products.create({
        name: "Produto de teste",
        unit: "CX",
        minStock: 5,
        costPrice: "10.00",
        salePrice: "18.00",
      })
    ).resolves.toEqual({ id: 202 });

    expect(db.insert).toHaveBeenCalledOnce();
    expect(db.values).toHaveBeenCalledWith({
      name: "Produto de teste",
      genericName: null,
      manufacturer: null,
      categoryId: null,
      sku: null,
      barcode: null,
      unit: "CX",
      minStock: 5,
      costPrice: "10.00",
      salePrice: "18.00",
      marketAvgPrice: null,
      description: null,
      active: true,
    });
  });

  it("rejeita nomes vazios antes de tentar gravar no banco", async () => {
    const db = createInsertDb(303);
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.clients.create({ name: "" })).rejects.toThrow();
    await expect(caller.products.create({ name: "" })).rejects.toThrow();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("aceita preço em formato brasileiro no cadastro de produto", async () => {
    const db = createInsertDb(404);
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createAdminContext());

    await caller.products.create({
      name: "Produto com preço brasileiro",
      costPrice: "R$ 1.234,50",
      salePrice: "2.222,10",
    });

    expect(db.values).toHaveBeenCalledWith(expect.objectContaining({
      costPrice: "1234.50",
      salePrice: "2222.10",
    }));
  });

  it("edita um produto preservando o contrato de normalização de preços", async () => {
    const where = vi.fn().mockResolvedValue([]);
    const set = vi.fn().mockReturnValue({ where });
    const db = {
      update: vi.fn().mockReturnValue({ set }),
    };
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createAdminContext());

    await expect(caller.products.update({
      id: 202,
      name: "Produto revisado",
      minStock: 12,
      costPrice: "R$ 1.234,50",
      salePrice: "2.000,00",
    })).resolves.toEqual({ success: true });

    expect(set).toHaveBeenCalledWith({
      name: "Produto revisado",
      minStock: 12,
      costPrice: "1234.50",
      salePrice: "2000.00",
      marketAvgPrice: undefined,
    });
    expect(where).toHaveBeenCalledOnce();
  });
});
