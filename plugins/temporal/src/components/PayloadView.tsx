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
import type {
  DecodedPayload,
  ExternalPayload,
  WorkflowGraphNode,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { Text } from '@backstage/ui';
import { CopyButton } from './CopyButton';
import { ExternalPayloadView } from './ExternalPayloadView';
import { undecodableInfo } from './payloadKind';
import { tp } from './styles';
import {
  type CodecDecodeContext,
  useDecodedPayload,
} from './useDecodedPayloads';

function isDecoded(value: unknown): value is DecodedPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { encoding?: unknown }).encoding === 'string' &&
    ('value' in value || 'undecodable' in value || 'external' in value)
  );
}

/** A payload in External Storage: where it is stored, and no value. */
function isReference(
  value: unknown,
): value is { encoding: string; external: ExternalPayload } {
  if (!isDecoded(value) || !('external' in value)) return false;
  const e = (value as { external?: Partial<ExternalPayload> }).external;
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof e.store === 'string' &&
    typeof e.bucket === 'string' &&
    typeof e.key === 'string' &&
    typeof e.sha256 === 'string' &&
    typeof e.size === 'number'
  );
}

const SHA256_HEX = /^[0-9a-f]{64}$/;

function hasExactKeys(value: object, keys: string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every(k => own.includes(k));
}

/**
 * A memo entry that is a reference written by the backend. The memo gives
 * the values of JSON entries as they are, so a JSON entry could look like a
 * reference: only the exact form the backend writes for a reference
 * (`json/protobuf`, an `s3` store, a SHA-256 in lowercase hex, a size in
 * bytes and no other keys) is shown as one.
 */
function isMemoReference(
  value: unknown,
): value is { encoding: string; external: ExternalPayload } {
  if (!isReference(value) || !hasExactKeys(value, ['encoding', 'external'])) {
    return false;
  }
  const { encoding, external } = value;
  return (
    encoding === 'json/protobuf' &&
    hasExactKeys(external, ['store', 'bucket', 'key', 'size', 'sha256']) &&
    external.store === 's3' &&
    external.bucket !== '' &&
    external.key !== '' &&
    SHA256_HEX.test(external.sha256) &&
    Number.isSafeInteger(external.size) &&
    external.size >= 0
  );
}

function summary(value: JsonValue): string {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

/**
 * JSON that can be folded and copied. Objects start folded unless `open`.
 *
 * @alpha
 */
export function JsonView(props: { value: JsonValue; open?: boolean }) {
  const { value } = props;
  const text = JSON.stringify(value, null, 2);
  if (value === null || typeof value !== 'object') {
    return (
      <Text as="span" variant="body-small" style={{ wordBreak: 'break-word' }}>
        {JSON.stringify(value)}
      </Text>
    );
  }
  return (
    <details className={tp('tp-json')} open={props.open}>
      <summary>
        <span>{summary(value)}</span>
        <CopyButton text={text} label="Copy JSON" />
      </summary>
      <pre className={tp('tp-pre')}>{text}</pre>
    </details>
  );
}

/**
 * A step `input` or `result`, which may be a shell the memo does not use.
 *
 * @alpha
 */
export type StepPayload = NonNullable<
  WorkflowGraphNode['input'] | WorkflowGraphNode['result']
>;

function One(props: { payload: JsonValue | StepPayload; open?: boolean }) {
  const { payload } = props;
  if (isDecoded(payload) && 'undecodable' in payload) {
    const info = undecodableInfo(payload.encoding, payload.metadata);
    const metadata = Object.entries(payload.metadata ?? {});
    return (
      <div style={{ display: 'grid', gap: 2 }}>
        <Text as="p" variant="body-small" color="secondary">
          {info.label} ({payload.encoding || 'unknown encoding'}, {payload.size}{' '}
          bytes)
        </Text>
        <Text as="p" variant="body-small" color="secondary">
          {info.description}
        </Text>
        {metadata.map(([key, value]) => (
          <Text
            key={key}
            as="p"
            variant="body-small"
            color="secondary"
            style={{ wordBreak: 'break-all' }}
          >
            {key}: {typeof value === 'string' ? value : JSON.stringify(value)}
          </Text>
        ))}
      </div>
    );
  }
  if (isReference(payload)) {
    return <ExternalPayloadView external={payload.external} />;
  }
  const value =
    isDecoded(payload) && 'value' in payload ? payload.value : payload;
  return <JsonView value={value as JsonValue} open={props.open} />;
}

/**
 * A decoded payload, or an array of them (several arguments). Payloads that
 * could not be decoded show their kind, encoding, size and metadata;
 * payloads stored in External Storage show where they are stored. When
 * `codecContext` is given and `temporalCodecApiRef` is enabled, undecodable
 * payloads are decoded lazily in the browser.
 *
 * @alpha
 */
export function PayloadView(props: {
  payload?: JsonValue | StepPayload;
  open?: boolean;
  codecContext?: CodecDecodeContext;
}) {
  const { payload, decoding, error } = useDecodedPayload(
    props.payload,
    props.codecContext,
  );
  if (payload === undefined) {
    return (
      <Text as="span" variant="body-small" color="secondary">
        —
      </Text>
    );
  }
  const content =
    Array.isArray(payload) && payload.every(isDecoded) ? (
      <div style={{ display: 'grid', gap: 4 }}>
        {payload.map((p, i) => (
          <One key={i} payload={p} open={props.open} />
        ))}
      </div>
    ) : (
      <One payload={payload} open={props.open} />
    );
  if (!decoding && !error) {
    return content;
  }
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      {decoding && (
        <Text as="p" variant="body-x-small" color="secondary">
          Decoding payload with codec server...
        </Text>
      )}
      {error && (
        <Text as="p" variant="body-x-small" color="secondary">
          Codec decode failed: {error}
        </Text>
      )}
      {content}
    </div>
  );
}

function isMemoUndecodable(value: unknown): value is DecodedPayload {
  return (
    isDecoded(value) &&
    'undecodable' in value &&
    value.undecodable === true &&
    typeof value.size === 'number'
  );
}

/**
 * The memo of a workflow: its JSON, with the entries that are stored in
 * External Storage or undecodable shown like the inputs and results of steps.
 */
export function MemoView(props: {
  memo: JsonObject;
  codecContext?: CodecDecodeContext;
}) {
  const entries = Object.entries(props.memo);
  const special = entries.filter(
    ([, value]) => isMemoReference(value) || isMemoUndecodable(value),
  );
  if (special.length === 0) return <JsonView value={props.memo} />;
  const rest = Object.fromEntries(
    entries.filter(
      ([, value]) => !isMemoReference(value) && !isMemoUndecodable(value),
    ),
  );
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {Object.keys(rest).length > 0 && <JsonView value={rest as JsonObject} />}
      {special.map(([name, value]) => (
        <div key={name} style={{ display: 'grid', gap: 4 }}>
          <Text as="span" variant="body-small" weight="bold">
            {name}
          </Text>
          <PayloadView payload={value} codecContext={props.codecContext} />
        </div>
      ))}
    </div>
  );
}
