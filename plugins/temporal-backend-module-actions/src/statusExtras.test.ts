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

import {
  approvalSignalOf,
  reauthSignalOf,
  boundedText,
  summarizeResult,
  MAX_ARTIFACTS,
  MAX_AWAITED_LENGTH,
  MAX_SUMMARY_LENGTH,
} from './statusExtras';

// Built from parts so that the linter's script URL rule does not match the test data.
const SCRIPT_URL = ['java', 'script:alert(1)'].join('');

const payload = (value: unknown) => ({ encoding: 'json/plain', value });

describe('boundedText', () => {
  it('leaves plain text alone and trims it', () => {
    expect(boundedText('  Report done.  ', 100)).toBe('Report done.');
  });

  it('keeps line feeds and tabs but removes other control characters', () => {
    expect(boundedText('a\u0000b\u001bc\n\td\u0007', 100)).toBe('abc\n\td');
  });

  it('can make one line out of the text', () => {
    expect(boundedText('a\nb\t c', 100, { singleLine: true })).toBe('a b c');
  });

  it('cuts at the length limit', () => {
    expect(boundedText('x'.repeat(50), 10)).toBe('x'.repeat(10));
  });

  it.each([
    [
      'a JavaScript stack',
      'Failed\n    at run (/srv/app/job.js:10:5)\n    at x',
    ],
    ['a Java stack', 'Failed\n\tat com.acme.Job.run(Job.java:42)'],
    [
      'a Python traceback',
      'Failed\nTraceback (most recent call last):\n  File "job.py", line 3',
    ],
    ['a Python frame', 'Failed\n  File "/srv/job.py", line 3, in run'],
    ['a Go dump', 'Failed\ngoroutine 1 [running]:\nmain.main()'],
  ])('drops %s', (_name, text) => {
    expect(boundedText(text, 100)).toBe('Failed');
  });

  it('keeps a sentence that only contains the word "at"', () => {
    expect(boundedText('Found it at the gateway', 100)).toBe(
      'Found it at the gateway',
    );
  });

  it('gives nothing for text that is empty, only a stack, or not a string', () => {
    expect(boundedText('   ', 10)).toBeUndefined();
    expect(boundedText('    at run (job.js:1:1)', 10)).toBeUndefined();
    expect(boundedText(42, 10)).toBeUndefined();
    expect(boundedText({ a: 1 }, 10)).toBeUndefined();
    expect(boundedText(undefined, 10)).toBeUndefined();
  });
});

describe('reauthSignalOf', () => {
  const run = (status: string, searchAttributes?: object) => ({
    status: status as any,
    searchAttributes: searchAttributes as any,
  });

  it('is reauthRequired while a running run waits to sign in again', () => {
    expect(reauthSignalOf(run('Running', { ReauthPending: true }))).toEqual({
      reauthRequired: true,
    });
    expect(reauthSignalOf(run('Running', { ReauthPending: [true] }))).toEqual({
      reauthRequired: true,
    });
  });

  it('is left out when the run does not wait, or has closed', () => {
    for (const detail of [
      run('Running', { ReauthPending: false }),
      run('Running', { ApprovalPending: true }),
      run('Running', {}),
      run('Running'),
      run('Completed', { ReauthPending: true }),
      run('Failed', { ReauthPending: true }),
    ]) {
      expect(reauthSignalOf(detail)).toBeUndefined();
    }
  });
});

describe('approvalSignalOf', () => {
  const running = (searchAttributes: object, approvers?: string[]) => ({
    status: 'Running' as const,
    searchAttributes: searchAttributes as any,
    approvers,
  });

  it('is inputRequired with the groups while a running run is pending', () => {
    expect(
      approvalSignalOf(
        running({
          ApprovalPending: true,
          ApprovalGroups: ['group:default/sre', 'group:default/ops'],
        }),
      ),
    ).toEqual({
      inputRequired: true,
      awaited: 'group:default/sre, group:default/ops',
    });
  });

  it('accepts a Keyword string and a Bool in a list', () => {
    expect(
      approvalSignalOf(
        running({ ApprovalPending: [true], ApprovalGroups: 'team-a' }),
      ),
    ).toEqual({ inputRequired: true, awaited: 'team-a' });
  });

  it('falls back to the approvers of the run, and leaves awaited out when there are none', () => {
    expect(
      approvalSignalOf(
        running({ ApprovalPending: true }, ['user:default/bob']),
      ),
    ).toEqual({ inputRequired: true, awaited: 'user:default/bob' });
    expect(approvalSignalOf(running({ ApprovalPending: true }))).toEqual({
      inputRequired: true,
    });
  });

  it('limits awaited to one line of 200 characters', () => {
    const signal = approvalSignalOf(
      running({
        ApprovalPending: true,
        ApprovalGroups: ['a\nb\u0000', 'x'.repeat(500)],
      }),
    );
    expect(signal?.awaited).toHaveLength(MAX_AWAITED_LENGTH);
    expect(signal?.awaited?.startsWith('a b, xxx')).toBe(true);
  });

  it.each([
    'Completed',
    'Failed',
    'Canceled',
    'Terminated',
    'TimedOut',
    'Paused',
  ])(
    'is nothing for a %s run, even when the attribute is still true',
    status => {
      expect(
        approvalSignalOf({
          status: status as any,
          searchAttributes: {
            ApprovalPending: true,
            ApprovalGroups: ['team-a'],
          },
        }),
      ).toBeUndefined();
    },
  );

  it.each([false, [false], 'true', 1, null, undefined])(
    'is nothing when the pending attribute is %p',
    value => {
      expect(
        approvalSignalOf(
          running({ ApprovalPending: value, ApprovalGroups: ['team-a'] }),
        ),
      ).toBeUndefined();
    },
  );
});

