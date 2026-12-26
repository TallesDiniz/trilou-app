# Telas e entregas
Navegação: Início, Biblioteca, Adicionar, Resumo, Perfil.

## Entrega 1: registro
- Entrar e cadastrar (com escolha público ou privado)
- Início: itens em andamento
- Adicionar: exige só tipo, título e status
- Biblioteca: capas com filtros por tipo, status e período
- Detalhe: progresso, histórico, nota, comentário, visibilidade
- Perfil e Configurações (tema, privacidade, exportar dados e excluir conta - LGPD)

## Entrega 2: resumos
- Capas, concluídos, desistidos e notas por semana (segunda a domingo), mês e ano

## Entrega 3: social
- Atividade no Início, seguidores, solicitações, link de convite, reações, bloqueios

## Ordem das tarefas e critérios de aceite (Entrega 1)

### 1. Projeto, tema e navegação
- Projeto Expo + TypeScript (`strict`) + Expo Router + NativeWind configurados com as 5 abas da navegação.
- Tokens de tema claro e escuro de `trilou-design` aplicados (sem cor solta) e alternância funcional na web.
- Jest (`npm test`), ESLint (`npm run lint`) e `npx tsc --noEmit` configurados e passando.
- `.env.example` versionado e `.env` ignorado no `.gitignore`.

### 2. Tabelas e RLS com testes de acesso negado
- Migração SQL criando todas as tabelas de `docs/dados.md`, chaves, check constraints, bucket `capas` e RLS habilitado em tudo.
- Função SQL reutilizável de visibilidade (sem recursão; `search_path` fixo se `security definer`).
- Suíte automatizada Jest (`npm run test:rls`) rodando contra o Supabase de dev com `anon key` e usuários de teste cobrindo: dono, anônimo, não seguidor, pendente, aceito e bloqueado.

### 3. Cadastro e login
- Fluxos de cadastro e login com e-mail/senha e Google (Supabase Auth), com validação Zod.
- Escolha de perfil público ou privado (padrão privado) e criação automática do registro em `perfis` com `username` único.
- Estados carregando, erro e redirecionamento autenticado/não autenticado validados na web.

### 4. Adicionar e Biblioteca
- Fluxo Adicionar exigindo apenas `tipo`, `titulo` e `status` (com validação Zod e upload opcional de capa no bucket `capas`).
- Biblioteca exibindo capas 2:3 com filtros por tipo, status e período, além dos estados carregando, vazio e erro.
- Testes Jest cobrindo validações de formulário e filtros.

### 5. Progresso, encerramento, Início e Perfil/LGPD
- Tela Detalhe com atualização de progresso (criando `registros`), histórico, nota (0,5 a 5), comentário e controle de visibilidade (`privado` e `comentario_publico`).
- Tela Início listando itens `em andamento` com acesso rápido ao detalhe.
- Perfil e Configurações com tema claro/escuro, alternância público/privado, exportar dados (JSON) e excluir conta (LGPD).
