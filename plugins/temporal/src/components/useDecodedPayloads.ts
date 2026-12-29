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

import { useEffect, useRef, useState } from 'react';
import { useApiHolder } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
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
import { temporalTranslationRef } from '../translation';

/**
 * Context for lazy browser-side payload decoding through a Temporal Codec
 * Server. Non-history payloads (query and update results) already carry inline
 * `raw` bytes and only need `namespace`; history step payloads also pass
 * `workflowRef` and `eventId` to fetch raw payloads on demand.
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

function isDecodedPayload(value: unknown): value is DecodedPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { encoding?: unknown }).encoding === 'string' &&
    ('value' in value || 'undecodable' in value || 'external' in value)
  );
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

function isDetailsMap(
  value: unknown,
): value is Record<string, DecodedPayload | DecodedPayload[] | null> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isDecodedPayload(value)
  );
}

interface UndecodableEntry {
  /** Present when the top-level payload is a marker details map (`{ [key]: ... }`). */
  mapKey?: string;
  /** Index within a top-level array or a map key's array (0 for a single payload). */
  index: number;
  /** True when the value stored under `mapKey` is an array of payloads. */
  isArrayItem?: boolean;
  item: Extract<DecodedPayload, { undecodable: true }>;
}

function collectUndecodableEntries(
  payload: JsonValue | StepPayload | undefined,
): UndecodableEntry[] {
  if (payload === undefined || payload === null) return [];
  if (Array.isArray(payload)) {
    const out: UndecodableEntry[] = [];
    for (let i = 0; i < payload.length; i += 1) {
      const item = payload[i];
      if (isUndecodable(item)) {
        out.push({ index: i, item });
      }
    }
    return out;
  }
  if (isUndecodable(payload)) {
    return [{ index: 0, item: payload }];
  }
  if (isDetailsMap(payload)) {
    const out: UndecodableEntry[] = [];
    for (const [k, v] of Object.entries(payload)) {
      if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i += 1) {
          const item = v[i];
          if (isUndecodable(item)) {
            out.push({ mapKey: k, index: i, isArrayItem: true, item });
          }
        }
      } else if (isUndecodable(v)) {
        out.push({ mapKey: k, index: 0, isArrayItem: false, item: v });
      }
    }
    return out;
  }
  return [];
}

