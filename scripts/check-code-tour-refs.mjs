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
    'CONTRIBUTING.md',
    'docs/glossary.md',
    'docs/zh-TW/glossary.md',
  ];
  for (const rel of fixedMd) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full)) mdFiles.push(full);
  }
  mdFiles.push(
    ...listIfExists(path.join(rootDir, 'docs/code-tour'), n =>
      n.endsWith('.md'),
    ),
    ...listIfExists(path.join(rootDir, 'docs/zh-TW/code-tour'), n =>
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

function symbolExistsInSource(source, filePath, symbol) {
  const escaped = escapeRegex(symbol);
  if (filePath.endsWith('.css')) {
    return new RegExp(`(?:\\.|--)${escaped}(?![A-Za-z0-9_-])`).test(source);
  }
  if (filePath.endsWith('.yaml') || filePath.endsWith('.yml')) {
    return new RegExp(
      `(?:^|\\s)${escaped}\\s*:|operationId:\\s*${escaped}\\b`,
      'm',
    ).test(source);
  }
  if (filePath.endsWith('.json')) {
    return new RegExp(`"${escaped}"\\s*:`).test(source);
  }
  if (symbol === 'default') {
    return /\bexport\s+default\b/.test(source);
  }
  // TypeScript / JavaScript / CommonJS / ESM declarations, exports, methods, properties
  const declPatterns = [
    new RegExp(
      `\\b(?:export\\s+(?:default\\s+)?(?:declare\\s+)?(?:async\\s+)?)?(?:function|class|interface|type|enum|const|let|var)\\s+${escaped}\\b`,
    ),
    new RegExp(`(?:^|[\\s{,])(?:async\\s+)?${escaped}\\s*\\(`, 'm'),
    new RegExp(`(?:^|[\\s{,])(?:readonly\\s+)?${escaped}\\s*[?:=]`, 'm'),
    new RegExp(`\\bexport\\s*\\{[^}]*\\b${escaped}\\b[^}]*\\}`),
    new RegExp(`\\bmodule\\.exports\\b[\\s\\S]*\\b${escaped}\\b`),
  ];
  return declPatterns.some(re => re.test(source));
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
      .toLowerCase()
      .replace(/[`*_~]/g, '')
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-');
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
