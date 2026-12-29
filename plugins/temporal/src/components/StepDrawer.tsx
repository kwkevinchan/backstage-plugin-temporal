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

import type { ReactNode } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import type {
  WorkflowGraphNode,
  WorkflowRef,
  WorkflowRunRef,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { ButtonIcon, Flex, Link, Text } from '@backstage/ui';
import { RiCloseLine } from '@remixicon/react';
import type { TemporalStepExtensionDef } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import { waitingText } from './backendText';
import { DefinitionList } from './DefinitionList';
import { FailureView } from './FailureView';
import { deadlineText, formatDuration, formatTime } from './format';
import { JsonView, PayloadView } from './PayloadView';
import {
  useResolvedStepStatus,
  useStepExtensions,
} from './StepExtensionsContext';
import { kindLabel } from './steps';
import { WorkflowStatusLabel } from './WorkflowStatusLabel';
import { tp } from './styles';
import { temporalTranslationRef } from '../translation';

function Section(props: {
  title: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section className={tp('tp-section')} data-testid={props.testId}>
      <Text as="h4" variant="title-x-small" style={{ margin: '0 0 6px' }}>
        {props.title}
      </Text>
      {props.children}
    </section>
  );
}

export interface StepDrawerProps {
  step: WorkflowGraphNode;
  /** Link to the details page of another run (child, next run). */
  workflowHref(ref: WorkflowRef): string;
  onClose(): void;
  /** Every step of the run, for extensions that link steps together. */
  nodes: WorkflowGraphNode[];
  /** The run, for extensions that fetch step-level details. */
  workflowRef: WorkflowRunRef;
  entityRef?: string;
  /** Selects another step. */
  onSelectStep(id: string): void;
  /** Optional override for step extensions (defaults to context). */
  stepExtensions?: TemporalStepExtensionDef[];
}

/**
 * Details of one step next to the graph: input, output, error, attempts
 * and the events it was built from.
 */
export function StepDrawer(props: StepDrawerProps) {
  const { step, workflowHref, onClose } = props;
  const { t } = useTranslationRef(temporalTranslationRef);
  const stepExtensions = useStepExtensions(props.stepExtensions);
  const resolvedStatus = useResolvedStepStatus(step, props.stepExtensions);
  const matching = stepExtensions.filter(ext => ext.matches(step));
  const duration =
    step.startTime && step.startTime !== step.endTime
      ? formatDuration(step.startTime, step.endTime)
      : '';
  const attempt = step.attempt
    ? `${step.attempt}${
        step.maximumAttempts ? ` of ${step.maximumAttempts}` : ''
      }`
    : undefined;
  const linked = step.workflow;
  const hasInput = step.input !== undefined;
  const hasResult = step.result !== undefined;
  const hidesPayloads = matching.some(ext => ext.hidesDefaultPayloads?.(step));
  const showsPayloads =
    !['waiting', 'cancelRequest'].includes(step.kind) && !hidesPayloads;
  const kindText =
    matching.map(ext => ext.kindLabel?.(step)).find(Boolean) ??
    kindLabel(step.kind);
  const titleText =
    matching.map(ext => ext.stepTitle?.(step)).find(Boolean) ?? step.name;
  const dataAttrs = Object.assign(
    {},
    ...matching.map(ext => ext.drawerDataAttributes?.(step) ?? {}),
  );

  return (
    <aside
      className={tp('tp-drawer')}
      aria-label={`Step ${step.name}`}
      data-testid="step-drawer"
      {...dataAttrs}
    >
      <Flex align="start" justify="between" gap="2">
        <div style={{ minWidth: 0 }}>
          <Text as="p" variant="body-x-small" color="secondary">
            {kindText}
          </Text>
          <Text
            as="h3"
            variant="title-small"
            style={{ margin: 0, wordBreak: 'break-word' }}
          >
            {titleText}
          </Text>
          <div style={{ marginTop: 4 }}>
            <WorkflowStatusLabel
              status={step.status}
              tone={resolvedStatus.toneOverride}
              label={resolvedStatus.labelOverride}
            />
          </div>
        </div>
        <ButtonIcon
          aria-label="Close step details"
          variant="tertiary"
          icon={<RiCloseLine />}
          onPress={onClose}
        />
      </Flex>

      <div className={tp('tp-section')}>
        <DefinitionList
          items={[
            ['Summary', step.summary],
            ['Waiting for', waitingText(t, step)],
            [
              step.deadline?.kind === 'timeout' ? 'Times out' : 'Fires',
              step.deadline && step.endTime === undefined
                ? `${formatTime(step.deadline.time)} (${deadlineText(
                    t,
                    step.deadline,
                  )})`
                : undefined,
            ],
            ['ID', step.stepId],
            ['Started', formatTime(step.startTime)],
            [
              'Ended',
              step.endTime !== step.startTime ? formatTime(step.endTime) : '',
            ],
            ['Duration', duration],
            ['Attempt', attempt],
            [
              step.kind === 'workflowClosed' ? 'Next run' : 'Workflow',
              linked ? (
                <Link href={workflowHref(linked)}>
                  {linked.workflowId}
                  {step.kind === 'workflowClosed' && linked.runId
                    ? ` (${linked.runId})`
                    : ''}
                </Link>
              ) : undefined,
            ],
          ]}
        />
      </div>

      {matching.map(ext => {
        if (!ext.renderDrawerSection) return null;
        const DrawerSection = ext.renderDrawerSection;
        return (
          <DrawerSection
            key={`${ext.id}:${props.workflowRef?.runId ?? ''}:${step.id}`}
            step={step}
            nodes={props.nodes}
            workflowRef={props.workflowRef}
            entityRef={props.entityRef}
            onSelectStep={props.onSelectStep}
          />
        );
      })}

      {step.failure && (
        <Section title="Error" testId="step-error">
          <FailureView failure={step.failure} />
        </Section>
      )}

      {showsPayloads && (hasInput || !hasResult) && (
        <Section title="Input" testId="step-input">
          <PayloadView
            payload={step.input}
            open
            codecContext={{
              namespace: props.workflowRef.namespace,
              workflowRef: props.workflowRef,
              entityRef: props.entityRef,
              eventId: step.events[0]?.eventId,
              field: 'input',
            }}
          />
        </Section>
      )}
      {showsPayloads && (hasResult || step.kind === 'activity') && (
        <Section title="Output" testId="step-output">
          <PayloadView
            payload={step.result}
            open
            codecContext={{
              namespace: props.workflowRef.namespace,
              workflowRef: props.workflowRef,
              entityRef: props.entityRef,
              eventId: step.events[step.events.length - 1]?.eventId,
              field: 'result',
            }}
          />
        </Section>
      )}

      {step.attempts && step.attempts.length > 0 && (
        <Section title="Attempts" testId="step-attempts">
          {step.attempts.map(a => (
            <div key={a.attempt} className={tp('tp-section')}>
              <Flex align="center" gap="2">
                <Text variant="body-small" weight="bold">
                  Attempt {a.attempt}
                </Text>
                <WorkflowStatusLabel status={a.status} />
                {a.startedTime && (
                  <Text variant="body-x-small" color="secondary">
                    {formatTime(a.startedTime)}
                  </Text>
                )}
              </Flex>
              {a.failure && !(a.attempt === step.attempt && step.failure) && (
                <FailureView failure={a.failure} />
              )}
            </div>
          ))}
          {step.attempt && step.attempt > step.attempts.length && (
            <Text as="p" variant="body-x-small" color="secondary">
              {t('stepDrawer.attemptsKept')}
            </Text>
          )}
        </Section>
      )}

      {step.details && Object.keys(step.details).length > 0 && (
        <Section title="Details">
          <JsonView value={step.details} />
        </Section>
      )}

      {step.events.length > 0 && (
        <Section title="Events" testId="step-events">
          <DefinitionList
            items={step.events.map(e => [
              `#${e.eventId}`,
              <>
                {e.eventType}{' '}
                <Text as="span" variant="body-x-small" color="secondary">
                  {formatTime(e.eventTime)}
                </Text>
              </>,
            ])}
          />
        </Section>
      )}
    </aside>
  );
}
