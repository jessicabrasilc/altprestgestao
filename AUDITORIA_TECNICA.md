# Auditoria Técnica — Sistema ALTPREST

> **Documento gerado em:** Agosto de 2026
> **Projeto:** Sistema de Gestão Comercial e de Compras — ALTPREST Comércio e Representações
> **Versão atual:** edb23408

---

## 1. Stack Tecnológica

### Frontend

| Tecnologia | Versão | Função |
|---|---|---|
| **React** | 19.2 | Framework de interface |
| **TypeScript** | 5.9 | Tipagem estática |
| **Vite** | 7.1 | Bundler e servidor de desenvolvimento |
| **Tailwind CSS** | 4.1 | Estilização utilitária |
| **shadcn/ui + Radix UI** | — | Componentes de interface acessíveis |
| **Wouter** | 3.7 | Roteamento client-side |
| **TanStack Query** | 5.90 | Cache e gerenciamento de estado assíncrono |
| **tRPC Client** | 11.6 | Comunicação type-safe com o backend |
| **Recharts** | 2.15 | Gráficos e dashboards |
| **jsPDF + jspdf-autotable** | 4.2 / 5.0 | Geração de PDFs no navegador |
| **Framer Motion** | 12.23 | Animações |
| **React Hook Form + Zod** | 7.64 / 4.1 | Formulários e validação |

### Backend

| Tecnologia | Versão | Função |
|---|---|---|
| **Node.js** | 22.13 | Ambiente de execução |
| **Express** | 4.21 | Servidor HTTP |
| **tRPC Server** | 11.6 | API type-safe (sem REST manual) |
| **Drizzle ORM** | 0.44 | ORM para MySQL |
| **mysql2** | 3.15 | Driver de conexão com o banco |
| **jose** | 6.1 | Assinatura e verificação de JWT (sessões) |
| **superjson** | 1.13 | Serialização de tipos complexos (Date, BigInt) |

### Banco de Dados

O banco de dados é **MySQL** (compatível com TiDB). No ambiente Manus, é provisionado automaticamente via `DATABASE_URL`. Para implantação própria, qualquer instância MySQL 8+ é compatível, incluindo:

- **PlanetScale** (MySQL serverless, recomendado para produção)
- **Neon** (não compatível — é PostgreSQL)
- **Railway MySQL** (simples, boa opção de custo-benefício)
- **Amazon RDS MySQL** (enterprise)
- **Servidor próprio** com MySQL 8.0+

**Tabelas do banco:**

| Tabela | Descrição |
|---|---|
| `users` | Usuários com roles: admin, comprador, estoquista, user |
| `categories` | Categorias de produtos |
| `suppliers` | Fornecedores |
| `clients` | Clientes |
| `products` | Catálogo de produtos (952 itens) |
| `batches` | Lotes com validade, fabricação e quantidade |
| `stock_movements` | Histórico de entradas e saídas |
| `purchase_orders` | Ordens de Compra |
| `purchase_order_items` | Itens das OCs |
| `oc_counter` | Contador sequencial de OCs |
| `quotations` | Cotações |
| `quotation_items` | Itens das cotações |
| `quotation_attachments` | Anexos das cotações (referência S3) |
| `quotation_counter` | Contador sequencial de cotações |

---

## 2. Dependências da Infraestrutura Manus

O projeto usa **4 serviços da infraestrutura Manus** que precisam ser substituídos para funcionar de forma independente:

| Serviço Manus | Função | Substituto Recomendado |
|---|---|---|
| **Manus OAuth** (`OAUTH_SERVER_URL`) | Login e autenticação de usuários | Login próprio com e-mail/senha + bcrypt + JWT |
| **Forge API / S3** (`BUILT_IN_FORGE_API_URL/KEY`) | Upload e armazenamento de anexos de cotação | AWS S3, Cloudflare R2 ou MinIO (self-hosted) |
| **TiDB (DATABASE_URL)** | Banco de dados MySQL gerenciado | PlanetScale, Railway MySQL ou servidor próprio |
| **vite-plugin-manus-runtime** | Plugin de debug e logging do ambiente Manus | Remover do `vite.config.ts` (não afeta produção) |

> **Importante:** O `vite-plugin-manus-runtime` é usado apenas em desenvolvimento para capturar logs no painel Manus. Não afeta o build de produção e pode ser removido sem impacto funcional.

---

## 3. APIs e Serviços Externos

| Serviço | Uso | Obrigatório? |
|---|---|---|
| **Manus OAuth API** | Autenticação de usuários | Sim (deve ser substituído) |
| **Manus Forge API (S3)** | Upload de anexos de cotação | Sim (deve ser substituído) |
| **CDN Manus** (`/manus-storage/`) | Logo ALTPREST no PDF e na interface | Sim (deve ser substituído — hospedar a logo em CDN próprio) |

