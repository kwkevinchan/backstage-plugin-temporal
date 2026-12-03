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

import { type ReactNode, useEffect, useRef } from 'react';
import {
  Route,
  Routes,
  useHref,
  useNavigate,
  useParams,
} from 'react-router-dom';
import type { ScaffolderTaskOutput } from '@backstage/plugin-scaffolder-common';
import { useTaskEventStream } from '@backstage/plugin-scaffolder-react';
import { DefaultTemplateOutputs } from '@backstage/plugin-scaffolder-react/alpha';

function normalizeBasename(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed === '' || trimmed === '/' ? '' : trimmed;
}

/**
 * Extracts a safe, same-origin internal router path from a Scaffolder task's
 * `temporalWorkflowUrl` output. Resolves via `new URL(trimmed, currentOrigin)`
 * so protocol-relative (`//...`), backslash (`/\...`), control-character,
 * cross-origin, and non-`http(s)` URLs are all rejected. Strips `basename`
 * when present so `react-router-dom` `navigate()` does not double-prefix
 * sub-path deployments (for example `app.baseUrl: https://host/backstage`).
 */
export function extractSafeTemporalRedirectTarget(
  output: ScaffolderTaskOutput | undefined,
  currentOrigin: string = typeof window !== 'undefined'
    ? window.location.origin
    : '',
  basename: string = '',
): string | undefined {
  if (!output || typeof output !== 'object') return undefined;
  const raw = (output as Record<string, unknown>).temporalWorkflowUrl;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !currentOrigin) return undefined;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, currentOrigin);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return undefined;
  }
  if (parsed.origin !== currentOrigin) {
    return undefined;
  }

  let pathname = parsed.pathname;
  const base = normalizeBasename(basename);
  if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
    pathname = pathname.slice(base.length) || '/';
  }

  return `${pathname}${parsed.search}${parsed.hash}`;
}

function TemporalTaskRedirectWatcher() {
  const { taskId } = useParams();
  const taskStream = useTaskEventStream(taskId ?? '');
  const navigate = useNavigate();
  const rootHref = useHref('/');
  const redirectedTaskRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    // Only redirect tasks that complete while the page is open. Re-opening an
    // already-completed task (for example from /create/tasks or a shared link)
    // has initial snapshot `task.status === 'completed'` and stays on the task
    // page so step logs and Start Over remain accessible.
    if (
      !taskId ||
      !taskStream.task ||
      taskStream.task.status === 'completed' ||
      !taskStream.completed ||
      taskStream.error
    ) {
      return;
    }
    if (redirectedTaskRef.current === taskId) return;
    const target = extractSafeTemporalRedirectTarget(
      taskStream.output,
      typeof window !== 'undefined' ? window.location.origin : '',
      rootHref,
    );
    if (!target) return;
    redirectedTaskRef.current = taskId;
    navigate(target, { replace: true });
  }, [
    taskId,
    taskStream.task,
    taskStream.completed,
    taskStream.error,
    taskStream.output,
    rootHref,
    navigate,
  ]);

  return null;
}

/**
 * Transparent wrapper around the Scaffolder `tasks` sub-page for the New
 * Frontend System. Preserves the original sub-page and all other plugins'
 * template output extensions, while redirecting with `replace: true` once a
 * running task finishes with a same-origin `temporalWorkflowUrl` output.
 */
export function TemporalTasksSubPageWrapper(props: { children: ReactNode }) {
  return (
    <>
      {props.children}
      <Routes>
        <Route path=":taskId" element={<TemporalTaskRedirectWatcher />} />
        <Route path="*" element={null} />
      </Routes>
    </>
  );
}

/**
 * Legacy Scaffolder `EXPERIMENTAL_TemplateOutputsComponent` that seamlessly
 * redirects with `replace: true` when a live task completes with a same-origin
 * `temporalWorkflowUrl`, and falls back to `DefaultTemplateOutputs` for all
 * other tasks (including already-completed tasks opened later).
 *
 * @public
 */
export function TemporalTemplateOutputs(props: {
  output?: ScaffolderTaskOutput;
}) {
  return (
    <>
      <TemporalTaskRedirectWatcher />
      <DefaultTemplateOutputs output={props.output} />
    </>
  );
}
