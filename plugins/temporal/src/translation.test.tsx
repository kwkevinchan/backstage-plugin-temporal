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

import { Suspense, type ReactNode } from 'react';
import { screen } from '@testing-library/react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { renderInTestApp } from '@backstage/frontend-test-utils';
import type {
  WorkflowGraphNode,
  WorkflowProgressResponse,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { ErrorAlert } from './components/feedback';
import { stepSubtitle } from './components/steps';
import { progressText } from './components/WorkflowProgress';
import { temporalTranslationRef } from './translation';

const renderInChinese = (content: ReactNode) =>
  renderInTestApp(<Suspense fallback="Loading">{content}</Suspense>, {
    config: {
      app: {
        baseUrl: 'http://localhost:3000',
        extensions: [
          {
            'api:app/app-language': {
              config: {
                availableLanguages: ['en', 'zh-TW'],
                defaultLanguage: 'zh-TW',
              },
            },
          },
        ],
      },
      backend: { baseUrl: 'http://localhost:7007' },
    },
  });

const step: WorkflowGraphNode = {
  id: 'activity-5',
  kind: 'activity',
  name: 'chargeCard',
  status: 'Scheduled',
  events: [],
  waitingFor: 'Waiting for a worker',
  waitingForMessage: { code: 'waiting_for_worker' },
};

const progress: WorkflowProgressResponse = {
  status: 'Running',
  completedSteps: 2,
  totalSteps: 5,
  truncated: false,
  current:
    'chargeCard: Retrying after attempt 2 failed: card declined; Timer 1h (+1 more)',
  currentMessages: [
    {
      step: 'chargeCard',
      message: {
        code: 'retrying',
        params: { attempt: '2', message: 'card declined' },
      },
    },
    { step: 'Timer 1h' },
  ],
  currentMore: 1,
};

function StepText(props: { step: WorkflowGraphNode }) {
  const { t } = useTranslationRef(temporalTranslationRef);
  return <p>{stepSubtitle(t, props.step)}</p>;
}

function ProgressText(props: { progress: WorkflowProgressResponse }) {
  const { t } = useTranslationRef(temporalTranslationRef);
  return <p>{progressText(t, props.progress)}</p>;
}

const backendError = (code: string) =>
  Object.assign(new Error('Request failed with 409 Conflict'), {
    cause: {
      message: 'Workflow order-1 is not paused (Running)',
      code,
      params: { workflowId: 'order-1', status: 'Running' },
    },
  });

describe('in an app in zh-TW', () => {
  it('shows what a step waits for in Chinese', async () => {
    renderInChinese(<StepText step={step} />);

    expect(await screen.findByText('等待 worker')).toBeInTheDocument();
  });

  it('shows the current progress in Chinese', async () => {
    renderInChinese(<ProgressText progress={progress} />);

    expect(
      await screen.findByText(
        '2 steps done · chargeCard：第 2 次嘗試失敗，重試中：card declined；Timer 1h（還有 1 個）',
      ),
    ).toBeInTheDocument();
  });

  it('shows an error of the backend in Chinese', async () => {
    renderInChinese(<ErrorAlert error={backendError('workflow_not_paused')} />);

    expect(
      await screen.findByText('Workflow order-1 沒有暫停（Running）'),
    ).toBeInTheDocument();
  });

  it('shows the English text for a code it does not know', async () => {
    const unknown = { code: 'of_a_newer_backend' };
    renderInChinese(
      <>
        <StepText step={{ ...step, waitingForMessage: unknown }} />
        <ProgressText
          progress={{
            ...progress,
            currentMessages: [{ step: 'chargeCard', message: unknown }],
          }}
        />
        <ErrorAlert error={backendError(unknown.code)} />
      </>,
    );

    expect(await screen.findByText('Waiting for a worker')).toBeInTheDocument();
    expect(
      screen.getByText(`2 steps done · ${progress.current}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Workflow order-1 is not paused (Running)'),
    ).toBeInTheDocument();
  });
});
