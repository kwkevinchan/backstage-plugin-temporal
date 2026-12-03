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

import { useEffect, useState } from 'react';
import { useApiHolder } from '@backstage/core-plugin-api';
import type { JsonValue } from '@backstage/types';
import type {
  DecodedPayload,
  RawTemporalPayload,
  WorkflowRunRef,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  temporalApiRef,
  temporalCodecApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import type { StepPayload } from './PayloadView';

/**
 * Context for lazy browser-side payload decoding through a Temporal Codec
 * Server. Non-history payloads (query results, schedule arguments) already
 * carry inline `raw` bytes and only need `namespace`; history step payloads
 * also pass `workflowRef` and `eventId` to fetch raw payloads on demand.
 *
 * @alpha
 */
export interface CodecDecodeContext {
  namespace: string;
  workflowRef?: WorkflowRunRef;
  entityRef?: string;
  eventId?: string;
  /** Preferred payload field on the event (for example `input` or `result`). */
  field?: 'input' | 'result';
}

function isUndecodable(
  value: unknown,
): value is Extract<DecodedPayload, { undecodable: true }> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (value as { undecodable?: unknown }).undecodable === true
  );
}

function collectUndecodable(
  payload: JsonValue | StepPayload | undefined,
): Extract<DecodedPayload, { undecodable: true }>[] {
  if (payload === undefined || payload === null) return [];
  if (Array.isArray(payload)) {
    return payload.filter(isUndecodable);
  }
  return isUndecodable(payload) ? [payload] : [];
}

function selectEventPayloads(
  byField: Record<string, RawTemporalPayload[]>,
  preferred?: 'input' | 'result',
): RawTemporalPayload[] {
  if (preferred === 'input') {
    const direct = byField.input ?? byField['request.input'];
    if (direct && direct.length > 0) return direct;
  }
  if (preferred === 'result') {
    const direct = byField.result ?? byField['outcome.success'];
    if (direct && direct.length > 0) return direct;
  }
  for (const list of Object.values(byField)) {
    if (list.length > 0) return list;
  }
  return [];
}

/**
 * Lazily decodes undecodable payloads in the browser via
 * {@link @kwkevinchan/backstage-plugin-temporal-react#temporalCodecApiRef}.
 * Decoded values stay in component memory and are never sent back to the
 * backend. Exported via `@kwkevinchan/backstage-plugin-temporal/ui` for
 * companion modules.
 *
 * @alpha
 */
export function useDecodedPayload(
  payload: JsonValue | StepPayload | undefined,
  context?: CodecDecodeContext,
): {
  payload: JsonValue | StepPayload | undefined;
  decoding: boolean;
  error?: string;
} {
  const apiHolder = useApiHolder();
  const codecApi = apiHolder.get(temporalCodecApiRef);
  const temporalApi = apiHolder.get(temporalApiRef);

  const [decoded, setDecoded] = useState<JsonValue | StepPayload | undefined>(
    undefined,
  );
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const undecodables = collectUndecodable(payload);
  const needsDecode = Boolean(
    codecApi?.enabled && context?.namespace && undecodables.length > 0,
  );
  const hasInlineRaw =
    undecodables.length > 0 && undecodables.every(u => Boolean(u.raw));
  const canFetchEvent = Boolean(
    !hasInlineRaw &&
      context?.workflowRef &&
      context?.eventId &&
      temporalApi?.getEventPayloads,
  );

  const namespace = context?.namespace;
  const runId = context?.workflowRef?.runId;
  const workflowId = context?.workflowRef?.workflowId;
  const entityRef = context?.entityRef;
  const eventId = context?.eventId;
  const field = context?.field;

  useEffect(() => {
    setDecoded(undefined);
    setError(undefined);
    if (!needsDecode || !codecApi || !namespace) {
      setDecoding(false);
      return undefined;
    }
    if (!hasInlineRaw && !canFetchEvent) {
      setDecoding(false);
      return undefined;
    }

    let cancelled = false;
    setDecoding(true);

    const run = async () => {
      try {
        let rawList: RawTemporalPayload[];
        if (hasInlineRaw) {
          rawList = undecodables.map(u => u.raw!);
        } else {
          const response = await temporalApi!.getEventPayloads!(
            {
              namespace,
              workflowId: workflowId!,
              runId: runId!,
            },
            eventId!,
            { entityRef },
          );
          rawList = selectEventPayloads(response.payloads, field);
        }
        if (cancelled) return;
        if (rawList.length === 0) {
          setDecoding(false);
          return;
        }
        const results = await codecApi.decode(namespace, rawList);
        if (cancelled) return;
        if (Array.isArray(payload)) {
          let idx = 0;
          const merged = payload.map(item => {
            if (isUndecodable(item) && idx < results.length) {
              const next = results[idx];
              idx += 1;
              return next;
            }
            return item;
          });
          setDecoded(merged as StepPayload);
        } else {
          setDecoded(results.length === 1 ? results[0] : results);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled) setDecoding(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    needsDecode,
    hasInlineRaw,
    canFetchEvent,
    namespace,
    workflowId,
    runId,
    entityRef,
    eventId,
    field,
    payload,
  ]);

  return {
    payload: decoded ?? payload,
    decoding,
    error,
  };
}
