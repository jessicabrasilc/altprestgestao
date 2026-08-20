import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { hashPassword } from "./_core/password";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const normalized = email.trim().toLowerCase();
  const result = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createUser(input: {
  email: string;
  password: string;
  name?: string | null;
  role?: InsertUser["role"];
  buyerName?: InsertUser["buyerName"];
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");

  const passwordHash = await hashPassword(input.password);
  const values: InsertUser = {
    email: input.email.trim().toLowerCase(),
    passwordHash,
    name: input.name ?? null,
    role: input.role ?? "user",
    buyerName: input.buyerName ?? null,
    loginMethod: "password",
  };

  await db.insert(users).values(values);
  return getUserByEmail(values.email);
}

export async function touchLastSignedIn(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, userId));
}

/**
 * Cria o primeiro usuário admin automaticamente quando a tabela `users` está
 * vazia (situação normal em uma instalação nova). Usa ADMIN_EMAIL /
 * ADMIN_PASSWORD do ambiente; se ADMIN_PASSWORD não estiver definida, gera
 * uma senha aleatória e imprime nos logs do servidor (só acontece uma vez).
 */
export async function ensureBootstrapAdmin() {
  const db = await getDb();
  if (!db) return;

  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return;

  const email = ENV.bootstrapAdminEmail.trim().toLowerCase();
  const password =
    ENV.bootstrapAdminPassword || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

  await createUser({ email, password, name: "Administrador", role: "admin" });

  console.log("========================================================");
  console.log("[Bootstrap] Nenhum usuário encontrado — admin criado automaticamente:");
  console.log(`[Bootstrap]   E-mail: ${email}`);
  if (!ENV.bootstrapAdminPassword) {
    console.log(`[Bootstrap]   Senha (gerada, defina ADMIN_PASSWORD para fixar): ${password}`);
  } else {
    console.log("[Bootstrap]   Senha: a definida em ADMIN_PASSWORD");
  }
  console.log("========================================================");
}
