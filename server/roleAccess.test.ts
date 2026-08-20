import { describe, expect, it } from "vitest";
import { hasRoleAccess, ROUTE_ACCESS } from "../client/src/lib/accessControl";

describe("política de acesso por perfil", () => {
  it("permite que administrador acesse áreas operacionais e administrativas", () => {
    expect(hasRoleAccess("admin", ROUTE_ACCESS.stock)).toBe(true);
    expect(hasRoleAccess("admin", ROUTE_ACCESS.commercial)).toBe(true);
    expect(hasRoleAccess("admin", ROUTE_ACCESS.users)).toBe(true);
  });

  it("limita o comprador à área comercial", () => {
    expect(hasRoleAccess("comprador", ROUTE_ACCESS.commercial)).toBe(true);
    expect(hasRoleAccess("comprador", ROUTE_ACCESS.stock)).toBe(false);
    expect(hasRoleAccess("comprador", ROUTE_ACCESS.users)).toBe(false);
  });

  it("limita o estoquista ao espaço de estoque", () => {
    expect(hasRoleAccess("estoquista", ROUTE_ACCESS.stock)).toBe(true);
    expect(hasRoleAccess("estoquista", ROUTE_ACCESS.commercial)).toBe(false);
    expect(hasRoleAccess("estoquista", ROUTE_ACCESS.users)).toBe(false);
  });
});
