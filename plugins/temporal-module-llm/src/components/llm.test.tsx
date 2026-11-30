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

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { discoveryApiRef, fetchApiRef } from '@backstage/core-plugin-api';
import { renderInTestApp, TestApiProvider } from '@backstage/test-utils';
import type { WorkflowGraphResponse } from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  readNodeLlmExtension,
  type WorkflowLlmCallResponse,
  type WorkflowLlmMessage,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
/* eslint-disable @backstage/no-relative-monorepo-imports */
import {
  graphResponse,
  llmCallResponse,
  llmGraphResponse,
} from '../../../temporal/src/testData';
import { agentGraph } from '../../../temporal/src/testGraphs/agentGraph';
import { StepExtensionsProvider } from '../../../temporal/src/components/StepExtensionsContext';
import { WorkflowGraph } from '../../../temporal/src/components/graph/WorkflowGraph';
import {
  layoutSteps,
  visibleSteps,
} from '../../../temporal/src/components/graph/layout';
import { StepDrawer } from '../../../temporal/src/components/StepDrawer';
/* eslint-enable @backstage/no-relative-monorepo-imports */
import { LlmCallClient } from '../api';
import { temporalLlmStepExtension } from './llmStepExtension';
import { LlmPanel, MAX_ITEMS, MAX_TEXT_CHARS } from './LlmPanel';
import {
  formatCallDuration,
  formatTokens,
  llmBoxTitle,
  llmCallName,
  llmStatsText,
  tokensText,
} from './llmText';

const node = (id: string) => llmGraphResponse.nodes.find(n => n.id === id)!;
const ref = { namespace: 'default', workflowId: 'agent-1', runId: 'run-1' };

function makeLlmFetch(
  impl?: (url: string) => Promise<WorkflowLlmCallResponse>,
) {
  const fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = impl ? await impl(url) : llmCallResponse;
    return {
      ok: true,
      status: 200,
      json: async () => body,
    } as unknown as Response;
  });
  const discoveryApi = {
    getBaseUrl: jest.fn(async () => 'http://localhost:7007/api/temporal'),
  };
  return { discoveryApi, fetchApi: { fetch }, fetch };
}

async function renderDrawer(
  id: string,
  options: {
    impl?: (url: string) => Promise<WorkflowLlmCallResponse>;
  } = {},
) {
  const { discoveryApi, fetchApi, fetch } = makeLlmFetch(options.impl);
  const onSelectStep = jest.fn();
  await renderInTestApp(
    <TestApiProvider
      apis={[
        [discoveryApiRef, discoveryApi],
        [fetchApiRef, fetchApi],
      ]}
    >
      <StepExtensionsProvider value={[temporalLlmStepExtension]}>
        <StepDrawer
          step={node(id)}
          workflowHref={() => '/x'}
          onClose={() => {}}
          nodes={llmGraphResponse.nodes}
          workflowRef={ref}
          entityRef="component:default/agents"
          onSelectStep={onSelectStep}
        />
      </StepExtensionsProvider>
    </TestApiProvider>,
  );
  return { fetch, onSelectStep };
}

describe('LlmCallClient', () => {
  it('encodes workflow, step and entityRef parameters in request URLs', async () => {
    const { discoveryApi, fetchApi, fetch } = makeLlmFetch();
    const client = new LlmCallClient({ discoveryApi, fetchApi });
    await client.getLlmCall(
      { namespace: 'default', workflowId: 'wf-1', runId: 'run-1' },
      'activity-5',
      { entityRef: 'component:default/orders' },
    );
    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:7007/api/temporal/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/5?entityRef=component%3Adefault%2Forders',
    );
    await client.getLlmCall(
      { namespace: 'default', workflowId: 'wf-1', runId: 'run-1' },
      'step/6',
    );
    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:7007/api/temporal/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/step%2F6',
    );
  });
});

