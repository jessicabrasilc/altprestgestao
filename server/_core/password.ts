// Hash/verify de senhas com scrypt (módulo nativo do Node — sem dependências
// externas). Formato armazenado: "scrypt:<saltHex>:<hashHex>".
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(scryptCallback);
const KEY_LEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, KEY_LEN)) as Buffer;
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string | null | undefined
): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  try {
    const derived = (await scrypt(password, salt, KEY_LEN)) as Buffer;
    const stored_ = Buffer.from(hashHex, "hex");
    if (derived.length !== stored_.length) return false;
    return timingSafeEqual(derived, stored_);
  } catch {
    return false;
  }
}
