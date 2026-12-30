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

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  alertApiRef,
  configApiRef,
  useApi,
  useApiHolder,
  useRouteRef,
} from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import type { JsonValue } from '@backstage/types';
import { Alert, Button, Flex, Text } from '@backstage/ui';
import { temporalPlugin } from '@kwkevinchan/backstage-plugin-temporal';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  type CodecDecodeContext,
  DefinitionList,
  ErrorAlert,
  Loading,
  PanelCard,
  PayloadView,
  SchemaArgsField,
  type StepPayload,
  workflowLink,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import {
  buildDecisionArgs,
  findMessageSpec,
  formatWaitingDuration,
  type PendingApprovalItem,
  resolveItemApprovers,
  toApprovalMessageDefinition,
} from './approvalModel';
import { temporalApprovalsTranslationRef } from '../translation';

function useTemporalRootPath(): string {
  try {
    const rootRoute = useRouteRef(temporalPlugin.routes.root);
    return rootRoute().replace(/\/+$/, '');
  } catch {
    return '/temporal';
  }
}

/**
 * Lazy-loaded approval detail panel. Loads `summaryQuery` (or falls back to
 * the workflow's start input) only when opened, decodes encrypted payloads via
 * `@kwkevinchan/backstage-plugin-temporal/ui`'s `PayloadView`, and submits
 * Approve or Reject decisions using `SchemaArgsField` when `spec.approval` is
 * configured.
 */
