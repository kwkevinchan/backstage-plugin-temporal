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

import type { WorkflowGraphNode } from '@kwkevinchan/backstage-plugin-temporal-common';
import { deadlineText, formatTime } from './format';
import { isMarkerStep, stepBoxText, stepSubtitle } from './steps';
import { t } from '../__testUtils__/translation';

const now = Date.parse('2026-01-01T00:20:00Z');
const timer = (extra: Partial<WorkflowGraphNode> = {}): WorkflowGraphNode => ({
  id: 'timer-5',
  kind: 'timer',
  name: 'Timer 24h',
  status: 'Waiting',
  events: [],
  deadline: { time: '2026-01-02T00:00:00Z', kind: 'fires' },
  ...extra,
});

describe('deadlineText', () => {
  it('says how long until a timer fires or a wait times out', () => {
    const time = '2026-01-02T00:00:00Z';
    expect(deadlineText(t, { time, kind: 'fires' }, now)).toBe(
      'fires in 23h 40m',
    );
    expect(deadlineText(t, { time, kind: 'timeout' }, now)).toBe(
      'times out in 23h 40m',
    );
    expect(
      deadlineText(t, { time: '2026-01-01T00:20:45Z', kind: 'fires' }, now),
    ).toBe('fires in 45s');
    expect(
      deadlineText(t, { time: '2026-01-01T00:00:00Z', kind: 'timeout' }, now),
    ).toBe('times out now');
    expect(deadlineText(t, { time: 'soon', kind: 'fires' }, now)).toBe('');
  });

  it('shows times in the local time zone, not as UTC timestamps', () => {
    const text = formatTime('2026-01-02T00:00:00Z');
    expect(text).not.toContain('T00:00:00');
    expect(text).not.toContain('Z');
    expect(text).toBe(new Date('2026-01-02T00:00:00Z').toLocaleString());
  });
});

describe('stepSubtitle', () => {
  it('shows the waiting hint first and the timer as its time limit', () => {
    expect(
      stepSubtitle(
        t,
        timer({
          waitingFor: 'Waiting for approval',
          deadline: { time: '2026-01-02T00:00:00Z', kind: 'timeout' },
        }),
        now,
      ),
    ).toBe('Waiting for approval · times out in 23h 40m');
  });

  it('titles the box of a wait with a time limit with what it waits for', () => {
    expect(
      stepBoxText(
        t,
        timer({
          waitingFor: 'Waiting for approval',
          deadline: { time: '2026-01-02T00:00:00Z', kind: 'timeout' },
        }),
        now,
      ),
    ).toEqual({
      title: 'Waiting for approval',
      subtitle: 'Times out in 23h 40m · Timer 24h',
    });
    expect(stepBoxText(t, timer(), now)).toEqual({
      title: 'Timer 24h',
      subtitle: 'Fires in 23h 40m',
    });
  });

  it('shows when a plain timer fires', () => {
    expect(stepSubtitle(t, timer(), now)).toBe('Fires in 23h 40m');
    expect(
      stepSubtitle(t, timer({ status: 'Completed', deadline: undefined }), now),
    ).toBe('Timer');
  });
});

describe('the end of a run that continued as new', () => {
  const end: WorkflowGraphNode = {
    id: 'end',
    kind: 'workflowClosed',
    name: 'Continued as new',
    status: 'ContinuedAsNew',
    workflow: { namespace: 'default', workflowId: 'wf', runId: 'run-3' },
    events: [],
  };
  it('names the run it continues in', () => {
    expect(stepSubtitle(t, end, now, { nextRun: 3 })).toBe(
      'Continues in run 3',
    );
    expect(stepSubtitle(t, end, now)).toBe('Continues in a new run');
    expect(
      stepSubtitle(t, { ...end, status: 'Completed', name: 'End' }, now),
    ).toBe('');
  });
});

describe('isMarkerStep', () => {
  const marker = (markerName: string): WorkflowGraphNode => ({
    id: 'marker-7',
    kind: 'marker',
    name: markerName,
    status: 'Completed',
    events: [],
    details: { markerName },
  });

  it('counts side effects, versions and patches as markers', () => {
    for (const name of ['SideEffect', 'MutableSideEffect', 'Version']) {
      expect(isMarkerStep(marker(name))).toBe(true);
    }
    expect(isMarkerStep(marker('core_patch'))).toBe(true);
  });

  it('keeps local activities and other steps', () => {
    expect(isMarkerStep(marker('LocalActivity'))).toBe(false);
    expect(isMarkerStep(marker('core_local_activity'))).toBe(false);
    expect(isMarkerStep(timer())).toBe(false);
  });
});

describe('stepBoxText with a summary', () => {
  it('titles the box with the summary and keeps the type below it', () => {
    const activity: WorkflowGraphNode = {
      id: 'activity-5',
      kind: 'activity',
      name: 'chargeCard',
      summary: 'Charge order 1001',
      status: 'Completed',
      events: [],
    };
    const text = stepBoxText(t, activity, now);
    expect(text.title).toBe('Charge order 1001');
    expect(text.subtitle.startsWith('chargeCard')).toBe(true);
    expect(stepBoxText(t, { ...activity, summary: undefined }, now).title).toBe(
      'chargeCard',
    );
  });
});