describe('LLM text', () => {
  it('formats tokens, durations and the stats line', () => {
    expect(formatTokens(812)).toBe('812');
    expect(formatTokens(1240)).toBe('1.2k');
    expect(formatTokens(15400)).toBe('15k');
    expect(formatTokens(1_250_000)).toBe('1.3M');
    expect(formatCallDuration(340)).toBe('340ms');
    expect(formatCallDuration(1500)).toBe('1.5s');
    expect(llmStatsText(readNodeLlmExtension(node('activity-5'))!.call!)).toBe(
      '1.2k in · 96 out · 1.5s · 1 tool',
    );
    expect(tokensText({ inputTokens: 10, outputTokens: 4 })).toBe(
      '10 in · 4 out',
    );
    expect(
      tokensText({
        inputTokens: Number.NaN,
        outputTokens: Number.POSITIVE_INFINITY,
      }),
    ).toBe('');
    expect(tokensText({ inputTokens: 10, outputTokens: Number.NaN })).toBe(
      '10 in',
    );
    expect(
      tokensText({ inputTokens: Number.POSITIVE_INFINITY, outputTokens: 4 }),
    ).toBe('4 out');
  });
});

describe('LLM steps in the graph', () => {
  it('draws model calls with model, tokens, duration and tools, and tool calls as small boxes', async () => {
    await renderInTestApp(
      <WorkflowGraph
        graph={llmGraphResponse}
        onSelect={() => {}}
        stepExtensions={[temporalLlmStepExtension]}
      />,
    );
    const call = screen.getByTestId('step-activity-5');
    expect(call).toHaveAttribute('data-llm', 'call');
    expect(call).toHaveTextContent('r1');
    expect(call).toHaveTextContent('fake-reasoner-1');
    expect(call).toHaveTextContent('1.2k in · 96 out · 1.5s · 1 tool');
    const tool = screen.getByTestId('step-activity-8');
    expect(tool).toHaveAttribute('data-llm', 'tool');
    expect(tool).toHaveTextContent('search');
    expect(tool).toHaveTextContent('×2');
    expect(tool).toHaveTextContent('Completed');
  });

  it('gives model and tool calls their own sizes, other steps keep theirs', () => {
    expect(temporalLlmStepExtension.nodeSize!(node('activity-5'))).toEqual({
      width: 240,
      height: 86,
    });
    expect(temporalLlmStepExtension.nodeSize!(node('activity-8'))).toEqual({
      width: 180,
      height: 52,
    });
    expect(temporalLlmStepExtension.nodeSize!(node('start'))).toBeUndefined();
    // A workflow without LLM steps is laid out without sizes.
    const visible = visibleSteps(graphResponse.nodes, graphResponse.edges);
    expect(visible.nodes.every(n => !temporalLlmStepExtension.matches(n))).toBe(
      true,
    );
    const plain = layoutSteps(visible.nodes, visible.edges, 600);
    expect(plain.sizes).toBeUndefined();
  });
});

