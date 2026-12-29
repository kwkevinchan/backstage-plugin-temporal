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
import {
  configApiRef,
  useApi,
  useApiHolder,
  useRouteRef,
} from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { Flex, Text } from '@backstage/ui';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  TEMPORAL_WORKFLOW_KIND,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { LIST_PAGE_SIZE } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  ErrorAlert,
  Loading,
  PanelCard,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import { temporalApprovalsRouteRef } from '../routes';
import {
  buildApprovalEntityIndex,
  collectNamespaceSearchAttributes,
  formatWaitingDuration,
  listApprovalCandidates,
  matchApprovalItemsByAttribute,
  type PendingApprovalItem,
} from './approvalModel';
import { temporalApprovalsTranslationRef } from '../translation';

function useApprovalsPageHref(fallback: string): string {
  try {
    const link = useRouteRef(temporalApprovalsRouteRef);
    return link();
  } catch {
    return fallback;
  }
}

/**
 * Lightweight card displaying the number of pending Temporal approvals and
 * the most recent waiting runs, with a direct link to the approvals page.
 *
 * @public
 */
export function TemporalPendingApprovalsCard(props: {
  namespace?: string;
  searchAttribute?: string;
  approvalsPath?: string;
}) {
  const temporalApi = useApi(temporalApiRef);
  const { t } = useTranslationRef(temporalApprovalsTranslationRef);
  const configApi = useApi(configApiRef);
  const apiHolder = useApiHolder();
  const catalogApi = apiHolder.get(catalogApiRef);

  const defaultNamespace =
    configApi.getOptionalString('temporal.connection.defaultNamespace') ||
    'default';
  const namespace = props.namespace || defaultNamespace;
  const fallbackAttr =
    props.searchAttribute || DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
  const approvalsHref = useApprovalsPageHref(
    props.approvalsPath || '/temporal-approvals',
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>();
  const [items, setItems] = useState<PendingApprovalItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [failedAttributes, setFailedAttributes] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(undefined);

    const run = async () => {
      try {
        const entities = catalogApi
          ? (
              await catalogApi.getEntities({
                filter: { kind: TEMPORAL_WORKFLOW_KIND },
              })
            ).items
          : [];
        const entityIndex = buildApprovalEntityIndex(
          entities,
          defaultNamespace,
        );
        const attrs = collectNamespaceSearchAttributes(
          entityIndex,
          namespace,
          fallbackAttr,
        );
        const { listings, failures } = await listApprovalCandidates(
          attrs,
          attr =>
            temporalApi.listWorkflows({
              namespace,
              status: 'Running',
              searchAttribute: attr,
              pageSize: LIST_PAGE_SIZE.max,
            }),
        );
        if (cancelled) return;
        setFailedAttributes(failures.map(f => f.searchAttribute));
        setItems(matchApprovalItemsByAttribute(listings, entityIndex));
        setTruncated(listings.some(r => r.hasMore));
      } catch (err) {
        if (!cancelled) {
          setFailedAttributes([]);
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [temporalApi, catalogApi, namespace, defaultNamespace, fallbackAttr]);

  return (
    <PanelCard
      title="Pending Temporal approvals"
      subtitle={
        truncated ? `${LIST_PAGE_SIZE.max}+ waiting` : `${items.length} waiting`
      }
      actions={<Link to={approvalsHref}>View all approvals</Link>}
    >
      {loading && <Loading />}
      {error && <ErrorAlert error={error} />}
      {!loading && !error && failedAttributes.length > 0 && (
        <Text as="p" variant="body-small" color="secondary">
          {t('pendingApprovalsCard.attributesError', {
            attributes: failedAttributes.join(', '),
          })}
        </Text>
      )}
      {!loading && !error && items.length === 0 && (
        <Text as="p" variant="body-small" color="secondary">
          {t('pendingApprovalsCard.empty', { namespace })}
        </Text>
      )}
      {!loading && !error && items.length > 0 && (
        <Flex direction="column" gap="2">
          {items.slice(0, 3).map(({ workflow }) => (
            <Flex
              key={`${workflow.workflowId}:${workflow.runId}`}
              justify="between"
              align="center"
            >
              <Text as="span" variant="body-small" weight="bold">
                {workflow.workflowId}
              </Text>
              <Text as="span" variant="body-x-small" color="secondary">
                {`${workflow.workflowType} · ${formatWaitingDuration(
                  workflow.startTime,
                )}`}
              </Text>
            </Flex>
          ))}
        </Flex>
      )}
    </PanelCard>
  );
}
