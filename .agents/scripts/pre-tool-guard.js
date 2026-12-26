'use strict';

const fs = require('fs');
const path = require('path');

function output(decision, reason) {
  const payload = reason ? { decision, reason } : { decision };
  process.stdout.write(JSON.stringify(payload));
  process.exit(0);
}

function collectWrittenText(args) {
  const chunks = [];
  if (!args || typeof args !== 'object') return '';
  if (typeof args.Content === 'string') chunks.push(args.Content);
  if (typeof args.Replacement === 'string') chunks.push(args.Replacement);
  if (typeof args.ReplacementContent === 'string') chunks.push(args.ReplacementContent);
  if (Array.isArray(args.Edits)) {
    for (const edit of args.Edits) {
      if (edit && typeof edit.Replacement === 'string') chunks.push(edit.Replacement);
    }
  }
  if (Array.isArray(args.ReplacementChunks)) {
    for (const chunk of args.ReplacementChunks) {
      if (chunk && typeof chunk.ReplacementContent === 'string') {
        chunks.push(chunk.ReplacementContent);
      }
    }
  }
  return chunks.join('\n');
}

function normalizePath(p) {
  return String(p || '').replace(/\\/g, '/');
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});

process.stdin.on('end', () => {
  let input;
  try {
    input = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    output('allow');
    return;
  }

  const toolCall = input.toolCall || {};
  const toolName = String(toolCall.name || '');
  const args = toolCall.args || {};
  const cwd = input.cwd || process.cwd();

  if (toolName === 'run_command') {
    const cmd = String(args.CommandLine || args.command || '');

    if (/\bgit\s+merge\b/i.test(cmd)) {
      output('deny', 'Bloqueado pela política do Trilou: somente o usuário faz git merge.');
    }

    if (/\bgit\s+push\b[^\n]*(\s--force\b|\s-f\b)/i.test(cmd)) {
      output('deny', 'Bloqueado pela política do Trilou: git push --force não é permitido.');
    }

    if (/\bgit\s+reset\s+--hard\b/i.test(cmd)) {
      output('deny', 'Bloqueado pela política do Trilou: git reset --hard não é permitido.');
    }

    if (/\bgit\s+add\b[^\n]*(^|\s)\.env(\s|$|["'])/i.test(cmd)) {
      output('deny', 'Bloqueado pela política do Trilou: nunca versione o arquivo .env (use apenas .env.example).');
    }

    if (/\b(expo\s+run:android|expo\s+start\b[^\n]*--android|emulator\s+-avd)\b/i.test(cmd)) {
      output('deny', 'Não há emulador Android nesta máquina: execute testes e validações apenas no ambiente web.');
    }

    output('allow');
    return;
  }

  const fileTools = new Set([
    'edit_file',
    'write_file',
    'replace_file_content',
    'multi_replace_file_content',
  ]);

  if (fileTools.has(toolName)) {
    const rawPath = args.Path || args.TargetFile || args.path || '';
    const normPath = normalizePath(rawPath);
    const resolvedPath = path.isAbsolute(rawPath) ? rawPath : path.resolve(cwd, rawPath);

    // 1. Impede edição/sobrescrita de migração SQL já existente
    if (/(^|\/)supabase\/migrations\/[^/]+\.sql$/i.test(normPath) && fs.existsSync(resolvedPath)) {
      output(
        'deny',
        'Bloqueado pela política do Trilou: não edite migrações SQL já existentes em supabase/migrations/. Crie uma nova migração.'
      );
    }

    // 2. Impede vazamento de service_role no código do app ou em variáveis EXPO_PUBLIC_
    const writtenText = collectWrittenText(args);
    const isAppCode = /(^|\/)(app|components|lib)\//i.test(normPath);

    if (/EXPO_PUBLIC_[A-Z0-9_]*SERVICE_ROLE/i.test(writtenText)) {
      output(
        'deny',
        'Bloqueado pela política do Trilou: nunca exponha a chave service_role em variáveis EXPO_PUBLIC_*.'
      );
    }

    if (isAppCode && /\b(SUPABASE_SERVICE_ROLE_KEY|service_role)\b/i.test(writtenText)) {
      output(
        'deny',
        'Bloqueado pela política do Trilou: a chave service_role nunca pode ser usada no código do app.'
      );
    }
  }

  output('allow');
});
