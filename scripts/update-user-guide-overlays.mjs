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

/**
 * After recapturing `docs/images/user-guide/<id>.jpg`, replace the screenshot
 * inside each matching `<id>.excalidraw.svg`. Callout positions stay as they
 * are. Updates both the embedded Excalidraw scene `files` dataURL and the
 * `data:image/...;base64,...` href in the SVG markup. The JPEG files are
 * only the capture output (they are not committed); the overlays carry them.
 *
 * An overlay without a recaptured JPEG keeps its old screenshot. The script
 * lists those overlays and exits with code 1 so that old and new screenshots
 * are never mixed unnoticed. Pass `--allow-missing` to accept that (for the
 * overlays whose data the example environment does not produce; see
 * CONTRIBUTING.md).
 *
 *   node scripts/update-user-guide-overlays.mjs [--allow-missing]
 */

import { inflateSync, deflateSync } from 'node:zlib';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'docs', 'images', 'user-guide');
const allowMissing = process.argv.includes('--allow-missing');

const PAYLOAD_RE = /<!-- payload-start -->\s*([\s\S]*?)\s*<!-- payload-end -->/;
const IMAGE_HREF_RE = /data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=\s]+/g;

function decodeScene(svg) {
  const match = svg.match(PAYLOAD_RE);
  if (!match) throw new Error('no payload');
  const raw = Buffer.from(match[1].replace(/\s+/g, ''), 'base64').toString(
    'latin1',
  );
  const env = JSON.parse(raw);
  const bytes = Buffer.from(env.encoded, 'latin1');
  const json = env.compressed
    ? inflateSync(bytes).toString('utf8')
    : bytes.toString('utf8');
  return { env, scene: JSON.parse(json), match };
}

function encodeScene(env, scene) {
  const json = JSON.stringify(scene);
  const encoded = env.compressed
    ? deflateSync(Buffer.from(json, 'utf8')).toString('latin1')
    : Buffer.from(json, 'utf8').toString('latin1');
  const next = { ...env, encoded };
  return Buffer.from(JSON.stringify(next), 'latin1').toString('base64');
}

function jpegDataURL(jpgPath) {
  return `data:image/jpeg;base64,${readFileSync(jpgPath).toString('base64')}`;
}

function updateFile(svgPath) {
  const id = svgPath.replace(/\.excalidraw\.svg$/, '');
  const jpgPath = join(dir, `${id}.jpg`);
  const fullSvg = join(dir, svgPath);
  if (!existsSync(jpgPath)) {
    return false;
  }
  const svg = readFileSync(fullSvg, 'utf8');
  const { env, scene, match } = decodeScene(svg);
  const dataURL = jpegDataURL(jpgPath);
  const files = scene.files || {};
  const ids = Object.keys(files);
  if (ids.length === 0) {
    throw new Error(`${svgPath}: embedded scene has no files`);
  }
  for (const fileId of ids) {
    const file = files[fileId];
    if (file && /^image\/(png|jpeg)$/.test(file.mimeType)) {
      file.mimeType = 'image/jpeg';
      file.dataURL = dataURL;
    }
  }
  const payload = encodeScene(env, scene);
  let next = svg.replace(
    match[0],
    `<!-- payload-start -->${payload}<!-- payload-end -->`,
  );
  const hrefs = next.match(IMAGE_HREF_RE) || [];
  if (hrefs.length === 0) {
    throw new Error(`${svgPath}: no image data URL in markup`);
  }
  next = next.replace(IMAGE_HREF_RE, dataURL);
  writeFileSync(fullSvg, next);
  return true;
}

const svgs = readdirSync(dir).filter(n => n.endsWith('.excalidraw.svg'));
let n = 0;
const missing = [];
for (const name of svgs) {
  if (updateFile(name)) n += 1;
  else missing.push(name.replace(/\.excalidraw\.svg$/, ''));
}
console.log(`updated ${n} overlay(s)`);
if (missing.length > 0) {
  console.warn(
    `${missing.length} overlay(s) kept their old screenshot because no new JPEG exists:\n` +
      missing.map(id => `  ${id}`).join('\n'),
  );
  if (!allowMissing) {
    console.error('Recapture the missing screenshots or pass --allow-missing.');
    process.exitCode = 1;
  }
}
