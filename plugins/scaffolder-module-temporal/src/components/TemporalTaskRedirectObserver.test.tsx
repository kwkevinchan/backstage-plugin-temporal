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
  it('accepts relative paths and same-origin URLs, strips basename, and rejects unsafe URLs', () => {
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
            'https://backstage.example.com/backstage/temporal/namespaces/default/workflows/w1/runs/r1?tab=graph',
        },
        'https://backstage.example.com',
        '/backstage',
      ),
    ).toBe('/temporal/namespaces/default/workflows/w1/runs/r1?tab=graph');

    for (const bad of [
      'https://evil.example.com/phish',
      '//evil.example.com/phish',
      '/\\evil.example.com/phish',
      '/\t/evil.example.com/phish',
      'ftp://backstage.example.com/x',
      '/settings/anything',
      '/temporal-approvals',
      '/temporal/../settings',
      'https://backstage.example.com//evil.example.com/temporal/x',
    ]) {
      expect(
        extractSafeTemporalRedirectTarget(
          { temporalWorkflowUrl: bad },
          'https://backstage.example.com',
        ),
      ).toBeUndefined();
    }
  });
});

describe('TemporalTasksSubPageWrapper (NFS)', () => {
  beforeEach(() => {
    mockUseTaskEventStream.mockReset();
  });

  it('redirects with replace: true when a live processing task completes, stripping app basename', async () => {
    mockUseTaskEventStream.mockReturnValue({
      task: { status: 'processing' },
      completed: true,
      error: undefined,
      output: {
        temporalWorkflowUrl:
          '/backstage/temporal/namespaces/default/workflows/wf-1/runs/run-1',
      },
    });

    render(
      <MemoryRouter
        basename="/backstage"
        initialEntries={[
          '/backstage/create',
          '/backstage/create/tasks/task-42',
        ]}
      >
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

  it('does not redirect when opening an already-completed task', () => {
    mockUseTaskEventStream.mockReturnValue({
      task: { status: 'completed' },
      completed: true,
      error: undefined,
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/wf-old/runs/run-old',
      },
    });

    render(
      <MemoryRouter initialEntries={['/create/tasks/task-old']}>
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

  it('does not redirect when the task stream has an error or no temporalWorkflowUrl', () => {
    mockUseTaskEventStream.mockReturnValue({
      task: { status: 'processing' },
      completed: true,
      error: new Error('step failed'),
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/wf-err/runs/run-err',
      },
    });

    render(
      <MemoryRouter initialEntries={['/create/tasks/task-err']}>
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
  beforeEach(() => {
    mockUseTaskEventStream.mockReset();
  });

  it('stays on DefaultTemplateOutputs when already completed, and redirects when live task completes', async () => {
    mockUseTaskEventStream.mockReturnValue({
      task: { status: 'completed' },
      completed: true,
      error: undefined,
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/wf-2/runs/run-2',
      },
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/create/tasks/task-1']}>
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

    expect(screen.getByTestId('default-outputs')).toHaveTextContent(
      'has-output',
    );

    mockUseTaskEventStream.mockReturnValue({
      task: { status: 'processing' },
      completed: true,
      error: undefined,
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/wf-2/runs/run-2',
      },
    });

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