describe('LLM panel', () => {
  it('shows input, thinking, output, tool calls and usage', async () => {
    const { fetch, onSelectStep } = await renderDrawer('activity-5');
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:7007/api/temporal/namespaces/default/workflows/agent-1/runs/run-1/llm-calls/5?entityRef=component%3Adefault%2Fagents',
    );
    const input = await screen.findByTestId('llm-input');
    const messages = within(input).getAllByTestId('llm-message');
    expect(messages.map(m => m.getAttribute('data-role'))).toEqual([
      'system',
      'user',
    ]);
    // Long text starts collapsed.
    expect(
      within(messages[1]).getByRole('button', { name: /Show all/ }),
    ).toBeInTheDocument();
    // Thinking is collapsed by default.
    const thinking = screen.getByTestId('llm-thinking-details');
    expect(thinking).not.toHaveAttribute('open');
    expect(thinking).toHaveTextContent('I should search the docs first.');
    expect(screen.getByTestId('llm-output')).toHaveTextContent('Searching.');
    expect(screen.getByTestId('llm-output')).not.toHaveTextContent(
      'I should search',
    );
    // Tool calls: the step of the tool the model asked for.
    const cards = within(screen.getByTestId('llm-tools')).getAllByTestId(
      'llm-tool-card',
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent('search');
    expect(cards[0]).toHaveTextContent('"query": "storage"');
    expect(cards[0]).toHaveTextContent('Attempt 2');
    expect(cards[0]).toHaveTextContent('hits');
    fireEvent.click(
      within(cards[0]).getByRole('button', {
        name: 'Go to the step of search',
      }),
    );
    expect(onSelectStep).toHaveBeenCalledWith('activity-8');
    const usage = screen.getByTestId('llm-usage');
    expect(usage).toHaveTextContent('Input tokens1.2k');
    expect(usage).toHaveTextContent('Reasoning tokens40');
    expect(usage).toHaveTextContent('Cached input800');
    expect(usage).toHaveTextContent('Cache write440');
    expect(usage).toHaveTextContent('Duration1.5s');
    // What the call was sent with and the ID of the response.
    expect(screen.getByTestId('llm-framework')).toHaveTextContent(
      'vercel-ai-sdk',
    );
    expect(screen.getByTestId('llm-response-id')).toHaveTextContent(
      'resp_9f2c',
    );
    expect(screen.getByTestId('llm-parameters')).toHaveTextContent(
      'maxOutputTokens',
    );
    expect(screen.getByTestId('llm-tool-definitions')).toHaveTextContent(
      'Tool definitions (1)',
    );
    // Every section has a copy button.
    for (const name of [
      'input',
      'thinking',
      'output',
      'tool calls',
      'usage',
      'details',
    ]) {
      expect(
        screen.getByRole('button', { name: `Copy ${name}` }),
      ).toBeInTheDocument();
    }
    // The raw record.
    fireEvent.click(screen.getByRole('switch', { name: 'Raw JSON' }));
    expect(screen.getByTestId('llm-raw')).toHaveTextContent(
      'gen_ai.request.model',
    );
    expect(screen.queryByTestId('llm-input')).not.toBeInTheDocument();
  });

  it('puts at most MAX_TEXT_CHARS characters of a text on the page, and copies all of it', async () => {
    const writeText = jest.fn(async (_text: string) => undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const long = `${'a'.repeat(MAX_TEXT_CHARS)}TAIL`;
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: {
          ...llmCallResponse.record!,
          inputMessages: [
            { role: 'user', parts: [{ type: 'text', content: long }] },
          ],
        },
      }),
    });
    const input = await screen.findByTestId('llm-input');
    expect(input).not.toHaveTextContent('TAIL');
    expect(screen.queryByTestId('llm-text-truncated')).toBeNull();
    fireEvent.click(
      within(input).getByRole('button', {
        name: 'Show the first 50,000 of 50,004 characters',
      }),
    );
    expect(screen.getByTestId('llm-text-truncated')).toHaveTextContent(
      'Showing the first 50,000 of 50,004 characters.',
    );
    expect(input).not.toHaveTextContent('TAIL');
    fireEvent.click(screen.getByRole('button', { name: 'Copy the full text' }));
    expect(writeText).toHaveBeenLastCalledWith(long);
    // The copy button of the section copies the whole input too.
    fireEvent.click(screen.getByRole('button', { name: 'Copy input' }));
    expect(writeText.mock.calls.at(-1)![0]).toContain('TAIL');
  });

  it('does not cut a character in two at the limit', async () => {
    const long = `${'a'.repeat(MAX_TEXT_CHARS - 1)}\u{1F600}b`;
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: {
          ...llmCallResponse.record!,
          inputMessages: [
            { role: 'user', parts: [{ type: 'text', content: long }] },
          ],
        },
      }),
    });
    const input = await screen.findByTestId('llm-input');
    const text = input.querySelector('p')!.textContent!;
    expect(text).toBe('a'.repeat(MAX_TEXT_CHARS - 1));
  });

  it('puts at most MAX_ITEMS messages and parts on the page, and says how many are left out', async () => {
    const parts = Array.from({ length: MAX_ITEMS + 5 }, (_, i) => ({
      type: 'text',
      content: `part ${i}`,
    }));
    const inputMessages: WorkflowLlmMessage[] = [
      { role: 'user', parts },
      ...Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
        role: 'user',
        parts: [{ type: 'text', content: `message ${i}` }],
      })),
    ];
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: { ...llmCallResponse.record!, inputMessages },
      }),
    });
    const input = await screen.findByTestId('llm-input');
    const messages = within(input).getAllByTestId('llm-message');
    expect(messages).toHaveLength(MAX_ITEMS);
    expect(messages[0]).toHaveTextContent(`part ${MAX_ITEMS - 1}`);
    expect(messages[0]).not.toHaveTextContent(`part ${MAX_ITEMS}`);
    const notes = within(input)
      .getAllByTestId('llm-not-shown')
      .map(n => n.textContent);
    expect(notes).toEqual([
      '5 more parts of this message are not shown. The copy button of the section copies all of them.',
      '2 more messages are not shown. The copy button of the section copies all of them.',
    ]);
    expect(input).not.toHaveTextContent(`message ${MAX_ITEMS}`);
  });

  it('says why a record cannot be shown', async () => {
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: undefined,
        raw: undefined,
        unavailable: 'The result is encoded by a payload codec.',
      }),
    });
    expect(await screen.findByTestId('llm-unavailable')).toHaveTextContent(
      'payload codec',
    );
  });

  it('shows file parts by name, ID or MIME type, never as undefined', async () => {
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: {
          ...llmCallResponse.record!,
          inputMessages: [
            {
              role: 'user',
              parts: [
                { type: 'file', mime_type: 'application/pdf', name: 'a.pdf' },
                { type: 'file', modality: 'image', file_id: 'file-9' },
                { type: 'file', mime_type: 'text/plain' },
                { type: 'file' },
              ],
            },
          ],
        },
      }),
    });
    const input = await screen.findByTestId('llm-input');
    const text = input.textContent ?? '';
    expect(text).toContain('file: a.pdf (application/pdf)');
    expect(text).toContain('image: file-9');
    expect(text).toContain('file (text/plain)');
    expect(text).not.toContain('undefined');
  });

  it('leaves out the details and the cache write tile that the record lacks', async () => {
    const {
      responseId: _responseId,
      parameters: _parameters,
      toolDefinitions: _toolDefinitions,
      ...bare
    } = llmCallResponse.record!;
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: { ...bare, usage: { inputTokens: 5 } },
      }),
    });
    expect(await screen.findByTestId('llm-input')).toBeInTheDocument();
    expect(screen.queryByTestId('llm-details')).toBeNull();
    expect(screen.getByTestId('llm-usage')).not.toHaveTextContent(
      'Cache write',
    );
  });

  it('shows where a record in External Storage is', async () => {
    await renderDrawer('activity-5', {
      impl: async () => ({
        ...llmCallResponse,
        record: undefined,
        raw: undefined,
        unavailable: 'The record is stored in External Storage.',
        external: {
          store: 's3',
          bucket: 'payloads',
          key: 'v0/d/sha256/abc',
          size: 4096,
          sha256: 'a'.repeat(64),
        },
      }),
    });
    expect(await screen.findByTestId('llm-unavailable')).toHaveTextContent(
      'External Storage',
    );
    expect(screen.getByTestId('external-location')).toHaveTextContent(
      's3://payloads/v0/d/sha256/abc',
    );
    expect(screen.queryByTestId('llm-output')).toBeNull();
  });

  it('links a tool call back to its model call', async () => {
    const { fetch, onSelectStep } = await renderDrawer('activity-8');
    expect(fetch).not.toHaveBeenCalled();
    const panel = screen.getByTestId('tool-of-call');
    expect(panel).toHaveTextContent('call_1a');
    fireEvent.click(
      within(panel).getByRole('button', { name: /Model call r1/ }),
    );
    expect(onSelectStep).toHaveBeenCalledWith('activity-5');
    expect(screen.getByTestId('step-output')).toHaveTextContent('hits');
  });

  it('does not keep the record of another run that shares the step id', async () => {
    let resolveSecond: (value: WorkflowLlmCallResponse) => void = () => {};
    const second = new Promise<WorkflowLlmCallResponse>(done => {
      resolveSecond = done;
    });
    const { discoveryApi, fetchApi } = makeLlmFetch(async url => {
      if (url.includes('/runs/run-2/')) return second;
      return {
        ...llmCallResponse,
        record: { ...llmCallResponse.record!, responseId: 'resp_run_one' },
      };
    });
    const step = node('activity-5');
    const panel = (runId: string) => (
      <TestApiProvider
        apis={[
          [discoveryApiRef, discoveryApi],
          [fetchApiRef, fetchApi],
        ]}
      >
        <LlmPanel
          step={step}
          nodes={llmGraphResponse.nodes}
          workflowRef={{ ...ref, runId }}
          entityRef="component:default/agents"
        />
      </TestApiProvider>
    );
    const view = await renderInTestApp(panel('run-1'));
    expect(await screen.findByTestId('llm-response-id')).toHaveTextContent(
      'resp_run_one',
    );
    expect(screen.getByTestId('llm-thinking-details')).toHaveTextContent(
      'I should search the docs first.',
    );
    view.rerender(panel('run-2'));
    expect(screen.queryByText('resp_run_one')).not.toBeInTheDocument();
    expect(screen.queryByText('I should search the docs first.')).toBeNull();
    await act(async () => {
      resolveSecond({
        ...llmCallResponse,
        record: { ...llmCallResponse.record!, responseId: 'resp_run_two' },
      });
    });
    expect(await screen.findByTestId('llm-response-id')).toHaveTextContent(
      'resp_run_two',
    );
  });
});

