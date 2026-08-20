import { createSessionToken } from "../server/_core/auth";

const baseUrl = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const userId = Number(process.env.SMOKE_USER_ID ?? "1");

async function call(path: string) {
  const token = await createSessionToken(userId);
  const response = await fetch(`${baseUrl}/api/trpc/${path}?batch=1&input=%7B%7D`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`${path} retornou HTTP ${response.status}: ${body}`);
  }

  console.log(`${path}: HTTP ${response.status}`);
}

async function main() {
  await call("auth.me");
  await call("clients.list");
  await call("products.list");
  await call("categories.list");
  await call("stock.listBatches");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
