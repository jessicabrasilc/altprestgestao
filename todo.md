# Sistema de Gestão - Distribuidora de Medicamentos

## Banco de Dados
- [x] Tabela: categories (categorias de produtos)
- [x] Tabela: suppliers (fornecedores)
- [x] Tabela: clients (clientes)
- [x] Tabela: products (produtos com estoque mínimo)
- [x] Tabela: batches (lotes com validade)
- [x] Tabela: stock_movements (entradas/saídas)
- [x] Tabela: purchase_orders (OCs com todos os campos)
- [x] Tabela: purchase_order_items (itens de cada OC)
- [x] Tabela: oc_counter (contador de OC por ano)

## Backend (tRPC Routers)
- [x] Router: suppliers (CRUD)
- [x] Router: clients (CRUD)
- [x] Router: categories (CRUD)
- [x] Router: products (CRUD + alertas)
- [x] Router: stock (batches + movements)
- [x] Router: purchaseOrders (CRUD + número OC automático + status)
- [x] Router: dashboard (mensal, comercial, gerencial)

## Frontend - Layout e Design
- [x] Design system: paleta azul-marinho + dourado (OKLCH)
- [x] Tipografia: Inter (Google Fonts)
- [x] DashboardLayout com sidebar elegante e navegação completa
- [x] Navegação: Compras, Estoque, Clientes, Fornecedores, Dashboards
- [x] Autenticação integrada (login/logout)

## Módulo de Compras
- [x] Listagem de OCs com filtros (status, comprador, busca)
- [x] Cards de resumo (total OCs, valor venda, valor compra)
- [x] Formulário de criação/edição de OC
- [x] Campos: número automático, status, cliente, fornecedor, produtos, forma de pagamento, comprador, data de entrega, valor compra/venda
- [x] Status: a pagar, aprovado, finalizado, rejeitado, faturado, pendente
- [x] Compradores: Kagila, Virgílio, Andressa
- [x] Geração de cotação HTML/PDF com dados do cliente e produtos
- [x] Download direto da cotação pelo comprador
- [x] Cálculo automático de totais e margem

## Módulo de Estoque
- [x] Listagem de produtos com estoque atual
- [x] Cadastro/edição de produtos (nome, genérico, fabricante, preços)
- [x] Controle de lotes com data de validade
- [x] Registro de entradas e saídas (com atualização atômica do estoque)
- [x] Histórico de movimentações
- [x] Alertas de estoque baixo
- [x] Alertas de produtos vencendo (≤ 30 dias) e vencidos

## Cadastros Auxiliares
- [x] CRUD de clientes (com flag novo/recorrente)
- [x] CRUD de fornecedores
- [x] CRUD de categorias (backend pronto, UI implementada)

## Dashboards
- [x] Dashboard Mensal: tabela anual (12 meses) com Receita, Lucro, Margem, Cotações, Pedidos, Conversão, Compras, Estoque
- [x] Dashboard Comercial: indicadores com variação mês anterior
- [x] Dashboard Comercial: ranking de compradores
- [x] Dashboard Comercial: ranking de fornecedores
- [x] Dashboard Comercial: tabela de produtos comprados com acima/abaixo do mercado
- [x] Dashboard Gerencial: 10 KPIs do mês em cards
- [x] Dashboard Gerencial: 6 perguntas estratégicas respondidas (Insights)

## Autenticação e Usuários
- [x] Perfis: admin e comprador (campo buyerName)
- [x] Autenticação via Manus OAuth
- [x] Guard de autenticação em todas as rotas protegidas

## Testes
- [x] Testes unitários: purchaseOrders.list, suppliers.list, clients.list, products.list, products.alerts, auth.logout
- [x] 7 testes passando (2 arquivos de teste)

