# Dados
| Tabela | Campos |
|---|---|
| perfis | id (= auth.users), nome, username único, publico (padrão false), tema |
| itens | id, criado_por, tipo, titulo, capa, total, unidade |
| jornadas | id, usuario_id, item_id, status, nota, privado, comentario_publico, inicio, inicio_precisao, fim, fim_precisao |
| comentarios | jornada_id, texto |
| registros | id, jornada_id, data, valor_atual, avanco, temporada, episodio |
| seguimentos | seguidor_id, seguido_id, estado (pendente, aceito) |
| bloqueios | bloqueador_id, bloqueado_id |
| reacoes | usuario_id, registro_id, tipo (única por usuário e registro) |

## Regras de modelagem e visibilidade
- **Comentários:** ficam em tabela própria porque o RLS protege linhas, não colunas.
- **E-mail:** fica só em `auth.users` (nunca duplicar em `perfis`).
- **Unidades:** páginas ou % (livro), episódios (série), visto (filme), horas (jogo), módulos (curso).
- **Datas com precisão (`inicio`/`fim`):** armazenadas como `date` normalizado para o dia 1 quando a precisão for `mes` ou `ano` (`null` quando `desconhecida`), junto de `inicio_precisao` / `fim_precisao` com valores permitidos: `'dia' | 'mes' | 'ano' | 'desconhecida'`.
- **Perfis:** `nome` e `username` são visíveis para usuários autenticados (para busca e link de convite), exceto quando houver bloqueio entre os usuários. Perfil privado protege `jornadas`, `registros`, `comentarios` e `itens`.
- **Bloqueios:** efeito bidirecional na visibilidade (nenhum vê perfil, jornadas, registros ou comentários do outro). Apenas o `bloqueador_id` pode ler/inserir/remover seus próprios registros em `bloqueios`; a checagem de visibilidade nas outras tabelas usa função SQL `security definer` com `search_path` fixo.
- **Jornada visível a outro:** não privada E (perfil público OU seguimento aceito) E sem bloqueio (em nenhuma direção).
- **Comentário visível a outro:** jornada visível E `comentario_publico = true`.
- **Itens e registros:** cada pessoa tem seus próprios itens e pode ter mais de uma jornada para o mesmo item (ex.: releitura). Um `item` é visível a outro usuário se existir ao menos uma jornada visível ligada a ele; `registros` seguem a visibilidade da respectiva jornada.
- **Reações:** `tipo` restrito por check constraint (`'curtir'`, `'aplaudir'`, `'surpresa'`, `'fogo'`). Só pode ler/criar reação quem consegue ver a jornada do `registro`; só o dono da reação pode removê-la.
- **Storage de capas:** bucket privado `capas`, caminho `{user_id}/{item_id}.{ext}`, tipos aceitos `image/jpeg`, `image/png`, `image/webp` e limite de 2 MB. Escrita/exclusão apenas quando `auth.uid() = user_id`; leitura segue a mesma regra de visibilidade do item/jornada.