/** A model call of an official integration: no call name, no provider. */
const officialGraph: WorkflowGraphResponse = {
  status: 'Completed',
  completedSteps: 2,
  totalSteps: 2,
  truncated: false,
  edges: [{ id: 'm->t', source: 'activity-11', target: 'activity-17' }],
  nodes: [
    {
      id: 'activity-11',
      kind: 'activity',
      name: 'invokeModel',
      summary: 'plan call',
      status: 'Completed',
      events: [],
      extensions: {
        llm: {
          call: {
            framework: 'vercel-ai-sdk',
            record: 'available',
            model: 'fake-model-2026-11',
            usage: { inputTokens: 121, outputTokens: 30 },
            reasoning: true,
            toolCalls: [
              {
                id: 'call_1',
                name: 'search_docs',
                nodeId: 'activity-17',
                status: 'Completed',
                inferred: true,
              },
            ],
          },
        },
      },
    },
    {
      id: 'activity-17',
      kind: 'activity',
      name: 'searchDocs',
      status: 'Completed',
      events: [],
      extensions: {
        llm: {
          tool: {
            toolCallId: 'call_1',
            llmNodeId: 'activity-11',
            name: 'search_docs',
            inferred: true,
          },
        },
      },
    },
  ],
};

describe('Model calls of the official integrations', () => {
  it('are titled by the summary, else the model', () => {
    const [call] = officialGraph.nodes;
    expect(llmCallName(call)).toBe('plan call');
    expect(llmBoxTitle(call)).toBe('plan call');
    const { summary: _summary, ...withoutSummary } = call;
    expect(llmBoxTitle(withoutSummary)).toBe('fake-model-2026-11');
    expect(llmCallName(node('activity-5'))).toBe('r1');
  });

  it('mark an inferred tool link', async () => {
    await renderInTestApp(
      <WorkflowGraph
        graph={officialGraph}
        onSelect={() => {}}
        stepExtensions={[temporalLlmStepExtension]}
      />,
    );
    expect(screen.getByTestId('step-activity-11')).toHaveTextContent(
      'plan call',
    );
    const tool = screen.getByTestId('step-activity-17');
    expect(tool).toHaveTextContent('search_docs');
    expect(tool).toHaveTextContent('Inferred link');
  });

  it('shows the tokens of the model calls of an agent round', async () => {
    await renderInTestApp(
      <WorkflowGraph
        graph={agentGraph}
        onSelect={() => {}}
        stepExtensions={[temporalLlmStepExtension]}
      />,
    );
    const loop = await screen.findByTestId('group-frame-label:loop:agent');
    expect(within(loop).getByTestId('group-facts')).toHaveTextContent(
      /Completed · .* · 1\.3k in · 180 out$/,
    );
    const round = screen.getByTestId('group-label:loop:agent:1');
    expect(round).toHaveTextContent('643 in · 90 out');
    fireEvent.click(round);
    const frame = await screen.findByTestId('group-frame-label:loop:agent:1');
    expect(frame).toHaveTextContent('6');
    expect(
      screen
        .getAllByRole('button')
        .filter(b => /^Model call/.test(b.getAttribute('aria-label') ?? '')),
    ).toHaveLength(3);
    expect(
      screen.getByTestId('step-activity-11').textContent?.match(/fake-model/g),
    ).toHaveLength(1);
  });

  it('shows waitingFor subtitle for a Scheduled tool step', async () => {
    const scheduledTool = {
      ...node('activity-8'),
      status: 'Scheduled' as const,
      waitingFor: 'waiting for a worker',
      endTime: undefined,
    };
    const graph: WorkflowGraphResponse = {
      ...llmGraphResponse,
      status: 'Running',
      nodes: [node('activity-5'), scheduledTool],
      edges: [],
    };
    await renderInTestApp(
      <WorkflowGraph
        graph={graph}
        onSelect={() => {}}
        stepExtensions={[temporalLlmStepExtension]}
      />,
    );
    expect(screen.getByTestId('step-activity-8')).toHaveTextContent(
      'Waiting for a worker',
    );
  });

  it('rounds durations cleanly without 1m 60s and drops negative durations', () => {
    expect(formatCallDuration(59_960)).toBe('1m');
    expect(formatCallDuration(119_600)).toBe('2m');
    expect(formatCallDuration(-10)).toBe('');
  });

  it('provides timeline bar attributes, timeline icons, and event-group token columns', async () => {
    expect(
      temporalLlmStepExtension.timelineBarAttributes?.(node('activity-5')),
    ).toEqual({ 'data-llm': 'call' });
    expect(
      temporalLlmStepExtension.timelineBarAttributes?.(node('activity-8')),
    ).toEqual({ 'data-llm': 'tool' });

    const Icon = temporalLlmStepExtension.renderTimelineIcon!;
    await renderInTestApp(
      <>
        <Icon step={node('activity-5')} />
        <Icon step={node('activity-8')} />
      </>,
    );
    expect(screen.getByLabelText('Model call')).toBeInTheDocument();
    expect(screen.getByLabelText('Tool call')).toBeInTheDocument();

    const [tokensCol] = temporalLlmStepExtension.eventGroupColumns ?? [];
    expect(tokensCol.title).toBe('Tokens');
    expect(tokensCol.hasValue(agentGraph.eventGroups ?? [])).toBe(true);
    expect(tokensCol.cellText(agentGraph.eventGroups![0])).toMatch(
      /1\.3k in · 180 out/,
    );
  });
});

