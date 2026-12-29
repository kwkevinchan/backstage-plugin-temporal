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

import type { WorkflowEventGroup } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type { TemporalTranslate } from '../../translation';
import { FRAME_LIMIT, GroupedLayout } from './eventGroups';

/*
 * The lines above the graph when event groups are not drawn as the user
 * or the defaults wanted, with the reason.
 */

function names(t: TemporalTranslate, groups: WorkflowEventGroup[]): string {
  const [first, second] = groups.map(g => g.name);
  if (groups.length === 1) return t('groupNotice.oneName', { name: first });
  return groups.length > 2
    ? t('groupNotice.severalNames', {
        first,
        second,
        more: String(groups.length - 2),
      })
    : t('groupNotice.twoNames', { first, second });
}

/** Why groups of a laid out graph are labels instead of frames. */
export function layoutNotices(
  t: TemporalTranslate,
  groups: GroupedLayout | undefined,
): string[] {
  if (!groups) return [];
  if (groups.notice === 'failed') {
    return [t('groupNotice.framesFailed')];
  }
  const lines: string[] = [];
  if (groups.notice === 'tooLarge') {
    lines.push(t('groupNotice.tooLong'));
  }
  if (groups.tooBig.length > 0) {
    lines.push(
      t('groupNotice.tooBig', {
        count: groups.tooBig.length,
        names: names(t, groups.tooBig),
        limit: String(FRAME_LIMIT),
      }),
    );
  }
  return lines;
}

/** Why a group the user expanded stays collapsed. */
export function refusedNotice(
  t: TemporalTranslate,
  group: WorkflowEventGroup,
): string {
  return t('groupNotice.refused', {
    name: group.name,
    limit: String(FRAME_LIMIT),
  });
}
