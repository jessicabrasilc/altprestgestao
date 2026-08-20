// Autenticação própria (e-mail + senha) — substitui o antigo login via Manus OAuth.
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { ENV } from "./env";

type SessionPayload = { userId: number };

function getSessionSecret() {
  if (!ENV.jwtSecret) {
    throw new Error(
      "JWT_SECRET não configurado. Defina uma string aleatória de pelo menos 32 caracteres na variável de ambiente JWT_SECRET."
    );
  }
  return new TextEncoder().encode(ENV.jwtSecret);
}

export async function createSessionToken(
  userId: number,
  expiresInMs: number = ONE_YEAR_MS
): Promise<string> {
  const issuedAt = Date.now();
  const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1000);
  return new SignJWT({ userId } satisfies SessionPayload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(expirationSeconds)
    .sign(getSessionSecret());
}

async function verifySessionToken(token: string | undefined | null): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"] });
    const { userId } = payload as Record<string, unknown>;
    return typeof userId === "number" ? userId : null;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined) {
  if (!cookieHeader) return new Map<string, string>();
  return new Map(Object.entries(parseCookieHeader(cookieHeader)));
}

export async function authenticateRequest(req: Request): Promise<User | null> {
  const cookies = parseCookies(req.headers.cookie);
  let sessionToken = cookies.get(COOKIE_NAME);

  // Fallback: cabeçalho Authorization Bearer (navegadores que bloqueiam cookies
  // em iframe, ex.: Safari ITP / WebView).
  if (!sessionToken) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      sessionToken = authHeader.slice(7);
    }
  }

  const userId = await verifySessionToken(sessionToken);
  if (userId === null) return null;

  const user = await db.getUserById(userId);
  return user ?? null;
}
