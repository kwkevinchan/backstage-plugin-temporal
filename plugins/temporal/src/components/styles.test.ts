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

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classNamesOf, tp } from './styles';

/** The files under `dir` that `keep` accepts, in every folder. */
function files(dir: string, keep: (name: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path, keep);
    return keep(entry.name) ? [path] : [];
  });
}

const read = (path: string) => readFileSync(path, 'utf8');
const src = join(__dirname, '..');
const stylesheets = files(__dirname, name => name.endsWith('.module.css')).map(
  path => ({ path, css: read(path).replace(/\/\*[\s\S]*?\*\//g, '') }),
);
const sources = files(
  src,
  name => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name),
).map(read);

describe('plugin styles', () => {
  const defined = new Set(
    stylesheets.flatMap(({ css }) =>
      [...css.matchAll(/\.(tp-[a-z0-9-]+)/g)].map(match => match[1]),
    ),
  );

  it('have the classes that the components use', () => {
    const used = new Set<string>();
    const prefixes = new Set<string>();
    for (const source of sources) {
      for (const [, name] of source.matchAll(/['"`](tp-[a-z0-9-]+)['"`]/g)) {
        used.add(name);
      }
      // A name that is put together in a call, as in tp(`tp-tone-${tone}`).
      for (const [, name] of source.matchAll(
        /\btp\([^)]*`(tp-[a-z0-9-]+)\$\{/g,
      )) {
        prefixes.add(name);
      }
    }
    expect(prefixes.size).toBeGreaterThan(0);
    expect(used.size).toBeGreaterThan(100);
    expect([...used].filter(name => !defined.has(name))).toEqual([]);
    // `tp-tone-${tone}` and the like: at least one class with the prefix.
    expect(
      [...prefixes].filter(
        prefix => ![...defined].some(name => name.startsWith(prefix)),
      ),
    ).toEqual([]);
  });

  it('are all in the list that the class names are taken from', () => {
    // A stylesheet that is not in the list is not put on the page, and its
    // classes get no scoped name.
    const source = read(join(__dirname, 'styles.ts'));
    const imported = new Map(
      [
        ...source.matchAll(/^import (\w+) from '\.\/(.+\.module\.css)';$/gm),
      ].map(([, name, file]) => [join(__dirname, file), name]),
    );
    const listed = source
      .match(/const STYLESHEETS[^=]*= \[([^\]]*)\]/)![1]
      .split(',')
      .map(name => name.trim())
      .filter(Boolean);
    expect(stylesheets.length).toBeGreaterThan(0);
    expect(
      stylesheets
        .map(({ path }) => path)
        .filter(path => !listed.includes(imported.get(path) ?? '')),
    ).toEqual([]);
  });

  it('keep the keyframes of an animation in the stylesheet that uses it', () => {
    // Keyframe names are scoped to their stylesheet, like class names.
    const missing: string[] = [];
    let animations = 0;
    for (const { path, css } of stylesheets) {
      const keyframes = new Set(
        [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(match => match[1]),
      );
      for (const [, name] of css.matchAll(/animation:\s*([a-z][\w-]*)/g)) {
        if (name === 'none') continue;
        animations += 1;
        if (!keyframes.has(name)) missing.push(`${name} in ${path}`);
      }
    }
    expect(animations).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});

describe('focus and motion', () => {
  const cssOf = (file: string) =>
    stylesheets.find(sheet => sheet.path.endsWith(file))!.css;

  it('keeps the keyboard ring on a model or tool bar', () => {
    const css = cssOf('timeline.module.css');
    const accent = css.indexOf('.tp-tl-bar[data-llm]');
    const ring = css.indexOf('.tp-tl-bar[data-llm]:focus-visible');
    expect(accent).toBeGreaterThanOrEqual(0);
    expect(ring).toBeGreaterThan(accent);
    expect(css.slice(ring)).toMatch(
      /\.tp-tl-bar\[data-llm\]:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--bui-ring\)/,
    );
  });

  it('drops the active group pulse when motion is reduced', () => {
    const css = cssOf('eventGroups.module.css');
    const media = css.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(media).toBeGreaterThanOrEqual(0);
    expect(css.slice(media)).toMatch(
      /\.tp-group-frame\[data-active='true'\]\s*\{[^}]*animation:\s*none/,
    );
  });
});

describe('tp', () => {
  it('joins the names, and returns a name that is not a class of the styles as it is', () => {
    expect(tp('tp-node', 'tp-tone-danger')).toBe('tp-node tp-tone-danger');
    expect(tp('tp-node', 'some-other-class')).toBe('tp-node some-other-class');
    expect(tp()).toBe('');
  });
});

describe('classNamesOf', () => {
  // The tests get the class names as they are written, so `tp` shows only
  // one name for a class: these stylesheets have scoped names.
  const graph = { 'tp-node': 'graph_tp-node', 'tp-graph': 'graph_tp-graph' };
  const eventGroups = {
    'tp-node': 'eventGroups_tp-node',
    'tp-hue': 'eventGroups_tp-hue',
  };
  const stepKinds = { 'tp-node': 'stepKinds_tp-node' };

  it('returns the scoped name of every stylesheet that has rules for a class', () => {
    const names = classNamesOf([graph, {}, eventGroups, stepKinds]);
    expect(names('tp-node')).toBe(
      'graph_tp-node eventGroups_tp-node stepKinds_tp-node',
    );
    expect(names('tp-graph', 'tp-hue')).toBe(
      'graph_tp-graph eventGroups_tp-hue',
    );
    // The same answer the second time.
    expect(names('tp-node')).toBe(
      'graph_tp-node eventGroups_tp-node stepKinds_tp-node',
    );
  });

  it('returns one name when the stylesheets give a class the same name', () => {
    const names = classNamesOf([
      { 'tp-node': 'tp-node' },
      { 'tp-node': 'tp-node' },
    ]);
    expect(names('tp-node')).toBe('tp-node');
  });

  it('returns a name that no stylesheet has as it is', () => {
    const names = classNamesOf([graph, eventGroups]);
    expect(names('tp-node', 'tp-drawer', 'other')).toBe(
      'graph_tp-node eventGroups_tp-node tp-drawer other',
    );
  });
});
