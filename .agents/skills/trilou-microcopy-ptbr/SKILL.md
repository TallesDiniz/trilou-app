---
name: trilou-microcopy-ptbr
description: Microcopy do Trilou em português do Brasil: tom, botões, erros, estados vazios, carregando, confirmações, notificações e rótulos de acessibilidade. Use ao escrever ou revisar qualquer texto de interface.
---

# Microcopy do Trilou em pt-BR

Todo texto visível ao usuário (e rótulos de acessibilidade) é em **português do Brasil**, direto, humano e sem jargão técnico. Baseie-se nas regras e referências de `better-microcopy` e `ux-writing`, mas escreva exemplos próprios em pt-BR — não traduza literalmente.

## Voz e tom

- Frases curtas, uma ideia por frase; sentence case em títulos e botões.
- Acolhedor e direto, sem culpar o usuário, sem ironia, sem exclamações em excesso e sem termos de marketing.
- Consistência com `trilou-design` e com os nomes de status do app (`Em andamento`, `Concluído`, `Desistido`, `Pausado`, `Quero consumir`).
- Nunca exibir termo em inglês, mensagem crua do banco/Supabase, stack trace, código de erro ou "null/undefined".

## Botões e ações

- Use **verbo + objeto específico**: "Salvar alterações", "Adicionar à biblioteca", "Excluir conta", "Compartilhar", "Quero consumir", "Publicar comentário", "Mostrar spoiler", "Ocultar spoiler", "Marcar como lida".
- Evite genéricos como "OK", "Enviar" ou "Sim" quando houver ação clara.
- Ação destrutiva deixa explícito o efeito: "Excluir conta permanentemente", "Excluir comentário", "Bloquear usuário".
- Em confirmação destrutiva, diga consequência + ação e ofereça "Cancelar"; mantenha o padrão de confirmação já usado no app quando aplicável.

## Erros acionáveis

Estrutura: **[o que falhou] + [por quê, se útil e seguro] + [ação/reação]**.

- Exibir junto ao campo/CTA relacionado (não só em toast), preservando o que o usuário digitou.
- Exemplos:
  - "Não foi possível salvar o progresso. Verifique sua conexão e tente novamente."
  - "Informe um e-mail válido para continuar."
  - "Link inválido ou expirado. Gere um novo convite."
  - "Não foi possível excluir o comentário. Tente novamente."
- Não exponha detalhes internos nem culpe o usuário; anuncie erros com `alert`/live region (`accessibilityLiveRegion`/`role="alert"` no web) sem duplicar.

## Estados vazios, carregando e sucesso

- **Vazio:** título curto + contexto + ação principal. Ex.: "Nenhuma notificação por aqui. Interaja com amigos para receber avisos."
- **Carregando:** skeleton/indicador com rótulo acessível (ex.: "Carregando notificações"); não use texto falso de sucesso.
- **Sucesso:** confirmação concisa e verdadeira; não diga "Salvo" se a operação falhou ou ainda está pendente. Em salvamento automático, use estado discreto ("Salvo automaticamente").
- **Notificações/contagem:** "3 notificações não lidas"; `accessibilityLabel` completo no sino/badge ("Notificações, 3 não lidas").

## Notificações in-app e social

- Diga quem agiu + o quê + onde, sem PII desnecessária: "@ana curtiu seu registro de Matrix"; "Você tem uma nova solicitação de @joao".
- Texto de spoiler sempre com estado: "Mostrar spoiler"/"Ocultar spoiler" e `accessibilityState` coerente.
- Denúncia/moderação: linguagem neutra e sem acusação ("Denunciar comentário", "Selecione um motivo", "Denúncia enviada para análise").

## Acessibilidade dos textos

- `accessibilityLabel` em botões só com ícone; se houver texto visível, não duplicar.
- Rótulos de ícones/controles devem fazer sentido isolados (ex.: "Fechar", "Voltar", "Abrir notificações") e refletir o estado (`selected`, `expanded`, `disabled`).
- Títulos de modal/tela devem ser anunciados; não use placeholder como único rótulo de campo.
- Evite truncar mensagens essenciais; use texto curto e claro em vez de abreviações.

## Checklist de revisão

- [ ] Todos os textos estão em pt-BR e sem jargão/inglês.
- [ ] Botões têm verbo e objeto claros.
- [ ] Erros explicam o que falhou, onde aparecem e qual a próxima ação.
- [ ] Vazio/carregando/sucesso cobrem todos os estados da tela.
- [ ] Rótulos de acessibilidade descrevem ação/estado e não duplicam texto visível.
- [ ] Textos respeitam `trilou-design` e o escopo aprovado da tarefa.
- [ ] Nenhuma string técnica, segredo ou dado pessoal desnecessário aparece.
