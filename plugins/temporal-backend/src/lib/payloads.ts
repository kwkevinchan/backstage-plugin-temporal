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

import type { JsonObject, JsonValue } from '@backstage/types';
import type { RawTemporalPayload } from '@kwkevinchan/backstage-plugin-temporal-common';

/**
 * A Temporal payload, as the client sends it: metadata and data as bytes.
 */
export interface TemporalJsonPayload {
  metadata: Record<string, Uint8Array>;
  data: Uint8Array;
}

const JSON_ENCODING = Buffer.from('json/plain');

/**
 * Encodes JSON values as `json/plain` payloads, like the default data
 * converter of the Temporal SDKs: the arguments of the signals, updates,
 * queries and starts the plugin and its modules send.
 */
export function encodeJsonPayloads(args: JsonValue[] | undefined): {
  payloads: TemporalJsonPayload[];
} {
  return {
    payloads: (args ?? []).map(value => ({
      metadata: { encoding: JSON_ENCODING },
      data: Buffer.from(JSON.stringify(value)),
    })),
  };
}

/** Bytes as the client gives them, or base64 text (protobuf JSON). */
function bytesOf(value: unknown): Buffer {
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (typeof value === 'string') return Buffer.from(value, 'base64');
  return Buffer.alloc(0);
}

/** Converts a Temporal payload (bytes or protobuf JSON) to base64 form. */
export function rawPayloadOf(payload: any): RawTemporalPayload {
  const metadata: Record<string, string> = {};
  for (const [key, raw] of Object.entries(payload?.metadata ?? {})) {
    metadata[key] = bytesOf(raw).toString('base64');
  }
  const data = bytesOf(payload?.data);
  return data.length > 0
    ? { metadata, data: data.toString('base64') }
    : { metadata };
}

/**
 * The description of a payload that cannot be decoded: its encoding and
 * size, its other metadata (as text) when it has any, and optionally its
 * raw base64 payload for browser-side decoding with a Codec Server.
 */
export function describeUndecodable(
  encoding: string,
  size: number,
  metadata: Record<string, string>,
  raw?: RawTemporalPayload,
): JsonObject {
  const described: JsonObject = { encoding, size, undecodable: true };
  const extra = Object.fromEntries(
    Object.entries(metadata).filter(([key]) => key !== 'encoding'),
  );
  if (Object.keys(extra).length > 0) described.metadata = extra;
  if (raw) described.raw = raw as unknown as JsonObject;
  return described;
}

/** The value of one payload, like the default data converter. */
function decodeJsonPayload(payload: any): JsonValue {
  const encoding = bytesOf(payload?.metadata?.encoding).toString('utf8');
  const data = bytesOf(payload?.data);
  if (encoding === 'binary/null') return null;
  if (encoding === 'json/plain' || encoding === 'json/protobuf') {
    try {
      return JSON.parse(data.toString('utf8')) as JsonValue;
    } catch {
      // described below
    }
  }
  // Binary data or a payload codec (for example encryption): describe it and
  // include the raw base64 payload so the browser can decode it with a codec.
  const metadata: Record<string, string> = {};
  for (const [key, raw] of Object.entries(payload?.metadata ?? {})) {
    metadata[key] = bytesOf(raw).toString('utf8');
  }
  return describeUndecodable(
    encoding,
    data.length,
    metadata,
    rawPayloadOf(payload),
  );
}

/**
 * Decodes the payloads of a result (an update, a query) like the default
 * data converter: one payload becomes its value, several an array, none
 * undefined. A payload that is not JSON (binary data, or encoded by a
 * payload codec) is described by its encoding, size and metadata with
 * `undecodable: true`. Takes the payloads as the client gives them (bytes)
 * or in their protobuf JSON form (base64 text).
 */
export function decodeJsonPayloads(payloads: unknown): JsonValue | undefined {
  const list: unknown[] = (payloads as any)?.payloads ?? [];
  if (list.length === 0) return undefined;
  const values = list.map(decodeJsonPayload);
  return values.length === 1 ? values[0] : values;
}
