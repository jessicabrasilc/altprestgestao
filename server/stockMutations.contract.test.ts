import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  getDb: vi.fn(),
}));

vi.mock("./db", () => ({
  getDb: dbMocks.getDb,
}));

import { appRouter } from "./routers";

function createStockContext(): TrpcContext {
  return {
    user: {
      id: 7,
      passwordHash: "test-hash",
      name: "Responsável pelo estoque",
      email: "estoque@example.com",
      loginMethod: "test",
      role: "estoquista",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("contratos de integridade do estoque", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cria lote, registra a entrada e atualiza o saldo do produto na mesma transação", async () => {
    const createBatchValues = vi.fn().mockResolvedValue([{ insertId: 88 }]);
    const createMovementValues = vi.fn().mockResolvedValue([]);
    const where = vi.fn().mockResolvedValue([]);
    const set = vi.fn().mockReturnValue({ where });
    const tx = {
      insert: vi.fn()
        .mockReturnValueOnce({ values: createBatchValues })
        .mockReturnValueOnce({ values: createMovementValues }),
      update: vi.fn().mockReturnValue({ set }),
    };
    const db = {
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createStockContext());

    await expect(caller.stock.createBatch({
      productId: 12,
      batchNumber: "L-2026-001",
      quantity: 25,
      expiryDate: "2027-12-31",
      supplierId: 4,
    })).resolves.toEqual({ id: 88 });

    expect(db.transaction).toHaveBeenCalledOnce();
    expect(createBatchValues).toHaveBeenCalledWith({
      productId: 12,
      batchNumber: "L-2026-001",
      quantity: 25,
      expiryDate: "2027-12-31",
      manufactureDate: null,
      supplierId: 4,
      notes: null,
    });
    expect(tx.update).toHaveBeenCalledOnce();
    expect(createMovementValues).toHaveBeenCalledWith(expect.objectContaining({
      productId: 12,
      batchId: 88,
      type: "in",
      quantity: 25,
      userId: 7,
      reason: "Cadastro de lote",
    }));
  });

  it("edita a quantidade do lote e cria a movimentação de ajuste correspondente", async () => {
    const limit = vi.fn().mockResolvedValue([{ id: 88, productId: 12, quantity: 25, batchNumber: "L-2026-001", notes: null }]);
    const whereSelect = vi.fn().mockReturnValue({ limit });
    const from = vi.fn().mockReturnValue({ where: whereSelect });
    const adjustmentValues = vi.fn().mockResolvedValue([]);
    const where = vi.fn().mockResolvedValue([]);
    const batchSet = vi.fn().mockReturnValue({ where });
    const productSet = vi.fn().mockReturnValue({ where });
    const tx = {
      update: vi.fn()
        .mockReturnValueOnce({ set: batchSet })
        .mockReturnValueOnce({ set: productSet }),
      insert: vi.fn().mockReturnValue({ values: adjustmentValues }),
    };
    const db = {
      select: vi.fn().mockReturnValue({ from }),
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createStockContext());

    await expect(caller.stock.updateBatch({ id: 88, quantity: 30, notes: "Conferência física" })).resolves.toEqual({ success: true });

    expect(batchSet).toHaveBeenCalledWith({ quantity: 30, notes: "Conferência física" });
    expect(productSet).toHaveBeenCalledOnce();
    expect(adjustmentValues).toHaveBeenCalledWith(expect.objectContaining({
      productId: 12,
      batchId: 88,
      type: "in",
      quantity: 5,
      reason: "Ajuste de quantidade do lote",
    }));
  });

  it("registra entrada e saída pelo lote, mantendo a rastreabilidade nos lançamentos", async () => {
    const selectedBatch = { id: 15, productId: 12, quantity: 20, expiryDate: "2027-12-31" };
    const product = { id: 12, currentStock: 20 };
    const makeSingleRowQuery = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue(rows) }) }),
    });
    const makeManyRowsQuery = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(rows) }),
    });
    const movementValues = vi.fn().mockResolvedValue([]);
    const where = vi.fn().mockResolvedValue([]);
    const productSet = vi.fn().mockReturnValue({ where });
    const batchSet = vi.fn().mockReturnValue({ where });
    const tx = {
      insert: vi.fn().mockReturnValue({ values: movementValues }),
      update: vi.fn()
        .mockReturnValueOnce({ set: productSet })
        .mockReturnValueOnce({ set: batchSet })
        .mockReturnValueOnce({ set: productSet })
        .mockReturnValueOnce({ set: batchSet }),
    };
    const db = {
      select: vi.fn()
        .mockReturnValueOnce(makeSingleRowQuery([product]))
        .mockReturnValueOnce(makeSingleRowQuery([selectedBatch]))
        .mockReturnValueOnce(makeSingleRowQuery([product]))
        .mockReturnValueOnce(makeSingleRowQuery([selectedBatch]))
        .mockReturnValueOnce(makeManyRowsQuery([selectedBatch])),
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)),
    };
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createStockContext());

    await expect(caller.stock.registerMovement({ productId: 12, batchId: 15, type: "in", quantity: 5, reason: "Reposição" })).resolves.toEqual({ success: true });
    await expect(caller.stock.registerMovement({ productId: 12, batchId: 15, type: "out", quantity: 3, reason: "Separação" })).resolves.toEqual({ success: true });

    expect(movementValues).toHaveBeenNthCalledWith(1, expect.objectContaining({ productId: 12, batchId: 15, type: "in", quantity: 5, reason: "Reposição" }));
    expect(movementValues).toHaveBeenNthCalledWith(2, expect.objectContaining({ productId: 12, batchId: 15, type: "out", quantity: 3, reason: "Separação" }));
    expect(tx.update).toHaveBeenCalledTimes(4);
  });

  it("bloqueia saída quando o lote selecionado está vencido", async () => {
    const product = { id: 12, currentStock: 20 };
    const expiredBatch = { id: 15, productId: 12, quantity: 20, expiryDate: "2020-01-01" };
    const singleRowQuery = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue(rows) }) }),
    });
    const manyRowsQuery = (rows: unknown[]) => ({
      from: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(rows) }),
    });
    const db = {
      select: vi.fn()
        .mockReturnValueOnce(singleRowQuery([product]))
        .mockReturnValueOnce(singleRowQuery([expiredBatch]))
        .mockReturnValueOnce(manyRowsQuery([expiredBatch])),
      transaction: vi.fn(),
    };
    dbMocks.getDb.mockResolvedValue(db);
    const caller = appRouter.createCaller(createStockContext());

    await expect(caller.stock.registerMovement({ productId: 12, batchId: 15, type: "out", quantity: 1 })).rejects.toThrow("lote selecionado está vencido");
    expect(db.transaction).not.toHaveBeenCalled();
  });
});
