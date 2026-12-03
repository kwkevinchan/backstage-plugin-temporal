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

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { configApiRef, useApi } from '@backstage/core-plugin-api';
import { Flex, Text } from '@backstage/ui';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  type WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  ErrorAlert,
  Loading,
  PanelCard,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import { formatWaitingDuration } from './approvalModel';

/**
 * Lightweight card displaying the number of pending Temporal approvals and
 * the most recent waiting runs, with a direct link to `/temporal-approvals`.
 *
 * @public
 */
export function TemporalPendingApprovalsCard(props: {
  namespace?: string;
  searchAttribute?: string;
  approvalsPath?: string;
}) {
  const temporalApi = useApi(temporalApiRef);
  const configApi = useApi(configApiRef);
  const namespace =
    props.namespace ||
    configApi.getOptionalString('temporal.connection.defaultNamespace') ||
    'default';
  const searchAttribute =
    props.searchAttribute || DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
  const approvalsPath = props.approvalsPath || '/temporal-approvals';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>();
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(undefined);
    temporalApi
      .listWorkflows({
        namespace,
        status: 'Running',
        searchAttribute,
      })
      .then(res => {
        if (!cancelled) {
          setWorkflows(res.items);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [temporalApi, namespace, searchAttribute]);

  return (
    <PanelCard
      title="Pending Temporal approvals"
      subtitle={`${workflows.length} waiting`}
      actions={<Link to={approvalsPath}>View all approvals</Link>}
    >
      {loading && <Loading />}
      {error && <ErrorAlert error={error} />}
      {!loading && !error && workflows.length === 0 && (
        <Text as="p" variant="body-small" color="secondary">
          No pending approvals in {namespace}.
        </Text>
      )}
      {!loading && !error && workflows.length > 0 && (
        <Flex direction="column" gap="2">
          {workflows.slice(0, 3).map(wf => (
            <Flex
              key={`${wf.workflowId}:${wf.runId}`}
              justify="between"
              align="center"
            >
              <Text as="span" variant="body-small" weight="bold">
                {wf.workflowId}
              </Text>
              <Text as="span" variant="body-x-small" color="secondary">
                {`${wf.workflowType} · ${formatWaitingDuration(wf.startTime)}`}
              </Text>
            </Flex>
          ))}
        </Flex>
      )}
    </PanelCard>
  );
}