## Melhorias Solicitadas
- [x] Adicionar campo de quantidade por lote na tabela batches (schema + migração)
- [x] Exibir e editar quantidade por lote na página de Lotes
- [x] Melhorar página de Estoque de Produtos com coluna de quantidade em destaque
- [x] Botão de excluir produto na página de Estoque (com confirmação AlertDialog e exclusão em cascata de lotes/movimentações)
- [x] Dados institucionais da ALTPREST no rodapé do PDF de cotação (CNPJ, telefone, e-mail, endereço)
- [x] Botões de editar e excluir em Movimentações de estoque
- [x] Painel específico para o perfil estoquista (alertas de vencimento, estoque baixo, movimentações recentes)
- [x] Filtro por período de datas na tela de Movimentações
- [x] Botão de exportar PDF de vencimentos no Painel do Estoquista
- [x] Confirmar/ajustar modal de confirmação ao excluir movimentação
- [x] Alerta de lotes vencidos ao registrar saída de estoque no modal de Movimentações
- [x] Botão de exportar PDF de movimentações filtradas por período
- [x] Bloqueio de saída de estoque quando todos os lotes do produto estão vencidos
- [x] Bug: botão excluir categorias não funciona
- [x] Botão exportar relatório PDF do estoque completo com quantidades e status
- [x] Painel lateral (Sheet) de histórico de movimentações por produto na tela de Estoque
- [x] Busca avançada na tela de Lotes: filtros por data de validade e fornecedor (concluído)
- [x] Exportar PDF de Lotes filtrados para auditorias
- [x] Busca por texto e filtro por categoria na tela de Produtos (Inventory.tsx)
- [x] Ranking dos 10 produtos mais movimentados no Dashboard
- [x] Exportação de Ordem de Compra em PDF
- [x] Botão e modal/página de editar cotação na tela de Cotações
- [x] Seletor de status Recebida/Enviada/Aprovada/Rejeitada em cada cotação
- [x] Atualizar COT-2026-0007 com cliente DESAM e fornecedor ALTPREST
- [x] Cotação 0109.26 (LABORATÓRIO) importada como COT-2026-0007 com 7 itens, margem 1.8x
- [x] 14 produtos da NF 000.000.498 cadastrados no estoque com lotes e movimentações de entrada
- [x] Corrigir erros de acesso e de cadastro reportados por usuários em Clientes, Produtos e demais módulos
- [x] Corrigir persistência insegura da sessão no navegador e validar a renderização de Clientes, Produtos, Lotes e Movimentações
- [x] Executar testes de compilação, rotas críticas e interface antes de republicar a correção
- [x] Validar os contratos de cadastro de Clientes e Produtos com testes automatizados de sucesso e erro de entrada
- [x] Extrair o orçamento da Jéssica e cadastrar a nova cotação com os produtos e valores informados
- [x] Isolar operacionalmente o módulo de estoque da área comercial e revisar seus acessos
- [x] Diagnosticar e corrigir falhas de cadastro em Produtos, Lotes e Movimentações
- [x] Validar ponta a ponta o módulo de estoque com testes de cadastro, edição, entrada e saída
- [x] Adicionar testes explícitos para criação e edição de produto, criação e edição de lote, entrada e saída de estoque por lote
- [x] Registrar validação manual dos fluxos críticos de Produtos, Lotes e Movimentações, incluindo erros esperados e rastreabilidade
- [x] Executar validação alternativa dos fluxos críticos de estoque sem depender da sessão de navegador compartilhada
- [x] Reproduzir e registrar os erros de tarefa relatados pelos usuários com os perfis admin, comprador e estoquista
- [x] Corrigir falhas de autenticação, autorização ou persistência que bloqueiem operações reais
- [x] Validar criação, edição e exclusão nos fluxos críticos antes de republicar a correção
- [ ] Reproduzir os fluxos por perfil administrativo, comprador e estoquista e registrar o resultado de autorização
- [ ] Validar sessão persistida e acesso aos módulos protegidos após login no domínio publicado
- [ ] Executar validação explícita de criação, edição e exclusão nos fluxos críticos afetados e registrar as evidências
- [ ] Salvar e publicar a correção de sessão após a validação final
- [x] Revisar arquivos sensíveis e preparar exportação segura do código-fonte para GitHub privado
- [x] Criar documentação e comandos de envio do projeto para repositório privado do GitHub
- [x] Gerar e validar pacote compactado do código-fonte sem credenciais, dependências ou artefatos locais
- [x] Verificar a conta GitHub autorizada e definir o repositório privado de destino
- [x] Criar ou conectar o repositório privado e enviar o código-fonte seguro da ALTPREST
- [x] Confirmar o acesso privado ao repositório e registrar a entrega
- [x] Gerar um pacote compactado do código-fonte excluindo dependências, logs, ambiente e artefatos locais
- [x] Validar o conteúdo do pacote compactado para comprovar ausência de credenciais e arquivos temporários
