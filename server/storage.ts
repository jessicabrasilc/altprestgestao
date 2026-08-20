// Storage de anexos (cotações) via AWS S3 (ou compatível: Cloudflare R2,
// MinIO etc., desde que exponham a mesma API). Substitui a antiga Forge
// API/S3 do Manus.
//
// Configuração opcional via variáveis de ambiente:
//   AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
//
// Se não configurado, o upload de anexos fica indisponível (erro amigável),
// mas o restante do sistema (cotações, OCs, estoque etc.) funciona normalmente.
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV } from "./_core/env";

let _client: S3Client | null = null;

function isConfigured() {
  return Boolean(ENV.awsBucket && ENV.awsRegion && ENV.awsAccessKeyId && ENV.awsSecretAccessKey);
}

function getClient(): S3Client {
  if (!isConfigured()) {
    throw new Error(
      "Storage de anexos não configurado. Defina AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID e AWS_SECRET_ACCESS_KEY para habilitar upload de anexos."
    );
  }
  if (!_client) {
    _client = new S3Client({
      region: ENV.awsRegion,
      credentials: {
        accessKeyId: ENV.awsAccessKeyId,
        secretAccessKey: ENV.awsSecretAccessKey,
      },
    });
  }
  return _client;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const client = getClient();
  const key = appendHashSuffix(normalizeKey(relKey));

  await client.send(
    new PutObjectCommand({
      Bucket: ENV.awsBucket,
      Key: key,
      Body: data,
      ContentType: contentType,
    })
  );

  return { key, url: `/api/storage/${key}` };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/api/storage/${key}` };
}

export async function storageGetSignedUrl(relKey: string, expiresIn = 3600): Promise<string> {
  const client = getClient();
  const key = normalizeKey(relKey);
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: ENV.awsBucket, Key: key }),
    { expiresIn }
  );
}

export function isStorageConfigured(): boolean {
  return isConfigured();
}
