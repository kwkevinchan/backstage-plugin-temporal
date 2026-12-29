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

import { useTranslationRef } from '@backstage/frontend-plugin-api';
import type { WorkflowGraphNode } from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  LLM_EXTENSION_KEY,
  readEventGroupLlmExtension,
  readNodeLlmExtension,
  type WorkflowEventGroup,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type {
  TemporalStepDrawerProps,
  TemporalStepExtensionDef,
  TemporalStepExtraEdge,
  TemporalStepNodeProps,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  DefinitionList,
  isOpenStep,
  statusLabel,
  statusTone,
  stepSubtitle,
  type TemporalTranslate,
  temporalTranslationRef,
  tp,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import { Button } from '@backstage/ui';
import {
  RiArrowLeftLine,
  RiLinkM,
  RiSparkling2Line,
  RiToolsLine,
} from '@remixicon/react';
import { LlmPanel } from './LlmPanel';
import {
  formatCallDuration,
  INFERRED_LINK_TEXT,
  llmBoxTitle,
  llmCallName,
  llmStatsText,
  modelText,
  tokensText,
  toolName,
} from './llmText';
import { temporalLlmTranslationRef } from '../translation';
import styles from './llm.module.css';

const LLM_NODE_WIDTH = 240;
const LLM_NODE_HEIGHT = 86;
const TOOL_NODE_WIDTH = 180;
const TOOL_NODE_HEIGHT = 52;

function toolSubtitle(
  t: TemporalTranslate,
  step: WorkflowGraphNode,
  now: number,
): string {
  if (isOpenStep(step)) {
    return stepSubtitle(t, step, now) || statusLabel(step.status);
  }
  const ms =
    step.startTime && step.endTime
      ? Date.parse(step.endTime) - Date.parse(step.startTime)
      : undefined;
  return [
    statusLabel(step.status),
    step.kind === 'marker' ? 'Local activity' : '',
    step.kind !== 'marker' && ms !== undefined ? formatCallDuration(ms) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function LlmLines(props: { step: WorkflowGraphNode; badge?: string }) {
  const { step, badge } = props;
  const { t } = useTranslationRef(temporalLlmTranslationRef);
  const llm = readNodeLlmExtension(step)?.call!;
  const status = step.status === 'Completed' ? '' : statusLabel(step.status);
  const title = llmBoxTitle(step);
  const model = modelText(t, llm);
  return (
    <>
      <span className={tp('tp-node-title')}>
        <RiSparkling2Line
          size={16}
          className={`${tp('tp-node-icon')} ${styles['tp-llm-icon']}`}
          aria-hidden
        />
        <span>{title}</span>
        {badge && (
          <span className={`${tp('tp-badge')} ${styles['tp-llm-badge']}`}>
            {badge}
          </span>
        )}
      </span>
      <span className={`${tp('tp-node-sub')} ${styles['tp-llm-model']}`}>
        {[model === title ? '' : model, status].filter(Boolean).join(' · ')}
      </span>
      <span className={tp('tp-node-sub')} data-testid="llm-stats">
        {llmStatsText(llm) || (llm.reasoning ? 'Reasoning' : '')}
      </span>
    </>
  );
}

function LlmStepNode(props: TemporalStepNodeProps) {
  const { step, selected, active, badge, now, onSelect } = props;
  const { t } = useTranslationRef(temporalLlmTranslationRef);
  const { t: temporalT } = useTranslationRef(temporalTranslationRef);
  const ext = readNodeLlmExtension(step);
  const call = ext?.call;
  const tool = ext?.tool;
  const text = call
    ? `Model call ${llmBoxTitle(step)}, ${modelText(t, call)}, ${llmStatsText(
        call,
      )}`
    : `Tool call ${toolName(step)}${
        tool?.inferred ? `, ${INFERRED_LINK_TEXT.toLowerCase()}` : ''
      }`;
  return (
    <button
      type="button"
      className={`${tp('tp-node', `tp-tone-${statusTone(step.status)}`)} ${
        styles['tp-llm-node']
      }`}
      data-llm={call ? 'call' : 'tool'}
      data-selected={selected}
      data-dashed={step.status === 'Waiting'}
      data-active={active}
      data-status={step.status}
      data-testid={`step-${step.id}`}
      aria-label={`${text}, ${statusLabel(step.status)}${
        badge ? `, attempt ${step.attempt}` : ''
      }`}
      aria-pressed={selected}
      title={text}
      onClick={() => onSelect(step.id)}
    >
      {call ? (
        <LlmLines step={step} badge={badge} />
      ) : (
        <>
          <span
            className={`${tp('tp-node-title')} ${styles['tp-llm-tool-title']}`}
          >
            <RiToolsLine
              size={14}
              className={`${tp('tp-node-icon')} ${styles['tp-llm-icon']}`}
              aria-hidden
            />
            <span>{toolName(step)}</span>
            {badge && (
              <span className={`${tp('tp-badge')} ${styles['tp-llm-badge']}`}>
                {badge}
              </span>
            )}
          </span>
          <span className={`${tp('tp-node-sub')} ${styles['tp-tool-sub']}`}>
            <span>{toolSubtitle(temporalT, step, now)}</span>
            {tool?.inferred && (
              <span
                className={styles['tp-inferred']}
                title={t('toolStep.inferred', { label: INFERRED_LINK_TEXT })}
              >
                <RiLinkM size={12} aria-hidden />
                <span className={styles['tp-visually-hidden']}>
                  {INFERRED_LINK_TEXT}
                </span>
              </span>
            )}
          </span>
        </>
      )}
    </button>
  );
}

function LlmDrawerSection(props: TemporalStepDrawerProps) {
  const { step, nodes, workflowRef, entityRef, onSelectStep } = props;
  const { t } = useTranslationRef(temporalLlmTranslationRef);
  const ext = readNodeLlmExtension(step);
  if (ext?.call) {
    return (
      <div className={tp('tp-section')}>
        <LlmPanel
          step={step}
          nodes={nodes}
          workflowRef={workflowRef}
          entityRef={entityRef}
          onSelectStep={onSelectStep}
        />
      </div>
    );
  }
  if (ext?.tool) {
    const llmOwner = ext.tool.llmNodeId
      ? nodes.find(n => n.id === ext.tool!.llmNodeId)
      : undefined;
    return (
      <div className={tp('tp-section')} data-testid="tool-of-call">
        <DefinitionList
          items={[
            ['Tool call ID', ext.tool.toolCallId],
            [
              'Link',
              ext.tool.inferred
                ? t('toolStep.inferredLink', { label: INFERRED_LINK_TEXT })
                : undefined,
            ],
            [
              'Activity type',
              ext.tool.name && ext.tool.name !== step.name
                ? step.name
                : undefined,
            ],
          ]}
        />
        {llmOwner && (
          <Button
            size="small"
            variant="secondary"
            iconStart={<RiArrowLeftLine />}
            style={{ marginTop: 6 }}
            onPress={() => onSelectStep(llmOwner.id)}
          >
            Model call {llmCallName(llmOwner)}
          </Button>
        )}
      </div>
    );
  }
  return null;
}

function LlmTimelineIcon(props: { step: WorkflowGraphNode }) {
  const ext = readNodeLlmExtension(props.step);
  if (ext?.call) {
    return (
      <RiSparkling2Line
        size={14}
        aria-label="Model call"
        className={styles['tp-llm-icon']}
        data-testid={`timeline-llm-${props.step.id}`}
      />
    );
  }
  if (ext?.tool) {
    return (
      <RiToolsLine
        size={14}
        aria-label="Tool call"
        className={styles['tp-llm-icon']}
      />
    );
  }
  return null;
}

function groupTokensText(group: WorkflowEventGroup): string {
  return tokensText(readEventGroupLlmExtension(group)?.usage);
}

/**
 * Step extension definition that renders LLM model calls, tool calls,
 * model-to-tool arrows, full prompt/response panels, timeline icons and
 * event-group token totals.
 *
 * @public
 */
export const temporalLlmStepExtension: TemporalStepExtensionDef = {
  id: LLM_EXTENSION_KEY,
  matches(step) {
    const ext = readNodeLlmExtension(step);
    return Boolean(ext?.call || ext?.tool);
  },
  nodeSize(step) {
    const ext = readNodeLlmExtension(step);
    if (ext?.call) return { width: LLM_NODE_WIDTH, height: LLM_NODE_HEIGHT };
    if (ext?.tool) return { width: TOOL_NODE_WIDTH, height: TOOL_NODE_HEIGHT };
    return undefined;
  },
  extraEdges(nodes): TemporalStepExtraEdge[] {
    const shown = new Set(nodes.map(n => n.id));
    const edges: TemporalStepExtraEdge[] = [];
    for (const node of nodes) {
      const source = readNodeLlmExtension(node)?.tool?.llmNodeId;
      if (!source || !shown.has(source)) continue;
      edges.push({
        id: `${source}->${node.id}`,
        source,
        target: node.id,
        className: 'temporal-llm-tool-edge',
      });
    }
    return edges;
  },
  renderNode: LlmStepNode,
  kindLabel(step) {
    const ext = readNodeLlmExtension(step);
    if (ext?.call) return 'Model call';
    if (ext?.tool) return 'Tool call';
    return undefined;
  },
  stepTitle(step) {
    return readNodeLlmExtension(step)?.tool ? toolName(step) : undefined;
  },
  hidesDefaultPayloads(step) {
    return Boolean(readNodeLlmExtension(step)?.call);
  },
  drawerDataAttributes(step) {
    return { 'data-llm': Boolean(readNodeLlmExtension(step)?.call) };
  },
  renderDrawerSection: LlmDrawerSection,
  timelineBarAttributes(step) {
    const ext = readNodeLlmExtension(step);
    if (ext?.call) return { 'data-llm': 'call' };
    if (ext?.tool) return { 'data-llm': 'tool' };
    return {};
  },
  renderTimelineIcon: LlmTimelineIcon,
  eventGroupColumns: [
    {
      id: 'tokens',
      title: 'Tokens',
      hasValue: groups => groups.some(g => Boolean(groupTokensText(g))),
      cellText: group => groupTokensText(group),
      cellTitle: group => {
        const calls = readEventGroupLlmExtension(group)?.llmCalls;
        return calls
          ? `${calls} model call${calls === 1 ? '' : 's'}`
          : undefined;
      },
    },
  ],
  eventGroupSummary(group) {
    return groupTokensText(group) || undefined;
  },
};
