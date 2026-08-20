export type SystemRole = "admin" | "comprador" | "estoquista" | "user";

export const ROUTE_ACCESS = {
  stock: ["admin", "estoquista"],
  commercial: ["admin", "comprador"],
  users: ["admin"],
} as const satisfies Record<string, readonly SystemRole[]>;

export function hasRoleAccess(
  role: string | null | undefined,
  allowedRoles: readonly SystemRole[]
) {
  return allowedRoles.includes((role ?? "user") as SystemRole);
}
