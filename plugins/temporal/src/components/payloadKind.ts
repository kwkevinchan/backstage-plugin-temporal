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

import type { JsonObject } from '@backstage/types';
import type { TemporalTranslate } from '../translation';

/** What to tell the user about a payload the plugin cannot decode. */
interface UndecodableInfo {
  label: string;
  description: string;
}

function text(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * Tells apart the payloads that cannot be decoded, by their encoding (and
 * the metadata the encoding names). The default data converter has five
 * encodings; `binary/encrypted` is the convention of the Temporal encryption
 * samples. Any other encoding comes from a payload codec or a custom data
 * converter.
 */
export function undecodableInfo(
  t: TemporalTranslate,
  encoding: string,
  metadata?: JsonObject,
): UndecodableInfo {
  switch (encoding) {
    case 'binary/encrypted': {
      const keyId = text(metadata?.['encryption-key-id']);
      return {
        label: 'Encrypted',
        description: keyId
          ? t('payloadView.encryptedWithKey', { keyId })
          : t('payloadView.encrypted'),
      };
    }
    case 'binary/plain':
      return {
        label: 'Binary data',
        description: t('payloadView.notText'),
      };
    case 'binary/protobuf': {
      const type = text(metadata?.messageType);
      return {
        label: 'Protobuf binary',
        description: type
          ? t('payloadView.protobufWithType', { type })
          : t('payloadView.protobuf'),
      };
    }
    case 'json/plain':
    case 'json/protobuf':
      return {
        label: 'Invalid JSON',
        description: t('payloadView.invalidJson'),
      };
    default:
      return {
        label: 'Custom encoding',
        description: t('payloadView.custom'),
      };
  }
}
