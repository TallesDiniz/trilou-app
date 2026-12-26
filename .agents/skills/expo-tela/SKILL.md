---
name: expo-tela
description: Padrão para criar telas no app Expo do Trilou. Use ao criar ou alterar qualquer tela.
---
- Rotas em `app/` (Expo Router); componentes em `components/`; acesso a dados em `lib/`.
- NativeWind com os tokens de tema claro e escuro de `trilou-design`; nada de cor solta.
- Valide entradas com Zod.
- Trate os estados carregando, vazio e erro.
- Rótulos de acessibilidade (`accessibilityLabel`) em botões só com ícone.
- Escreva ou atualize testes unitários com Jest para validações e lógica da tela.
- Valide apenas no ambiente **web** (`npx expo export --platform web` e conferência no navegador). Não há emulador Android nesta máquina — não tente iniciar emulador nem afirme que validou no Android.
