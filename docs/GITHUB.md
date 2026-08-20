# Publicação privada no GitHub

O repositório deve permanecer privado e não deve conter segredos. O arquivo `.gitignore` já exclui variáveis de ambiente, dependências, relatórios, logs e saídas de compilação.

## Verificações recomendadas

Antes de cada envio, execute:

```bash
pnpm test
pnpm run build
git status
```

Revise o resultado de `git status` e confirme que `.env`, credenciais, certificados e arquivos de banco não aparecem no conjunto de alterações.

## Fluxo para novos colaboradores

```bash
git clone <URL_PRIVADA_DO_REPOSITORIO>
cd altprest-sistema-gestao
pnpm install
# Configure o .env local com variáveis fornecidas por canal seguro.
pnpm run dev
```

Ao conceder acesso no GitHub, prefira convites individuais e conceda permissão de escrita somente a quem realmente precisa alterar o código.
