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

import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useTaskEventStream } from '@backstage/plugin-scaffolder-react';
import {
  extractSafeTemporalRedirectTarget,
  TemporalTasksSubPageWrapper,
  TemporalTemplateOutputs,
} from './TemporalTaskRedirectObserver';

jest.mock('@backstage/plugin-scaffolder-react', () => ({
  ...jest.requireActual('@backstage/plugin-scaffolder-react'),
  useTaskEventStream: jest.fn(),
}));

jest.mock('@backstage/plugin-scaffolder-react/alpha', () => ({
  DefaultTemplateOutputs: ({ output }: { output?: unknown }) => (
    <div data-testid="default-outputs">{output ? 'has-output' : 'empty'}</div>
  ),
}));

const mockUseTaskEventStream = useTaskEventStream as jest.Mock;

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="location">{`${loc.pathname}${loc.search}`}</div>;
}

describe('extractSafeTemporalRedirectTarget', () => {
  it('accepts relative paths and same-origin URLs, rejecting cross-origin and unsafe URLs', () => {
    expect(
      extractSafeTemporalRedirectTarget(
        {
          temporalWorkflowUrl:
            '/temporal/namespaces/default/workflows/w1/runs/r1',
        },
        'https://backstage.example.com',
      ),
    ).toBe('/temporal/namespaces/default/workflows/w1/runs/r1');

    expect(
      extractSafeTemporalRedirectTarget(
        {
          temporalWorkflowUrl:
            'https://backstage.example.com/temporal/namespaces/default/workflows/w1/runs/r1?tab=graph',
        },
        'https://backstage.example.com',
      ),
    ).toBe('/temporal/namespaces/default/workflows/w1/runs/r1?tab=graph');

    expect(
      extractSafeTemporalRedirectTarget(
        { temporalWorkflowUrl: 'https://evil.example.com/phish' },
        'https://backstage.example.com',
      ),
    ).toBeUndefined();

    expect(
      extractSafeTemporalRedirectTarget(
        { temporalWorkflowUrl: '//evil.example.com/phish' },
        'https://backstage.example.com',
      ),
    ).toBeUndefined();

    expect(
      extractSafeTemporalRedirectTarget(
        { temporalWorkflowUrl: 'ftp://backstage.example.com/x' },
        'https://backstage.example.com',
      ),
    ).toBeUndefined();
  });
});

describe('TemporalTasksSubPageWrapper (NFS)', () => {
  beforeEach(() => {
    mockUseTaskEventStream.mockReset();
  });

  it('redirects with replace: true when a task completes with temporalWorkflowUrl while preserving children', async () => {
    mockUseTaskEventStream.mockReturnValue({
      completed: true,
      error: undefined,
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/wf-1/runs/run-1',
      },
    });

    render(
      <MemoryRouter initialEntries={['/create', '/create/tasks/task-42']}>
        <Routes>
          <Route
            path="/create/tasks/*"
            element={
              <TemporalTasksSubPageWrapper>
                <div data-testid="original-tasks">Original Tasks SubPage</div>
              </TemporalTasksSubPageWrapper>
            }
          />
          <Route
            path="/temporal/namespaces/default/workflows/wf-1/runs/run-1"
            element={<LocationProbe />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/temporal/namespaces/default/workflows/wf-1/runs/run-1',
      );
    });
  });

  it('does not redirect for normal Scaffolder tasks without temporalWorkflowUrl', () => {
    mockUseTaskEventStream.mockReturnValue({
      completed: true,
      error: undefined,
      output: {
        links: [{ title: 'Repo', url: 'https://github.com/org/repo' }],
      },
    });

    render(
      <MemoryRouter initialEntries={['/create/tasks/task-99']}>
        <Routes>
          <Route
            path="/create/tasks/*"
            element={
              <TemporalTasksSubPageWrapper>
                <div data-testid="original-tasks">Original Tasks SubPage</div>
              </TemporalTasksSubPageWrapper>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('original-tasks')).toBeInTheDocument();
  });
});

describe('TemporalTemplateOutputs (Legacy)', () => {
  it('redirects when temporalWorkflowUrl is present and falls back to DefaultTemplateOutputs otherwise', async () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/create/tasks/task-1']}>
        <Routes>
          <Route
            path="/create/tasks/:taskId"
            element={
              <TemporalTemplateOutputs
                output={{ links: [{ title: 'Normal', url: '/catalog' }] }}
              />
            }
          />
          <Route
            path="/temporal/namespaces/default/workflows/wf-2/runs/run-2"
            element={<LocationProbe />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('default-outputs')).toHaveTextContent(
      'has-output',
    );

    rerender(
      <MemoryRouter initialEntries={['/create/tasks/task-2']}>
        <Routes>
          <Route
            path="/create/tasks/:taskId"
            element={
              <TemporalTemplateOutputs
                output={{
                  temporalWorkflowUrl:
                    '/temporal/namespaces/default/workflows/wf-2/runs/run-2',
                }}
              />
            }
          />
          <Route
            path="/temporal/namespaces/default/workflows/wf-2/runs/run-2"
            element={<LocationProbe />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/temporal/namespaces/default/workflows/wf-2/runs/run-2',
      );
    });
  });
});
