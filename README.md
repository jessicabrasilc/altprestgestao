# ALTPREST — Gestão Comercial e Estoque

Sistema interno para gestão de cotações, ordens de compra, clientes, fornecedores, produtos, lotes, movimentações e indicadores da ALTPREST.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | React 19, TypeScript, Vite e Tailwind CSS |
| Serviços | Node.js, Express 4 e tRPC 11 |
| Dados | MySQL/TiDB com Drizzle ORM |
| Autenticação atual | OAuth com sessão em cookie HTTP-only |
| Testes | Vitest |

## Estrutura principal

```text
client/        Interface React
server/        API tRPC, regras de negócio e autenticação
drizzle/       Esquema e migrações do banco de dados
shared/        Tipos e constantes compartilhados
```

## Instalação local

Use Node.js 22 e pnpm.

```bash
pnpm install
pnpm test
pnpm run build
pnpm run dev
```

O servidor de desenvolvimento inicia sem porta fixa; consulte o terminal para acessar o endereço local.

## Configuração de ambiente

As credenciais **não estão incluídas** neste repositório. Configure-as exclusivamente no ambiente de hospedagem ou em um arquivo `.env` local, que é ignorado pelo Git.

As configurações necessárias estão descritas em [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md). Para uma implantação independente, também será necessário substituir a autenticação OAuth atual por um provedor próprio ou manter um provedor OAuth compatível.

## Validação antes de publicar

```bash
pnpm test
pnpm run build
```

Não envie arquivos `.env`, chaves privadas, certificados, diretórios `node_modules`, relatórios de cobertura, arquivos de log ou artefatos de compilação ao Git.

## Operação de estoque

O módulo de estoque possui uma área operacional própria para painel, produtos, lotes e movimentações. As novas movimentações podem ser vinculadas a lote e o sistema bloqueia saídas em lote vencido. O registro detalhado da validação está em [`STOCK_VALIDATION.md`](STOCK_VALIDATION.md).

## Licença e acesso

Este repositório é privado e destinado exclusivamente à operação da ALTPREST. Mantenha permissões de escrita restritas às pessoas responsáveis pela manutenção do sistema.
