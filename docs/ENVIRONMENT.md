# Configuração de ambiente

Este documento lista **nomes de variáveis**, nunca valores secretos. Configure os valores no painel seguro da hospedagem escolhida (ex.: Railway) ou no arquivo local `.env`, que não deve ser versionado.

| Variável | Obrigatória | Finalidade |
| --- | --- | --- |
| `DATABASE_URL` | Sim | String de conexão do banco MySQL compatível. |
| `JWT_SECRET` | Sim | Segredo forte (mín. 32 caracteres aleatórios) para assinatura da sessão. |
| `ADMIN_EMAIL` | Não (recomendado) | E-mail do primeiro usuário admin, criado automaticamente na primeira inicialização se a tabela `users` estiver vazia. Padrão: `admin@altprest.com.br`. |
| `ADMIN_PASSWORD` | Não (recomendado) | Senha do primeiro usuário admin. Se não definida, uma senha aleatória é gerada e impressa nos logs do servidor na primeira execução. |
| `AWS_S3_BUCKET` | Não | Bucket S3 (ou compatível) para upload de anexos de cotação. Sem isso, upload de anexos fica desabilitado — o restante do sistema funciona normalmente. |
| `AWS_REGION` | Não | Região do bucket S3. |
| `AWS_ACCESS_KEY_ID` | Não | Credencial de acesso ao S3. |
| `AWS_SECRET_ACCESS_KEY` | Não | Credencial de acesso ao S3. |
| `PORT` | Não | Porta HTTP do servidor. Padrão: 3000 (Railway define automaticamente). |

## Regras de segurança

> Não copie valores de produção para o código, arquivos de documentação, issues, pull requests ou histórico do Git.

Use um segredo aleatório de alta entropia em `JWT_SECRET`. O usuário do banco deve ter somente as permissões necessárias ao banco da aplicação. Em produção, use HTTPS para que os cookies de sessão sejam transmitidos apenas de forma segura.

## Autenticação

O sistema usa login próprio (e-mail + senha) com hash `scrypt` (módulo nativo do Node, sem dependências externas) e sessão em cookie HTTP-only assinado com JWT (`JWT_SECRET`). O primeiro acesso deve ser feito com o usuário admin criado automaticamente (ver `ADMIN_EMAIL`/`ADMIN_PASSWORD` acima); a partir daí, novos usuários são cadastrados pela tela **Usuários** (acesso admin).
