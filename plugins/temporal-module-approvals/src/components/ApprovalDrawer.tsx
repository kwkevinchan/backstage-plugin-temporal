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
import { configApiRef, useApi } from '@backstage/core-plugin-api';
import type { JsonValue } from '@backstage/types';
import { Alert, Button, Flex, Text, TextField } from '@backstage/ui';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  type CodecDecodeContext,
  DefinitionList,
  ErrorAlert,
  Loading,
  PanelCard,
  PayloadView,
  type StepPayload,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import {
  buildDecisionArgs,
  findMessageSpec,
  formatWaitingDuration,
  type PendingApprovalItem,
} from './approvalModel';

interface SchemaFieldDef {
  name: string;
  label: string;
  required: boolean;
}

function schemaFieldsOf(
  inputSchema: Record<string, unknown> | undefined,
  userField: string | undefined,
  fixedArgKeys: Set<string>,
): SchemaFieldDef[] {
  if (!inputSchema || typeof inputSchema !== 'object') return [];
  const props = inputSchema.properties;
  if (!props || typeof props !== 'object' || Array.isArray(props)) return [];
  const requiredSet = new Set(
    Array.isArray(inputSchema.required)
      ? inputSchema.required.filter((x): x is string => typeof x === 'string')
      : [],
  );
  const fields: SchemaFieldDef[] = [];
  for (const [name, raw] of Object.entries(props)) {
    if (name === userField || fixedArgKeys.has(name)) continue;
    const def =
      raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    fields.push({
      name,
      label: typeof def.title === 'string' && def.title ? def.title : name,
      required: requiredSet.has(name),
    });
  }
  return fields;
}

/**
 * Lazy-loaded approval detail panel. Loads `summaryQuery` (or falls back to
 * the workflow's start input) only when opened, decodes encrypted payloads via
 * `@kwkevinchan/backstage-plugin-temporal/ui`'s `PayloadView`, and submits
 * Approve or Reject decisions through `temporalApiRef`.
 */
export function ApprovalDrawer(props: {
  item: PendingApprovalItem;
  userEntityRef?: string;
  onClose(): void;
  onDecided(): void;
}) {
  const { item, userEntityRef, onClose, onDecided } = props;
  const { workflow, entityInfo, approval } = item;
  const temporalApi = useApi(temporalApiRef);
  const configApi = useApi(configApiRef);
  const pagePath =
    configApi.getOptionalString('temporal.pagePath')?.replace(/\/+$/, '') ||
    '/temporal';

  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | undefined>();
  const [summaryPayload, setSummaryPayload] = useState<
    JsonValue | StepPayload | undefined
  >(undefined);
  const [summaryCodecContext, setSummaryCodecContext] =
    useState<CodecDecodeContext>({ namespace: workflow.namespace });

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<'approve' | 'reject' | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [submitSuccess, setSubmitSuccess] = useState<string | undefined>();

  const approveMessage = findMessageSpec(entityInfo?.entity, approval.approve);
  const rejectMessage = findMessageSpec(entityInfo?.entity, approval.reject);

  const fields = useMemo(() => {
    const fixedKeys = new Set<string>([
      ...Object.keys(approval.approve.args ?? {}),
      ...Object.keys(approval.reject.args ?? {}),
    ]);
    const approveFields = schemaFieldsOf(
      approveMessage?.inputSchema as Record<string, unknown> | undefined,
      approveMessage?.userField,
      fixedKeys,
    );
    const rejectFields = schemaFieldsOf(
      rejectMessage?.inputSchema as Record<string, unknown> | undefined,
      rejectMessage?.userField,
      fixedKeys,
    );
    const merged = new Map<string, SchemaFieldDef>();
    for (const f of [...approveFields, ...rejectFields]) {
      if (!merged.has(f.name)) merged.set(f.name, f);
    }
    if (merged.size === 0) {
      merged.set('comment', {
        name: 'comment',
        label: 'Comment / Reason',
        required: false,
      });
    }
    return [...merged.values()];
  }, [
    approveMessage,
    rejectMessage,
    approval.approve.args,
    approval.reject.args,
  ]);

  useEffect(() => {
    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(undefined);
    setSummaryPayload(undefined);
    setSubmitError(undefined);
    setSubmitSuccess(undefined);
    setFormValues({});

    const ref = {
      namespace: workflow.namespace,
      workflowId: workflow.workflowId,
      runId: workflow.runId,
    };
    const entityRef = entityInfo?.entityRef ?? workflow.entityRef;

    const loadSummary = async () => {
      try {
        if (approval.summaryQuery) {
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
    approval.summaryQuery,
  ]);

  const submitDecision = async (decision: 'approve' | 'reject') => {
    const action = decision === 'approve' ? approval.approve : approval.reject;
    const messageSpec = decision === 'approve' ? approveMessage : rejectMessage;
    const args = buildDecisionArgs({
      action,
      formValues,
      messageSpec,
      userEntityRef,
    });
    const ref = {
      namespace: workflow.namespace,
      workflowId: workflow.workflowId,
      runId: workflow.runId,
    };
    const entityRef = entityInfo?.entityRef ?? workflow.entityRef;

    setSubmitting(decision);
    setSubmitError(undefined);
    setSubmitSuccess(undefined);
    try {
      if (action.kind === 'update') {
        await temporalApi.updateWorkflow(
          ref,
          { name: action.name, args },
          { entityRef },
        );
      } else {
        await temporalApi.signalWorkflow(
          ref,
          { name: action.name, args },
          { entityRef },
        );
      }
      setSubmitSuccess(
        decision === 'approve' ? 'Approval sent.' : 'Rejection sent.',
      );
      onDecided();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(null);
    }
  };

  const detailUrl = `${pagePath}/namespaces/${encodeURIComponent(
    workflow.namespace,
  )}/workflows/${encodeURIComponent(
    workflow.workflowId,
  )}/runs/${encodeURIComponent(workflow.runId)}`;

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

        <Flex direction="column" gap="2">
          <Text as="h4" variant="title-x-small">
            Decision details
          </Text>
          {fields.map(field => (
            <TextField
              key={field.name}
              label={field.label}
              value={formValues[field.name] ?? ''}
              onChange={value =>
                setFormValues(prev => ({ ...prev, [field.name]: value }))
              }
            />
          ))}
        </Flex>

        {submitError && <ErrorAlert error={new Error(submitError)} />}
        {submitSuccess && <Alert status="success" icon title={submitSuccess} />}

        <Flex gap="2" align="center">
          <Button
            variant="primary"
            isPending={submitting === 'approve'}
            isDisabled={submitting !== null}
            onPress={() => void submitDecision('approve')}
          >
            Approve
          </Button>
          <Button
            variant="secondary"
            isPending={submitting === 'reject'}
            isDisabled={submitting !== null}
            onPress={() => void submitDecision('reject')}
          >
            Reject
          </Button>
          <Link to={detailUrl}>View full workflow graph</Link>
        </Flex>
      </Flex>
    </PanelCard>
  );
}
