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

const withoutTrailingSlashes = (path: string) => path.replace(/\/+$/, '');

/**
 * The router path of a link to the Temporal page, for links that come from
 * outside the plugin, such as the output of a Scaffolder task. Undefined for
 * anything else: a protocol-relative or backslash link, another origin, or a
 * path outside the Temporal page.
 *
 * `basename` is the path the app is served under; it is left out of the
 * result, as the router adds it. `pagePath` is the path of the Temporal page
 * in the app.
 *
 * @alpha
 */
export function toTemporalPagePath(
  url: string,
  options: { origin: string; basename?: string; pagePath?: string },
): string | undefined {
  const trimmed = url.trim();
  if (!trimmed || !options.origin || /^(\/\/|\/\\|\\)/.test(trimmed)) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed, options.origin);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return undefined;
  }
  if (parsed.origin !== options.origin) return undefined;

  let pathname = parsed.pathname;
  const base = withoutTrailingSlashes(options.basename?.trim() ?? '');
  if (base && pathname.startsWith(`${base}/`)) {
    pathname = pathname.slice(base.length);
  }
  // Empty for a page at the root of the app.
  const page = withoutTrailingSlashes(options.pagePath ?? '/temporal');
  if (pathname.startsWith('//')) return undefined;
  if (pathname !== page && !pathname.startsWith(`${page}/`)) return undefined;
  return `${pathname}${parsed.search}${parsed.hash}`;
}
