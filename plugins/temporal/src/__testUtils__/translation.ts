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

import type { TranslationSnapshot } from '@backstage/frontend-plugin-api';
import { mockApis } from '@backstage/test-utils';
import { type TemporalTranslate, temporalTranslationRef } from '../translation';

const snapshot = mockApis
  .translation()
  .getTranslation(temporalTranslationRef) as TranslationSnapshot<
  typeof temporalTranslationRef.T
>;
if (!snapshot.ready) throw new Error('The English messages are not ready');

/** The English sentences, for functions that are given `t`. */
export const t: TemporalTranslate = snapshot.t;
