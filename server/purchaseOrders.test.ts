import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

function createCtx(): TrpcContext {
  return {
    user: {
      id: 1,
      passwordHash: "test-hash",
      email: "test@example.com",
      name: "Test User",
      loginMethod: "manus",
      role: "admin",
      buyerName: "Kagila",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("purchaseOrders.list", () => {
  it("returns empty array when db is unavailable", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.purchaseOrders.list();
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(0);
  });
});

describe("suppliers.list", () => {
  it("returns empty array when db is unavailable", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.suppliers.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("clients.list", () => {
  it("returns empty array when db is unavailable", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.clients.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("products.list", () => {
  it("returns empty array when db is unavailable", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.products.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("products.alerts", () => {
  it("returns empty alert categories when db is unavailable", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.products.alerts();
    expect(result).toHaveProperty("lowStock");
    expect(result).toHaveProperty("expiring1m");
    expect(result).toHaveProperty("expiring2m");
    expect(result).toHaveProperty("expiring6m");
    expect(result).toHaveProperty("expired");
  });
});

describe("auth.logout", () => {
  it("clears session cookie and returns success", async () => {
    const ctx = createCtx();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
  });
});
