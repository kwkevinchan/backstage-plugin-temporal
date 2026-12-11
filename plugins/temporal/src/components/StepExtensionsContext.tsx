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

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { WorkflowGraphNode } from '@kwkevinchan/backstage-plugin-temporal-common';
import type {
  TemporalStepContext,
  TemporalStepExtensionDef,
} from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import { statusLabel, statusTone, type Tone } from './status';

const EMPTY: TemporalStepExtensionDef[] = [];
const EMPTY_DATA: Record<string, unknown> = {};

interface StepExtensionsState {
  extensions: TemporalStepExtensionDef[];
  context?: TemporalStepContext;
  dataById: Record<string, unknown>;
}

const StepExtensionsContext = createContext<StepExtensionsState>({
  extensions: EMPTY,
  dataById: EMPTY_DATA,
});

function ExtensionDataBridge(props: {
  ext: TemporalStepExtensionDef;
  context: TemporalStepContext;
  onData: (id: string, data: unknown) => void;
}) {
  const { ext, context, onData } = props;
  const data = ext.useWorkflowData!(context);
  useEffect(() => {
    onData(ext.id, data);
  }, [ext.id, data, onData]);
  return null;
}

export function StepExtensionsProvider(props: {
  value: TemporalStepExtensionDef[];
  context?: TemporalStepContext;
  children: ReactNode;
}) {
  const { value, context, children } = props;
  const [dataById, setDataById] = useState<Record<string, unknown>>(EMPTY_DATA);

  const handleData = useCallback((id: string, data: unknown) => {
    setDataById(prev => (prev[id] === data ? prev : { ...prev, [id]: data }));
  }, []);

  const loaders = useMemo(
    () => (context ? value.filter(ext => Boolean(ext.useWorkflowData)) : EMPTY),
    [value, context],
  );

  const state = useMemo<StepExtensionsState>(
    () => ({ extensions: value, context, dataById }),
    [value, context, dataById],
  );

  return (
    <StepExtensionsContext.Provider value={state}>
      {context &&
        loaders.map(ext => (
          <ExtensionDataBridge
            key={ext.id}
            ext={ext}
            context={context}
            onData={handleData}
          />
        ))}
      {children}
    </StepExtensionsContext.Provider>
  );
}

export function useStepExtensions(
  override?: TemporalStepExtensionDef[],
): TemporalStepExtensionDef[] {
  const fromContext = useContext(StepExtensionsContext).extensions;
  return override ?? fromContext;
}

export interface ResolvedStepStatus {
  tone: Tone;
  label: string;
  toneOverride?: Tone;
  labelOverride?: string;
}

/**
 * Resolves a step's semantic tone and status label, letting the first matching
 * step extension override either or both while falling back to the default
 * `statusTone(step.status)` / `statusLabel(step.status)`.
 */
export function resolveStepStatus(
  step: WorkflowGraphNode,
  extensions: TemporalStepExtensionDef[],
  context?: TemporalStepContext,
  dataById: Record<string, unknown> = EMPTY_DATA,
): ResolvedStepStatus {
  let toneOverride: Tone | undefined;
  let labelOverride: string | undefined;

  for (const ext of extensions) {
    if (!ext.stepStatus || !ext.matches(step)) continue;
    const override = ext.stepStatus(step, {
      ...context,
      data: dataById[ext.id],
    });
    if (!override) continue;
    if (!toneOverride && override.tone) toneOverride = override.tone;
    if (!labelOverride && override.label) labelOverride = override.label;
    if (toneOverride && labelOverride) break;
  }

  return {
    tone: toneOverride ?? statusTone(step.status),
    label: labelOverride ?? statusLabel(step.status),
    toneOverride,
    labelOverride,
  };
}

export function useResolvedStepStatus(
  step: WorkflowGraphNode,
  override?: TemporalStepExtensionDef[],
): ResolvedStepStatus {
  const state = useContext(StepExtensionsContext);
  const extensions = override ?? state.extensions;
  return resolveStepStatus(step, extensions, state.context, state.dataById);
}
