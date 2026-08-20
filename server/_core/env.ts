export const ENV = {
  jwtSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  isProduction: process.env.NODE_ENV === "production",
  // Bootstrap do primeiro usuário admin (usado só quando a tabela users está
  // vazia — ver server/db.ts -> ensureBootstrapAdmin).
  bootstrapAdminEmail: process.env.ADMIN_EMAIL ?? "admin@altprest.com.br",
  bootstrapAdminPassword: process.env.ADMIN_PASSWORD ?? "",
  // Storage de anexos (opcional). Se não configurado, upload de anexos fica
  // desabilitado mas o resto do sistema funciona normalmente.
  awsRegion: process.env.AWS_REGION ?? "",
  awsBucket: process.env.AWS_S3_BUCKET ?? "",
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID ?? "",
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? "",
};
