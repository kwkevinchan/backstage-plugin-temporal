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
import { configApiRef, useApi } from '@backstage/core-plugin-api';
import { useTaskEventStream } from '@backstage/plugin-scaffolder-react';
import { DefaultTemplateOutputs } from '@backstage/plugin-scaffolder-react/alpha';
import { toTemporalPagePath } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/**
 * The router path of a Scaffolder task's `temporalWorkflowUrl` output, when it
 * is a same-origin link to the Temporal page (see `toTemporalPagePath`).
 * `basename` is left out so `react-router-dom` `navigate()` does not
 * double-prefix sub-path deployments (for example
 * `app.baseUrl: https://host/backstage`).
 */
export function extractSafeTemporalRedirectTarget(
  output: ScaffolderTaskOutput | undefined,
  currentOrigin: string = typeof window !== 'undefined'
    ? window.location.origin
    : '',
  basename: string = '',
  pagePath: string = '/temporal',
): string | undefined {
  if (!output || typeof output !== 'object') return undefined;
  const raw = (output as Record<string, unknown>).temporalWorkflowUrl;
  if (typeof raw !== 'string') return undefined;
  return toTemporalPagePath(raw, {
    origin: currentOrigin,
    basename,
    pagePath,
  });
}

/** The path of the Temporal page in the app, `temporal.pagePath`. */
function useTemporalPagePath(): string {
  try {
    const configured =
      useApi(configApiRef).getOptionalString('temporal.pagePath');
    if (configured !== undefined) {
      const path = configured.replace(/^\/+|\/+$/g, '');
      return path ? `/${path}` : '/';
    }
  } catch {
    // Without a config API, the default path.
  }
  return '/temporal';
}

function TemporalTaskRedirectWatcher() {
  const { taskId } = useParams();
  const taskStream = useTaskEventStream(taskId ?? '');
  const navigate = useNavigate();
  const rootHref = useHref('/');
  const pagePath = useTemporalPagePath();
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
      pagePath,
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
    pagePath,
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