describe('LlmCallClient error handling', () => {
  const discoveryApi = {
    getBaseUrl: async () => 'http://localhost:7007/api/temporal',
  };

  it('returns a clear message when the backend LLM module is not installed (plain 404)', async () => {
    const client = new LlmCallClient({
      discoveryApi,
      fetchApi: {
        fetch: async () =>
          new Response('Cannot GET /api/temporal/...', { status: 404 }),
      },
    });
    await expect(client.getLlmCall(ref, 'activity-5')).rejects.toThrow(
      /temporal-backend-module-llm/,
    );
  });

  it('throws ResponseError when 404 includes a Backstage error body or on 500', async () => {
    const notFoundClient = new LlmCallClient({
      discoveryApi,
      fetchApi: {
        fetch: async () =>
          new Response(
            JSON.stringify({
              error: { name: 'NotFoundError', message: 'No model call' },
              request: { method: 'GET', url: '/llm-calls/activity-5' },
              response: { statusCode: 404 },
            }),
            { status: 404, headers: { 'content-type': 'application/json' } },
          ),
      },
    });
    const notFound = await notFoundClient
      .getLlmCall(ref, 'activity-5')
      .catch(e => e);
    expect(notFound.name).toBe('ResponseError');
    expect(notFound.message).not.toMatch(/temporal-backend-module-llm/);
    expect(notFound.cause?.message).toBe('No model call');

    const serverErrClient = new LlmCallClient({
      discoveryApi,
      fetchApi: {
        fetch: async () =>
          new Response(
            JSON.stringify({
              error: { name: 'Error', message: 'Internal server error' },
              request: { method: 'GET', url: '/llm-calls/activity-5' },
              response: { statusCode: 500 },
            }),
            { status: 500, headers: { 'content-type': 'application/json' } },
          ),
      },
    });
    const serverErr = await serverErrClient
      .getLlmCall(ref, 'activity-5')
      .catch(e => e);
    expect(serverErr.name).toBe('ResponseError');
    expect(serverErr.cause?.message).toBe('Internal server error');
  });
});

describe('LLM styles', () => {
  it('keeps the keyboard ring on a model or tool bar and recomputes --tp-llm on themed subtrees', () => {
    const css = readFileSync(resolve(__dirname, 'llm.module.css'), 'utf8');
    expect(css).toMatch(
      /:root,\s*:global\(\[data-theme-mode\]\)\s*\{[^}]*--tp-llm:/,
    );
    const accent = css.indexOf("[data-testid^='timeline-bar-'][data-llm]");
    const ring = css.indexOf(
      "[data-testid^='timeline-bar-'][data-llm]):focus-visible",
    );
    expect(accent).toBeGreaterThanOrEqual(0);
    expect(ring).toBeGreaterThan(accent);
    expect(css.slice(ring)).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--bui-ring\)/,
    );
  });
});