describe('summarizeResult', () => {
  it('reads the summary and artifacts at the top of the result', () => {
    expect(
      summarizeResult(
        payload({
          summary: 'All good',
          artifacts: [
            {
              name: 'Report',
              description: 'Full report',
              url: 'https://example.com/r.pdf',
              mimeType: 'application/pdf',
            },
          ],
          extra: 'not returned',
        }),
      ),
    ).toEqual({
      summary: 'All good',
      artifacts: [
        {
          name: 'Report',
          description: 'Full report',
          url: 'https://example.com/r.pdf',
          mimeType: 'application/pdf',
        },
      ],
    });
  });

  it('reads report.summary and report.artifacts, and prefers the top level', () => {
    expect(
      summarizeResult(
        payload({
          report: { summary: 'From report', artifacts: [{ name: 'A' }] },
        }),
      ),
    ).toEqual({ summary: 'From report', artifacts: [{ name: 'A' }] });
    expect(
      summarizeResult(
        payload({ summary: 'Top', report: { summary: 'Nested' } }),
      ),
    ).toEqual({ summary: 'Top' });
  });

  it('takes the first payload of a list', () => {
    expect(
      summarizeResult([
        payload({ summary: 'first' }),
        payload({ summary: 'b' }),
      ]),
    ).toEqual({ summary: 'first' });
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', payload('done')],
    ['a number', payload(7)],
    ['a list', payload(['summary'])],
    ['null value', payload(null)],
    ['an empty list of payloads', []],
    [
      'an undecodable payload',
      { encoding: 'binary/encrypted', size: 4, undecodable: true },
    ],
    ['an external payload', { encoding: 'x', external: { uri: 'u' } }],
    ['a shape without the fields', payload({ outcome: 'ok', items: [1] })],
    ['a summary that is not text', payload({ summary: { text: 'x' } })],
    ['a summary of only a stack', payload({ summary: '  at a (b.js:1:1)' })],
  ])('gives nothing for %s', (_name, result) => {
    expect(summarizeResult(result)).toEqual({});
  });

  it('limits the summary, removes control characters and drops a stack trace', () => {
    const long = summarizeResult(payload({ summary: 'y'.repeat(5000) }));
    expect(long.summary).toHaveLength(MAX_SUMMARY_LENGTH);
    expect(
      summarizeResult(
        payload({
          summary: 'Disk is full\u0000\u001b[31m\n    at fill (/srv/x.js:1:2)',
        }),
      ).summary,
    ).toBe('Disk is full[31m');
  });

  it('keeps only http and https links without credentials', () => {
    const { artifacts } = summarizeResult(
      payload({
        artifacts: [
          { name: 'ok-http', url: 'http://example.com/a' },
          { name: 'ok-https', url: 'https://example.com/b?x=1' },
          { name: 'js', url: SCRIPT_URL },
          { name: 'data', url: 'data:text/html;base64,AAAA' },
          { name: 'file', url: 'file:///etc/passwd' },
          { name: 'relative', url: '/etc/passwd' },
          { name: 'creds', url: 'https://user:pass@example.com/' },
          { name: 'control', url: 'https://example.com/\u0000' },
          { name: 'number', url: 12 },
        ],
      }),
    );
    expect(artifacts).toEqual([
      { name: 'ok-http', url: 'http://example.com/a' },
      { name: 'ok-https', url: 'https://example.com/b?x=1' },
      { name: 'js' },
      { name: 'data' },
      { name: 'file' },
      { name: 'relative' },
      { name: 'creds' },
      { name: 'control' },
      { name: 'number' },
    ]);
  });

  it('limits the artifacts to 20 and skips items of the wrong shape', () => {
    const items: unknown[] = [
      null,
      'text',
      7,
      ['name'],
      { name: '' },
      { name: 5 },
      { description: 'no name' },
    ];
    for (let i = 0; i < 40; i++) items.push({ name: `a${i}` });
    const { artifacts } = summarizeResult(payload({ artifacts: items }));
    expect(artifacts).toHaveLength(MAX_ARTIFACTS);
    expect(artifacts?.[0]).toEqual({ name: 'a0' });
  });

  it('limits the text fields of an artifact', () => {
    const { artifacts } = summarizeResult(
      payload({
        artifacts: [
          {
            name: `n${'x'.repeat(500)}`,
            description: 'd'.repeat(2000),
            mimeType: 'm'.repeat(300),
            url: `https://example.com/${'p'.repeat(3000)}`,
          },
        ],
      }),
    );
    expect(artifacts?.[0].name).toHaveLength(200);
    expect(artifacts?.[0].description).toHaveLength(500);
    expect(artifacts?.[0].mimeType).toHaveLength(100);
    expect(artifacts?.[0].url).toBeUndefined();
  });

  it('leaves artifacts out when none is valid, and ignores an artifacts value that is not a list', () => {
    expect(
      summarizeResult(payload({ summary: 's', artifacts: [{ url: 'x' }] })),
    ).toEqual({ summary: 's' });
    expect(
      summarizeResult(payload({ summary: 's', artifacts: 'https://x.io' })),
    ).toEqual({ summary: 's' });
  });
});
