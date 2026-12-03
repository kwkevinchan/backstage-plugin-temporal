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
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  type ScaffolderTaskOutput,
  useTaskEventStream,
} from '@backstage/plugin-scaffolder-react';
import { DefaultTemplateOutputs } from '@backstage/plugin-scaffolder-react/alpha';

/**
 * Extracts a safe, same-origin internal router path from a Scaffolder task's
 * `temporalWorkflowUrl` output. Rejects cross-origin URLs, protocol-relative
 * URLs (`//...`), and non-`http(s)` schemes.
 */
export function extractSafeTemporalRedirectTarget(
  output: ScaffolderTaskOutput | undefined,
  currentOrigin: string = typeof window !== 'undefined'
    ? window.location.origin
    : '',
): string | undefined {
  if (!output || typeof output !== 'object') return undefined;
  const raw = (output as Record<string, unknown>).temporalWorkflowUrl;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return undefined;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!currentOrigin || parsed.origin !== currentOrigin) {
      return undefined;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return undefined;
  }
}

function TemporalTaskRedirectWatcher() {
  const { taskId } = useParams();
  const taskStream = useTaskEventStream(taskId ?? '');
  const navigate = useNavigate();
  const redirectedTaskRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!taskId || !taskStream.completed || taskStream.error) return;
    if (redirectedTaskRef.current === taskId) return;
    const target = extractSafeTemporalRedirectTarget(taskStream.output);
    if (!target) return;
    redirectedTaskRef.current = taskId;
    navigate(target, { replace: true });
  }, [
    taskId,
    taskStream.completed,
    taskStream.error,
    taskStream.output,
    navigate,
  ]);

  return null;
}

/**
 * Transparent wrapper around the Scaffolder `tasks` sub-page for the New
 * Frontend System. Preserves the original sub-page and all other plugins'
 * template output extensions, while redirecting with `replace: true` once a
 * task finishes with a same-origin `temporalWorkflowUrl` output.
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
 * redirects with `replace: true` when a completed task outputs a same-origin
 * `temporalWorkflowUrl`, and falls back to `DefaultTemplateOutputs` for all
 * other tasks.
 *
 * @public
 */
export function TemporalTemplateOutputs(props: {
  output?: ScaffolderTaskOutput;
}) {
  const navigate = useNavigate();
  const redirectedTargetRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const target = extractSafeTemporalRedirectTarget(props.output);
    if (!target || redirectedTargetRef.current === target) return;
    redirectedTargetRef.current = target;
    navigate(target, { replace: true });
  }, [props.output, navigate]);

  return <DefaultTemplateOutputs output={props.output} />;
}