function selectEventPayloads(
  byField: Record<string, RawTemporalPayload[]>,
  preferred?: 'input' | 'result',
): RawTemporalPayload[] {
  if (preferred === 'input') {
    const direct = byField.input;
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
  const { t } = useTranslationRef(temporalTranslationRef);
  const apiHolder = useApiHolder();
  const codecApi = apiHolder.get(temporalCodecApiRef);
  const temporalApi = apiHolder.get(temporalApiRef);

  const [decodedState, setDecodedState] = useState<
    { key: string; value: JsonValue | StepPayload } | undefined
  >(undefined);
  const [decoding, setDecoding] = useState(false);
  const [errorState, setErrorState] = useState<
    { key: string; failed: 'fetch' | 'decode'; message: string } | undefined
  >(undefined);

  const undecodables = collectUndecodableEntries(payload);
  const namespace = context?.namespace;
  const runId = context?.workflowRef?.runId;
  const workflowId = context?.workflowRef?.workflowId;
  const entityRef = context?.entityRef;
  const eventId = context?.eventId;
  const field = context?.field;

  const needsDecode = Boolean(
    codecApi?.enabled && namespace && undecodables.length > 0,
  );
  const hasInlineRaw =
    undecodables.length > 0 && undecodables.every(u => Boolean(u.item.raw));
  const canFetchEvent = Boolean(
    !hasInlineRaw &&
      workflowId &&
      runId &&
      eventId &&
      temporalApi?.getEventPayloads,
  );

  // Build a stable key so periodic polling of running workflows does not reset
  // already-decoded payloads or re-fetch identical event/inline data.
  let decodeKey: string | undefined;
  if (needsDecode && namespace) {
    if (hasInlineRaw) {
      const inlineSig = JSON.stringify(
        undecodables.map(u => [u.mapKey ?? '', u.index, u.item.raw]),
      );
      decodeKey = `inline:${namespace}:${inlineSig}`;
    } else if (canFetchEvent) {
      const idxSig = undecodables
        .map(u =>
          u.mapKey !== undefined ? `${u.mapKey}[${u.index}]` : String(u.index),
        )
        .join(',');
      decodeKey = `event:${namespace}:${workflowId}:${runId}:${eventId}:${
        field ?? ''
      }:${idxSig}`;
    }
  }

  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const undecodablesRef = useRef(undecodables);
  undecodablesRef.current = undecodables;
  const decodedKeyRef = useRef<string | undefined>(undefined);
  decodedKeyRef.current = decodedState?.key;

  useEffect(() => {
    if (!decodeKey || !codecApi || !namespace) {
      setDecoding(false);
      return undefined;
    }
    if (decodedKeyRef.current === decodeKey) {
      setDecoding(false);
      return undefined;
    }

    let cancelled = false;
    setDecoding(true);

    const run = async () => {
      const currentPayload = payloadRef.current;
      const currentUndecodables = undecodablesRef.current;
      let entriesToDecode: UndecodableEntry[] = currentUndecodables;
      let rawToDecode: RawTemporalPayload[];

      if (hasInlineRaw) {
        rawToDecode = currentUndecodables.map(u => u.item.raw!);
      } else {
        let fetchedByField: Record<string, RawTemporalPayload[]>;
        try {
          const response = await temporalApi!.getEventPayloads!(
            {
              namespace,
              workflowId: workflowId!,
              runId: runId!,
            },
            eventId!,
            { entityRef },
          );
          fetchedByField = response.payloads;
        } catch (e) {
          if (!cancelled) {
            const msg = e instanceof Error ? e.message : String(e);
            setErrorState({
              key: decodeKey,
              failed: 'fetch',
              message: msg,
            });
            setDecoding(false);
          }
          return;
        }
        if (cancelled) return;

        if (isDetailsMap(currentPayload)) {
          entriesToDecode = [];
          rawToDecode = [];
          for (const entry of currentUndecodables) {
            const key = entry.mapKey;
            if (!key) continue;
            const list =
              fetchedByField[`details.${key}`] ?? fetchedByField[key];
            if (!list || list.length === 0) continue;
            const raw = entry.isArrayItem ? list[entry.index] : list[0];
            if (!raw) continue;
            entriesToDecode.push(entry);
            rawToDecode.push(raw);
          }
        } else {
          const fetchedList = selectEventPayloads(fetchedByField, field);
          if (fetchedList.length === 0) {
            setDecoding(false);
            return;
          }
          // Only send the raw entries at undecodable indices so mixed plain +
          // encrypted argument lists preserve their original positions.
          if (Array.isArray(currentPayload)) {
            if (fetchedList.length === currentPayload.length) {
              rawToDecode = currentUndecodables.map(u => fetchedList[u.index]);
            } else {
              rawToDecode = fetchedList.slice(0, currentUndecodables.length);
            }
          } else {
            rawToDecode = fetchedList;
          }
        }
      }

      if (rawToDecode.length === 0) {
        if (!cancelled) setDecoding(false);
        return;
      }

      let results: DecodedPayload[];
      try {
        results = await codecApi.decode(namespace, rawToDecode);
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : String(e);
          setErrorState({
            key: decodeKey,
            failed: 'decode',
            message: msg,
          });
          setDecoding(false);
        }
        return;
      }
      if (cancelled) return;

      if (Array.isArray(currentPayload)) {
        const merged = [...currentPayload];
        for (
          let k = 0;
          k < entriesToDecode.length && k < results.length;
          k += 1
        ) {
          merged[entriesToDecode[k].index] = results[k];
        }
        setDecodedState({ key: decodeKey, value: merged as StepPayload });
      } else if (isDetailsMap(currentPayload)) {
        const merged: Record<string, DecodedPayload | DecodedPayload[] | null> =
          { ...currentPayload };
        const clonedArrays = new Set<string>();
        for (
          let k = 0;
          k < entriesToDecode.length && k < results.length;
          k += 1
        ) {
          const entry = entriesToDecode[k];
          const key = entry.mapKey;
          if (!key) continue;
          if (entry.isArrayItem) {
            if (!clonedArrays.has(key)) {
              const existing = merged[key];
              merged[key] = Array.isArray(existing) ? [...existing] : [];
              clonedArrays.add(key);
            }
            (merged[key] as DecodedPayload[])[entry.index] = results[k];
          } else {
            merged[key] = results[k];
          }
        }
        setDecodedState({ key: decodeKey, value: merged as StepPayload });
      } else {
        setDecodedState({
          key: decodeKey,
          value: results.length === 1 ? results[0] : results,
        });
      }
      setErrorState(undefined);
      setDecoding(false);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    decodeKey,
    codecApi,
    temporalApi,
    hasInlineRaw,
    namespace,
    workflowId,
    runId,
    entityRef,
    eventId,
    field,
  ]);

  const activeDecoded =
    decodeKey && decodedState?.key === decodeKey
      ? decodedState.value
      : undefined;
  let activeError: string | undefined;
  if (decodeKey && errorState?.key === decodeKey) {
    const { failed, message } = errorState;
    activeError =
      failed === 'fetch'
        ? t('payloadView.fetchError', { message })
        : t('payloadView.decodeError', { message });
  }

  return {
    payload: activeDecoded ?? payload,
    decoding,
    error: activeError,
  };
}