export function ApprovalDrawer(props: {
  item: PendingApprovalItem;
  userEntityRef?: string;
  onClose(): void;
  onDecided(runId: string): void;
}) {
  const { item, userEntityRef, onClose, onDecided } = props;
  const { workflow, entityInfo, approval } = item;
  const temporalApi = useApi(temporalApiRef);
  const { t } = useTranslationRef(temporalApprovalsTranslationRef);
  const configApi = useApi(configApiRef);
  const apiHolder = useApiHolder();
  const alertApi = apiHolder.get(alertApiRef);
  const temporalRootPath = useTemporalRootPath();
  const controlsEnabled =
    configApi.getOptionalBoolean('temporal.control.enabled') !== false;

  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | undefined>();
  const [summaryPayload, setSummaryPayload] = useState<
    JsonValue | StepPayload | undefined
  >(undefined);
  const [summaryCodecContext, setSummaryCodecContext] =
    useState<CodecDecodeContext>({ namespace: workflow.namespace });

  const [decisionMode, setDecisionMode] = useState<'approve' | 'reject'>(
    'approve',
  );
  const [parsedArgs, setParsedArgs] = useState<
    { args: JsonValue[] } | { error: string }
  >({ args: [] });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | undefined>();

  const isSingleAction = Boolean(approval?.approve && !approval?.reject);
  const activeAction = isSingleAction
    ? approval?.approve
    : approval?.[decisionMode];
  const activeMessageSpec = activeAction
    ? findMessageSpec(entityInfo?.entity, activeAction)
    : undefined;
  const activeMessageDefinition = useMemo(
    () =>
      activeAction
        ? toApprovalMessageDefinition(activeAction, activeMessageSpec)
        : undefined,
    [activeAction, activeMessageSpec],
  );

  useEffect(() => {
    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(undefined);
    setSummaryPayload(undefined);
    setSubmitError(undefined);
    setDecisionMode('approve');
    setParsedArgs({ args: [] });

    const ref = {
      namespace: workflow.namespace,
      workflowId: workflow.workflowId,
      runId: workflow.runId,
    };
    const entityRef = entityInfo?.entityRef ?? workflow.entityRef;

    const loadSummary = async () => {
      try {
        if (approval?.summaryQuery) {
          const res = await temporalApi.queryWorkflow(
            ref,
            { name: approval.summaryQuery, args: [] },
            { entityRef },
          );
          if (cancelled) return;
          setSummaryCodecContext({ namespace: workflow.namespace });
          setSummaryPayload(res.result);
        } else {
          const graph = await temporalApi.getWorkflowGraph(ref, { entityRef });
          if (cancelled) return;
          const startNode =
            graph.nodes.find(n => n.kind === 'workflowStarted') ??
            graph.nodes[0];
          setSummaryCodecContext({
            namespace: workflow.namespace,
            workflowRef: ref,
            entityRef,
            eventId: startNode?.events[0]?.eventId,
            field: 'input',
          });
          setSummaryPayload(startNode?.input);
        }
      } catch (err) {
        if (!cancelled) {
          setSummaryError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    };

    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [
    temporalApi,
    workflow.namespace,
    workflow.workflowId,
    workflow.runId,
    workflow.entityRef,
    entityInfo?.entityRef,
    approval?.summaryQuery,
  ]);

  const sentText = (workflowId: string): string => {
    const label = isSingleAction
      ? approval?.approve.label
      : approval?.[decisionMode]?.label;
    if (label) return t('approvalDrawer.sent', { label, workflowId });
    if (isSingleAction) return t('approvalDrawer.sentResponse', { workflowId });
    return decisionMode === 'approve'
      ? t('approvalDrawer.sentApproval', { workflowId })
      : t('approvalDrawer.sentRejection', { workflowId });
  };

  const submitDecision = async () => {
    if (!activeAction || 'error' in parsedArgs) return;
    const args = buildDecisionArgs({
      action: activeAction,
      formArgs: parsedArgs.args,
      messageSpec: activeMessageSpec,
      userEntityRef,
    });
    const ref = {
      namespace: workflow.namespace,
      workflowId: workflow.workflowId,
      runId: workflow.runId,
    };
    const entityRef = entityInfo?.entityRef ?? workflow.entityRef;

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      if (activeAction.kind === 'update') {
        await temporalApi.updateWorkflow(
          ref,
          { name: activeAction.name, args },
          { entityRef },
        );
      } else {
        await temporalApi.signalWorkflow(
          ref,
          { name: activeAction.name, args },
          { entityRef },
        );
      }
      alertApi?.post({
        message: sentText(workflow.workflowId),
        severity: 'success',
        display: 'transient',
      });
      onDecided(workflow.runId);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const detailUrl = `${temporalRootPath}/${workflowLink({
    namespace: workflow.namespace,
    workflowId: workflow.workflowId,
    runId: workflow.runId,
  })}`;

  const approvers = resolveItemApprovers(item);
  const approveButtonLabel = approval?.approve.label || 'Approve';
  const rejectButtonLabel = approval?.reject?.label || 'Reject';
  const dualSubmitLabel =
    decisionMode === 'approve'
      ? `Confirm ${approveButtonLabel}`
      : `Confirm ${rejectButtonLabel}`;
  const submitButtonLabel = isSingleAction
    ? approval?.approve.label || 'Submit'
    : dualSubmitLabel;

  return (
    <PanelCard
      title={entityInfo?.title ?? workflow.workflowType}
      subtitle={workflow.workflowId}
      actions={
        <Button variant="secondary" size="small" onPress={onClose}>
          Close
        </Button>
      }
    >
      <Flex direction="column" gap="4" data-testid="approval-drawer">
        <DefinitionList
          items={[
            ['Workflow type', workflow.workflowType],
            ['Namespace', workflow.namespace],
            ['Initiator', workflow.initiator ?? '—'],
            ['Approvers', approvers.length > 0 ? approvers.join(', ') : '—'],
            ['Waiting', formatWaitingDuration(workflow.startTime)],
          ]}
        />

        <div>
          <Text as="h4" variant="title-x-small">
            Request summary
          </Text>
          {summaryLoading && <Loading />}
          {summaryError && <ErrorAlert error={new Error(summaryError)} />}
          {!summaryLoading && !summaryError && (
            <PayloadView
              payload={summaryPayload}
              open
              codecContext={summaryCodecContext}
            />
          )}
        </div>

        {!approval && (
          <Alert
            status={item.ambiguous ? 'warning' : 'info'}
            icon
            title={
              item.ambiguous
                ? t('approvalDrawer.ambiguous')
                : t('approvalDrawer.notConfigured')
            }
          />
        )}

        {approval && !controlsEnabled && (
          <Alert
            status="info"
            icon
            title={t('approvalDrawer.controlsDisabled')}
          />
        )}

        {approval && controlsEnabled && activeAction && (
          <Flex direction="column" gap="3">
            {!isSingleAction && (
              <Flex gap="2">
                <Button
                  variant={decisionMode === 'approve' ? 'primary' : 'secondary'}
                  size="small"
                  onPress={() => setDecisionMode('approve')}
                >
                  {approveButtonLabel}
                </Button>
                <Button
                  variant={decisionMode === 'reject' ? 'primary' : 'secondary'}
                  size="small"
                  onPress={() => setDecisionMode('reject')}
                >
                  {rejectButtonLabel}
                </Button>
              </Flex>
            )}

            <Text as="p" variant="body-x-small" color="secondary">
              {t('approvalDrawer.sends', {
                kind: activeAction.kind,
                name: activeAction.name,
                entityRef: entityInfo?.entityRef ?? '—',
                args: activeAction.args
                  ? JSON.stringify(activeAction.args)
                  : '—',
              })}
            </Text>

            <SchemaArgsField
              key={`${workflow.runId}:${
                isSingleAction ? 'single' : decisionMode
              }:${activeAction.name}`}
              messageDefinition={activeMessageDefinition}
              userEntityRef={userEntityRef}
              onChange={setParsedArgs}
            />

            {submitError && <ErrorAlert error={new Error(submitError)} />}

            <Flex gap="2" align="center">
              <Button
                variant="primary"
                isPending={submitting}
                isDisabled={submitting || 'error' in parsedArgs}
                onPress={() => void submitDecision()}
              >
                {submitButtonLabel}
              </Button>
            </Flex>
          </Flex>
        )}

        <div>
          <Link to={detailUrl}>View full workflow graph</Link>
        </div>
      </Flex>
    </PanelCard>
  );
}