Não há integrações com APIs de terceiros como Stripe, Google, SendGrid ou similares.

---

## 4. Variáveis de Ambiente Necessárias

### Variáveis obrigatórias para produção independente:

```env
# Banco de dados MySQL
DATABASE_URL=mysql://usuario:senha@host:3306/altprest

# Segredo para assinar cookies de sessão (JWT)
JWT_SECRET=uma_string_aleatoria_longa_e_segura_minimo_32_chars

# Autenticação (substituir Manus OAuth por login próprio)
# Ver seção 7 para detalhes da migração

# Storage de arquivos (substituir Forge API)
# Para AWS S3:
AWS_ACCESS_KEY_ID=sua_access_key
AWS_SECRET_ACCESS_KEY=sua_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=altprest-storage

# URL pública do frontend (para CORS e OAuth callbacks)
VITE_APP_URL=https://seu-dominio.com.br
```

### Variáveis específicas do Manus (remover na implantação própria):

```env
# Estas variáveis são injetadas automaticamente pelo Manus e NÃO devem ser copiadas:
VITE_APP_ID=           # ID do app Manus OAuth — não usar
OAUTH_SERVER_URL=      # URL do servidor OAuth Manus — não usar
VITE_OAUTH_PORTAL_URL= # Portal de login Manus — não usar
BUILT_IN_FORGE_API_URL= # API de storage Manus — substituir por S3 próprio
BUILT_IN_FORGE_API_KEY= # Chave da API Manus — substituir por S3 próprio
OWNER_OPEN_ID=         # ID do dono no Manus — não usar
OWNER_NAME=            # Nome do dono no Manus — não usar
VITE_ANALYTICS_ENDPOINT= # Analytics Manus — não usar
VITE_ANALYTICS_WEBSITE_ID= # Analytics Manus — não usar
```

---

## 5. Autenticação e Login

**Como funciona atualmente (Manus OAuth):**

O sistema usa o protocolo OAuth 2.0 do Manus como provedor de identidade. O fluxo é:

1. O usuário clica em "Entrar" → é redirecionado para `VITE_OAUTH_PORTAL_URL`
2. O Manus autentica o usuário (conta Manus) e retorna um `code` para `/api/oauth/callback`
3. O backend troca o `code` por um token de acesso, busca os dados do usuário (`openId`, `name`, `email`)
4. Cria ou atualiza o registro na tabela `users` com o `openId` como identificador único
5. Assina um JWT com `JWT_SECRET` e salva como cookie de sessão (`session`)
6. Todas as requisições subsequentes leem o cookie, verificam o JWT e injetam `ctx.user` nas procedures tRPC


**Para implantação independente**, este fluxo deve ser substituído por autenticação própria com e-mail e senha. Ver seção 7 para o plano de migração.

---

## 6. Permissões de Usuário

O sistema usa **controle de acesso baseado em roles (RBAC)** com 4 níveis:

| Role | Acesso |
|---|---|
| `admin` | Acesso total a todos os módulos + gestão de usuários |
| `comprador` | Cotações, OCs, Clientes, Fornecedores, Dashboards |
| `estoquista` | Estoque (Produtos, Lotes, Movimentações, Categorias) |
| `user` | Apenas Painel Principal (sem acesso a módulos) |

As permissões são verificadas em dois níveis:

- **Frontend:** componente `RoleGuard` em `client/src/App.tsx` bloqueia rotas não autorizadas
- **Backend:** `protectedProcedure` verifica o JWT em todas as chamadas tRPC; procedures sensíveis verificam `ctx.user.role`

---

## 7. Plano de Migração para Implantação Independente

### Passo 1 — Banco de Dados

```bash
# 1. Provisionar um banco MySQL 8+ (PlanetScale, Railway, ou servidor próprio)
# 2. Definir DATABASE_URL no .env
# 3. Executar as migrações do Drizzle:
pnpm drizzle-kit migrate
# 4. Exportar dados do banco Manus (ver seção 9) e importar
```

### Passo 2 — Substituir Manus OAuth por Login Próprio

O arquivo `server/_core/oauth.ts` e `server/_core/sdk.ts` devem ser substituídos por:

```typescript
// server/auth.ts — Login próprio com e-mail e senha
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";

// Na tabela users, adicionar campos:
// email: varchar(255) unique not null
// passwordHash: varchar(255) not null

// Procedure de login:
export const loginProcedure = publicProcedure
  .input(z.object({ email: z.string().email(), password: z.string() }))
  .mutation(async ({ input, ctx }) => {
    const user = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
    if (!user[0] || !await bcrypt.compare(input.password, user[0].passwordHash)) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Credenciais inválidas" });
    }
    const token = await new SignJWT({ sub: user[0].id, role: user[0].role })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1y")
      .sign(new TextEncoder().encode(process.env.JWT_SECRET));
    ctx.res.cookie("session", token, { httpOnly: true, secure: true, maxAge: 365 * 24 * 3600 * 1000 });
    return { user: user[0] };
  });
```

