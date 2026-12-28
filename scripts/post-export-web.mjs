import fs from 'node:fs';
import path from 'node:path';

/**
 * Cria cópias sem colchetes dos HTMLs de rotas dinâmicas em `dist/` para que
 * rewrites em CDNs estáticas (como Vercel) sirvam `/u/:username` e `/jornada/:id`
 * sem conflito de sintaxe com `[param]`.
 */
const DYNAMIC_COPIES = [
  ['dist/u/[username].html', 'dist/u/_dynamic.html'],
  ['dist/jornada/[id].html', 'dist/jornada/_dynamic.html'],
];

for (const [srcRel, destRel] of DYNAMIC_COPIES) {
  const src = path.resolve(srcRel);
  const dest = path.resolve(destRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Arquivo esperado após expo export não encontrado: ${srcRel}`);
  }
  fs.copyFileSync(src, dest);
}
