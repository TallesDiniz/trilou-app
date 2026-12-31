# Produto
Objetivo: registrar o que a pessoa consome ou consumiu e resumir por semana, mês e ano. Primeiro público: o dono e 5 a 10 amigos. **Restrição obrigatória: projeto 100% gratuito e não-comercial** (mantém TMDB gratuito e protege os limites do Supabase Free: 500 MB DB, 1 GB Storage e 5 GB egress).

## Escopo entregue na v1.0.0
- Tipos: livro, filme, série, jogo, curso. Cadastro manual na v1.0.0; busca automática na Onda 2.
- Status: quero consumir, em andamento, pausado, concluído, desistido.
- Nota opcional: 0,5 a 5, passo 0,5.
- Datas: dia, mês, ano ou desconhecida.
- Login: Google ou e-mail e senha (Supabase Auth).
- Social (v1.0.0): seguidores, solicitações, link de convite, perfil público ou privado (padrão privado), feed de atividade, reações, bloquear e remover seguidor.
- Público para privado: seguidores atuais continuam; novos precisam de aprovação.
- Temas claro e escuro. Exportar dados e excluir conta (LGPD — incluídos em Perfil e Configurações na Entrega 1).
- Fora da v1.0.0: chat privado, importação em massa, uso sem internet, imagem para compartilhar e upload livre de imagens em posts.

## Evolução pós-v1.0.0 (Caminho 3 — Híbrido em 5 Ondas)
Evolução incremental, uma tarefa por vez, sobre a base entregue na `v1.0.0`:
- **Onda 1 (v1.1 — Fundação do Roadmap):** base de banco/Storage para avatar, bio, metadados externos e ciclos (`numero_ciclo`), tela dedicada de **Configurações (`/configuracoes`) fora da navbar** acessada pelo Perfil, fluxo de **Reler / Reassistir / Rejogar** na tela Detalhe e **polimento Web/PWA** (sem auto-zoom em inputs mobile + ícones/manifest PWA).
- **Onda 2 (v1.2 — Desktop responsivo + Animações + Catálogo Automático):** layout **Desktop responsivo** (sidebar lateral `>= 1024px`), **animações** com Reanimated v4 (respeitando `prefers-reduced-motion`) e busca de catálogo via Edge Function com cache leve usando APIs gratuitas (**TMDB** para filmes/séries com atribuição obrigatória, **Google Books + Open Library** para livros, **RAWG** para jogos até 20k req/mês com link ativo; cursos continuam manuais).
- **Onda 3 (v1.3 — Gestão de Obra, Identidade, Gamificação e Retrospectiva):** **excluir item/ciclo da biblioteca** (com limpeza segura de capa), **metadados ricos** (autor em livros, duração e diretor em filmes, duração e diretor/produtor em séries), foto de perfil (presets SVG locais + upload comprimido), Perfil estilo Instagram, **Badges/Conquistas evolutivas estilo GitHub** e **Rewind estilo Spotify (Mensal e Anual)**.
- **Onda 4 (v1.4 — Social Essencial):** **notificações in-app** estilo Instagram (via triggers no banco), **feed público de resenhas/resumos** e botão **"+ Quero consumir"** a partir de outros usuários (somando aos seguidores, solicitações, convites e bloqueios já entregues na v1.0.0).
- **Onda 5 (v1.5 — Comunidade Aberta):** **posts estilo Reddit/X** (**somente texto + card opcional de obra**, com tag de spoiler e sem upload livre de imagens para preservar os limites gratuitos), **comentários sociais** em atividades/posts (1 nível de resposta) e **moderação básica** (denunciar/apagar).