### Passo 3 — Substituir Storage de Arquivos

O arquivo `server/storage.ts` usa a Forge API do Manus. Para substituir por AWS S3:

```typescript
// server/storage.ts — Substituição por AWS S3
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({ region: process.env.AWS_REGION });

export async function storagePut(key: string, data: Buffer, contentType?: string) {
  await s3.send(new PutObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET,
    Key: key,
    Body: data,
    ContentType: contentType,
  }));
  return { key, url: `https://${process.env.AWS_S3_BUCKET}.s3.amazonaws.com/${key}` };
}

export async function storageGet(key: string, expiresIn = 3600) {
  const url = await getSignedUrl(s3, new GetObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET, Key: key
  }), { expiresIn });
  return { key, url };
}
```

### Passo 4 — Atualizar a Logo no PDF e na Interface

A logo ALTPREST está hospedada no CDN do Manus (`/manus-storage/altprest-logo-v2_*.png`). Para implantação própria:

```bash
# 1. Hospedar a logo em CDN próprio (Cloudflare, AWS CloudFront, etc.)
# 2. Atualizar a URL em:
#    - client/src/lib/generatePdf.ts (variável LOGO_URL)
#    - Variável de ambiente VITE_APP_LOGO
```

### Passo 5 — Remover Plugin Manus do Vite

```typescript
// vite.config.ts — Remover:
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime"; // REMOVER
// e remover do array plugins: vitePluginManusRuntime(...)
```

---

## 8. Como Exportar os Dados Cadastrados

Para exportar todos os dados do banco atual (Manus/TiDB) antes de migrar:

```bash
# Via mysqldump (requer acesso ao DATABASE_URL):
mysqldump --single-transaction --routines --triggers \
  -h HOST -u USER -pSENHA BANCO > altprest_backup.sql

# Ou via script Node.js (mais seguro para TiDB):
cd /home/ubuntu/pharma-distributor-system
npx tsx scripts/export-data.ts > altprest_data.json
```

O script `export-data.ts` pode ser criado para exportar todas as tabelas em JSON, que depois é reimportado no novo banco via script de seed.

---

## 9. Como Fazer a Implantação em Hospedagem Externa

### Opção A — Railway (recomendado para simplicidade)

```bash
# 1. Criar conta em railway.app
# 2. Criar projeto com MySQL + Node.js service
# 3. Conectar ao repositório GitHub
# 4. Configurar variáveis de ambiente no painel Railway
# 5. O build é automático via: pnpm build && pnpm start
```

### Opção B — VPS (DigitalOcean, Linode, Hetzner)

```bash
# Requisitos mínimos: Ubuntu 22.04, 2GB RAM, 20GB disco
# Node.js 22+, MySQL 8+, Nginx (proxy reverso), PM2 (processo daemon)

# Instalar dependências:
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs mysql-server nginx
npm install -g pnpm pm2

# Clonar e configurar:
git clone https://github.com/sua-org/altprest-sistema.git
cd altprest-sistema
cp .env.example .env
# Editar .env com as credenciais reais
pnpm install
pnpm build
pnpm drizzle-kit migrate

# Iniciar com PM2:
pm2 start dist/index.js --name altprest
pm2 save && pm2 startup

# Configurar Nginx como proxy reverso:
# proxy_pass http://localhost:3000;
```

### Opção C — Docker

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

```bash
docker build -t altprest-sistema .
docker run -p 3000:3000 --env-file .env altprest-sistema
```

---

## 10. Checklist de Migração Completa

- [ ] Provisionar banco MySQL 8+ externo
- [ ] Executar migrações Drizzle no novo banco
- [ ] Exportar dados do banco Manus e importar no novo banco
- [ ] Implementar autenticação própria (e-mail + senha + bcrypt)
- [ ] Substituir `server/storage.ts` por AWS S3 ou Cloudflare R2
- [ ] Hospedar logo ALTPREST em CDN próprio e atualizar URLs
- [ ] Remover `vite-plugin-manus-runtime` do `vite.config.ts`
- [ ] Criar arquivo `.env` com todas as variáveis necessárias
- [ ] Testar build de produção: `pnpm build && pnpm start`
- [ ] Configurar domínio próprio e SSL (Let's Encrypt)
- [ ] Configurar backup automático do banco de dados

---

*Documento gerado automaticamente pela auditoria do sistema ALTPREST — Agosto de 2026.*
