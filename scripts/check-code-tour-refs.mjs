#!/usr/bin/env node
/*
 * Copyright 2026 The backstage-plugin-temporal Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLACEHOLDER_REFS = new Set(['path#symbol', '檔案#符號']);
const CODE_PATH_PREFIXES = [
  'plugins/',
  'packages/',
  'scripts/',
  'e2e-tests/',
  'test-fixtures/',
  '.github/',
  'yarn.config.cjs',
  '.dependency-cruiser.cjs',
  'package.json',
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function listIfExists(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(predicate)
    .sort()
    .map(name => path.join(dir, name));
}

function collectFiles(rootDir) {
  const mdFiles = [];
  const fixedMd = [
    'README.md',
    'CONTRIBUTING.md',
    'SECURITY.md',
    'docs/glossary.md',
    'docs/zh-TW/glossary.md',
  ];
  for (const rel of fixedMd) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full)) mdFiles.push(full);
  }
  mdFiles.push(
    ...listIfExists(path.join(rootDir, 'docs/reference'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/zh-TW/reference'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/code-tour'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/zh-TW/code-tour'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/user-guide'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/zh-TW/user-guide'), n =>
      n.endsWith('.md'),
    ),
  );

  const svgFiles = [
    ...listIfExists(
      path.join(rootDir, 'docs/images'),
      n => n.startsWith('code-tour-') && n.endsWith('.svg'),
    ),
    ...listIfExists(
      path.join(rootDir, 'docs/zh-TW/images'),
      n => n.startsWith('code-tour-') && n.endsWith('.svg'),
    ),
  ];

  return { mdFiles, svgFiles };
}

function isRegexStart(out) {
  const trimmed = out.trimEnd();
  if (trimmed.length === 0) return true;
  const last = trimmed[trimmed.length - 1];
  if ('([{:;,=!?&|^~+-*%<>'.includes(last)) return true;
  const kwMatch = trimmed.match(
    /(?:^|[^A-Za-z0-9_$])([A-Za-z_$][A-Za-z0-9_$]*)$/,
  );
  if (!kwMatch) return false;
  return new Set([
    'return',
    'case',
    'in',
    'of',
    'throw',
    'typeof',
    'void',
    'delete',
    'yield',
    'await',
    'else',
    'do',
    'new',
  ]).has(kwMatch[1]);
}

function stripJsCommentsAndStrings(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  const templateBraceDepths = [];

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < len && source[i] !== '\n') i++;
      continue;
    }

    // Block comment (preserve newlines)
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      out += ' ';
      continue;
    }

    // Regex literal (skip contents so quotes/backticks inside `/.../` don't open strings)
    if (ch === '/' && isRegexStart(out)) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len && source[j] !== '\n') {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === '[') {
          inClass = true;
        } else if (source[j] === ']') {
          inClass = false;
        } else if (source[j] === '/' && !inClass) {
          j++;
          while (j < len && /[a-z]/i.test(source[j])) j++;
          closed = true;
          break;
        }
        j++;
      }
      if (closed) {
        out += ' ';
        i = j;
        continue;
      }
    }

    // Single or double quoted string literal
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += ' ';
      i++;
      while (i < len && source[i] !== quote) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '\n') out += '\n';
        i++;
      }
      i++;
      continue;
    }

    // Template literal start
    if (ch === '`') {
      out += ' ';
      i++;
      while (i < len && source[i] !== '`') {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '$' && source[i + 1] === '{') {
          out += ' ';
          i += 2;
          templateBraceDepths.push(1);
          break;
        }
        if (source[i] === '\n') out += '\n';
        i++;
      }
      if (i < len && source[i] === '`') i++;
      continue;
    }

    // Track braces inside template literal `${...}` expressions
    if (templateBraceDepths.length > 0) {
      if (ch === '{') {
        templateBraceDepths[templateBraceDepths.length - 1]++;
      } else if (ch === '}') {
        templateBraceDepths[templateBraceDepths.length - 1]--;
        if (templateBraceDepths[templateBraceDepths.length - 1] === 0) {
          templateBraceDepths.pop();
          out += ' ';
          i++;
          // Resume scanning template literal text until next `${` or closing `` ` ``
          while (i < len && source[i] !== '`') {
            if (source[i] === '\\') {
              i += 2;
              continue;
            }
            if (source[i] === '$' && source[i + 1] === '{') {
              out += ' ';
              i += 2;
              templateBraceDepths.push(1);
              break;
            }
            if (source[i] === '\n') out += '\n';
            i++;
          }
          if (i < len && source[i] === '`') i++;
          continue;
        }
      }
    }

    out += ch;
    i++;
  }

  return out;
}

function hasMethodDeclaration(code, escapedSymbol) {
  const re = new RegExp(
    `(?:^|[\\n;{,])\\s*(?:(?:public|private|protected|static|readonly|override|abstract|async|get|set)\\s+)*${escapedSymbol}(?:<[^>\\n]*>)?\\s*\\(`,
    'g',
  );
  let match;
  while ((match = re.exec(code)) !== null) {
    // Scan balanced parentheses to find the closing `)`
    let depth = 1;
    let i = match.index + match[0].length;
    while (i < code.length && depth > 0) {
      if (code[i] === '(') depth++;
      else if (code[i] === ')') depth--;
      i++;
    }
    if (depth !== 0) continue;
    // Skip whitespace after `)` and verify it's a declaration (`{` or `: ReturnType`), not a call site
    while (i < code.length && /\s/.test(code[i])) i++;
    if (code[i] === '{' || code[i] === ':') {
      return true;
    }
  }
  return false;
}

function symbolExistsInSource(source, filePath, symbol) {
  const escaped = escapeRegex(symbol);
  if (filePath.endsWith('.css')) {
    const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
    return new RegExp(`(?:\\.|--)${escaped}(?![A-Za-z0-9_-])`).test(css);
  }
  if (filePath.endsWith('.yaml') || filePath.endsWith('.yml')) {
    const yaml = source.replace(/(^|\s)#.*$/gm, '$1');
    return new RegExp(
      `(?:^|\\s)${escaped}\\s*:|operationId:\\s*${escaped}\\b`,
      'm',
    ).test(yaml);
  }
  if (filePath.endsWith('.json')) {
    return new RegExp(`"${escaped}"\\s*:`).test(source);
  }
  const code = stripJsCommentsAndStrings(source);
  if (symbol === 'default') {
    return /\bexport\s+default\b/.test(code);
  }
  // TypeScript / JavaScript / CommonJS / ESM declarations, exports, methods, properties
  const declPatterns = [
    new RegExp(
      `\\b(?:export\\s+(?:default\\s+)?(?:declare\\s+)?(?:abstract\\s+)?(?:async\\s+)?)?(?:function\\*?|class|interface|type|enum|const|let|var)\\s+${escaped}\\b`,
    ),
    new RegExp(
      `(?:^|[\\n;{,])\\s*(?:(?:public|private|protected|static|readonly|override)\\s+)*${escaped}\\s*(?:\\??:(?!=)|=(?!=))`,
    ),
    new RegExp(`\\bexport\\s*\\{[^}]*\\b${escaped}\\b[^}]*\\}`),
    new RegExp(`\\bexport\\s*\\*\\s+as\\s+${escaped}\\b`),
    new RegExp(`\\bmodule\\.exports\\b[\\s\\S]*\\b${escaped}\\b`),
  ];
  return (
    declPatterns.some(re => re.test(code)) ||
    hasMethodDeclaration(code, escaped)
  );
}

function validatePathSymbol(rootDir, sourceFile, rawRef, errors, stats) {
  if (PLACEHOLDER_REFS.has(rawRef)) return;
  // Skip literal `#` character, markdown heading examples (`## Terms`), and URL queries
  if (rawRef === '#' || /^#+\s/.test(rawRef) || rawRef.startsWith('?')) return;

  stats.refsChecked++;
  const hashIndex = rawRef.indexOf('#');
  const relPath = rawRef.slice(0, hashIndex);
  const symbol = rawRef.slice(hashIndex + 1);

  if (!relPath || !symbol || symbol.includes('#')) {
    errors.push(
      `${sourceFile}: invalid path#symbol reference \`${rawRef}\` (expected repo-relative path#symbol)`,
    );
    return;
  }

  const fullPath = path.resolve(rootDir, relPath);
  if (
    !fullPath.startsWith(path.resolve(rootDir) + path.sep) ||
    !fs.existsSync(fullPath) ||
    !fs.statSync(fullPath).isFile()
  ) {
    errors.push(
      `${sourceFile}: referenced file does not exist for \`${rawRef}\``,
    );
    return;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  if (!symbolExistsInSource(content, relPath, symbol)) {
    errors.push(
      `${sourceFile}: symbol \`${symbol}\` not found in \`${relPath}\` (from \`${rawRef}\`)`,
    );
  }
}

function headingSlugs(markdownText) {
  const counts = new Map();
  const slugs = new Set();
  let inCode = false;
  for (const line of markdownText.split('\n')) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const match = line.match(/^#{1,6}\s+(.+)$/);
    if (!match) continue;
    const raw = match[1]
      .trim()
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .toLowerCase()
      .replace(/[`*~]/g, '')
      .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
      .replace(/ /g, '-');
    const count = counts.get(raw) || 0;
    counts.set(raw, count + 1);
    slugs.add(count === 0 ? raw : `${raw}-${count}`);
  }
  return slugs;
}

function stripFencedCode(markdownText) {
  const out = [];
  let inCode = false;
  for (const line of markdownText.split('\n')) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      out.push('');
      continue;
    }
    out.push(inCode ? '' : line);
  }
  return out.join('\n');
}

function checkMarkdownFile(rootDir, filePath, errors, stats) {
  const relSource = path.relative(rootDir, filePath);
  const raw = fs.readFileSync(filePath, 'utf8');
  const prose = stripFencedCode(raw);

  // 1. Validate every backtick span containing `#`
  for (const match of prose.matchAll(/`([^`\n]*#[^`\n]*)`/g)) {
    validatePathSymbol(rootDir, relSource, match[1].trim(), errors, stats);
  }

  // 2. Validate relative markdown links and in-page anchors (skip CONTRIBUTING.md external-style checks if needed, still valid)
  const anchors = headingSlugs(raw);
  for (const match of prose.matchAll(
    /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
  )) {
    const href = match[1];
    if (
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('mailto:')
    ) {
      continue;
    }
    stats.linksChecked++;
    if (href.startsWith('#')) {
      const targetAnchor = decodeURIComponent(href.slice(1));
      if (!anchors.has(targetAnchor)) {
        errors.push(`${relSource}: broken in-page anchor \`${href}\``);
      }
      continue;
    }
    const [targetPath, targetAnchor] = href.split('#');
    const resolved = path.resolve(path.dirname(filePath), targetPath);
    if (!fs.existsSync(resolved)) {
      errors.push(`${relSource}: broken relative link \`${href}\``);
      continue;
    }
    if (targetAnchor && resolved.endsWith('.md')) {
      const targetSlugs = headingSlugs(fs.readFileSync(resolved, 'utf8'));
      if (!targetSlugs.has(decodeURIComponent(targetAnchor))) {
        errors.push(`${relSource}: broken link anchor \`${href}\``);
      }
    }
  }
}

function checkSvgFile(rootDir, filePath, errors, stats) {
  const relSource = path.relative(rootDir, filePath);
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const match of raw.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) {
    const text = match[1].replace(/<[^>]+>/g, '').trim();
    if (!text.includes('#')) continue;
    const isCodeRef = CODE_PATH_PREFIXES.some(prefix => text.includes(prefix));
    if (!isCodeRef) continue;
    for (const token of text.split(/[\s,、]+/)) {
      const cleaned = token.replace(/^[(`["']+|[)`\]"',.;:]+$/g, '');
      if (cleaned.includes('#')) {
        validatePathSymbol(rootDir, relSource, cleaned, errors, stats);
      }
    }
  }
}

export function checkDocsRefs(rootDir) {
  const { mdFiles, svgFiles } = collectFiles(rootDir);
  const errors = [];
  const stats = {
    mdFiles: mdFiles.length,
    svgFiles: svgFiles.length,
    refsChecked: 0,
    linksChecked: 0,
  };

  for (const file of mdFiles) {
    checkMarkdownFile(rootDir, file, errors, stats);
  }
  for (const file of svgFiles) {
    checkSvgFile(rootDir, file, errors, stats);
  }

  return { ok: errors.length === 0, errors, stats };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const rootDir = process.argv[2]
    ? path.resolve(process.argv[2])
    : process.cwd();
  const { ok, errors, stats } = checkDocsRefs(rootDir);
  if (!ok) {
    for (const error of errors) {
      console.error(`check-code-tour-refs: ${error}`);
    }
    process.exit(1);
  }
  console.log(
    `check-code-tour-refs: ${stats.mdFiles} markdown files, ${stats.svgFiles} SVGs, ${stats.refsChecked} path#symbol refs, ${stats.linksChecked} relative links: OK`,
  );
}
