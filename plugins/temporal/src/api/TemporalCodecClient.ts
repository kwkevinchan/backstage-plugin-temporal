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

import type { ConfigApi } from '@backstage/core-plugin-api';
import type { JsonObject, JsonValue } from '@backstage/types';
import type {
  DecodedPayload,
  RawTemporalPayload,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type { TemporalCodecApi } from '@kwkevinchan/backstage-plugin-temporal-react';

function parseEndpoint(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return trimmed.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

function decodeBase64ToBytes(base64: string | undefined): Uint8Array {
  if (!base64) return new Uint8Array(0);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64ToText(base64: string | undefined): string {
  return new TextDecoder().decode(decodeBase64ToBytes(base64));
}

/** Converts a raw base64 Temporal payload using default data converter rules. */
export function convertRawPayload(raw: RawTemporalPayload): DecodedPayload {
  const metadata: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.metadata ?? {})) {
    try {
      metadata[k] = decodeBase64ToText(v);
    } catch {
      metadata[k] = String(v);
    }
  }
  const encoding = metadata.encoding ?? '';
  if (encoding === 'binary/null') {
    return { encoding, value: null };
  }
  if (encoding === 'json/plain' || encoding === 'json/protobuf') {
    try {
      const value = JSON.parse(decodeBase64ToText(raw.data)) as JsonValue;
      return { encoding, value };
    } catch {
      // fall through to undecodable
    }
  }
  let size = 0;
  try {
    size = decodeBase64ToBytes(raw.data).byteLength;
  } catch {
    size = 0;
  }
  const extra = Object.fromEntries(
    Object.entries(metadata).filter(([k]) => k !== 'encoding'),
  );
  return Object.keys(extra).length > 0
    ? { encoding, size, undecodable: true, metadata: extra as JsonObject }
    : { encoding, size, undecodable: true };
}

/**
 * Default `TemporalCodecApi` implementation. Reads
 * `temporal.codec.endpoint` and `temporal.codec.includeCredentials` from
 * app-config and posts `{ payloads }` to `<endpoint>/decode` with
 * `X-Namespace`, without sending Backstage tokens.
 *
 * @public
 */
export class TemporalCodecClient implements TemporalCodecApi {
  private readonly endpoint?: string;
  private readonly includeCredentials: boolean;
  private readonly fetchImpl: typeof fetch;

  constructor(options: { configApi: ConfigApi; fetch?: typeof fetch }) {
    this.endpoint = parseEndpoint(
      options.configApi.getOptionalString('temporal.codec.endpoint'),
    );
    this.includeCredentials =
      options.configApi.getOptionalBoolean(
        'temporal.codec.includeCredentials',
      ) ?? true;
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  get enabled(): boolean {
    return Boolean(this.endpoint);
  }

  async decode(
    namespace: string,
    payloads: RawTemporalPayload[],
  ): Promise<DecodedPayload[]> {
    if (!this.endpoint || payloads.length === 0) {
      return payloads.map(convertRawPayload);
    }
    const response = await this.fetchImpl(`${this.endpoint}/decode`, {
      method: 'POST',
      credentials: this.includeCredentials ? 'include' : 'omit',
      headers: {
        'Content-Type': 'application/json',
        'X-Namespace': namespace,
      },
      body: JSON.stringify({ payloads }),
    });
    if (!response.ok) {
      throw new Error(`Codec server returned HTTP ${response.status}`);
    }
    const body = (await response.json()) as {
      payloads?: RawTemporalPayload[];
    };
    if (!Array.isArray(body?.payloads)) {
      throw new Error('Codec server returned an invalid payload response');
    }
    return body.payloads.map(convertRawPayload);
  }
}
