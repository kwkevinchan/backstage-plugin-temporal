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

import { undecodableInfo } from './payloadKind';
import { t } from '../__testUtils__/translation';

describe('undecodableInfo', () => {
  it('tells the five kinds apart', () => {
    expect(undecodableInfo(t, 'binary/encrypted').label).toBe('Encrypted');
    expect(undecodableInfo(t, 'binary/plain').label).toBe('Binary data');
    expect(undecodableInfo(t, 'binary/protobuf').label).toBe('Protobuf binary');
    expect(undecodableInfo(t, 'json/plain').label).toBe('Invalid JSON');
    expect(undecodableInfo(t, 'json/protobuf').label).toBe('Invalid JSON');
    expect(undecodableInfo(t, 'binary/custom').label).toBe('Custom encoding');
    expect(undecodableInfo(t, '').label).toBe('Custom encoding');
  });

  it('names the key ID and the message type when metadata has them', () => {
    expect(
      undecodableInfo(t, 'binary/encrypted', { 'encryption-key-id': 'key-1' })
        .description,
    ).toContain('key ID key-1');
    expect(
      undecodableInfo(t, 'binary/protobuf', { messageType: 'acme.Order' })
        .description,
    ).toContain('acme.Order');
    expect(
      undecodableInfo(t, 'binary/encrypted', {}).description,
    ).not.toContain('key ID');
  });
});
