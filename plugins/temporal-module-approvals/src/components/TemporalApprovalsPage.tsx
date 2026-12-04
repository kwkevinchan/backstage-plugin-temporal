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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  configApiRef,
  identityApiRef,
  useApi,
} from '@backstage/core-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import {
  Alert,
  Button,
  Container,
  Flex,
  HeaderPage,
  SearchField,
  Select,
  Text,
} from '@backstage/ui';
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
import { ApprovalDrawer } from './ApprovalDrawer';
import {
  type ApprovalFilterTab,
  buildApprovalEntityIndex,
  type ApprovalAttributeFailure,
  collectNamespaceSearchAttributes,
  describeAttributeFailures,
  filterPendingApprovals,
  formatWaitingDuration,
  isAwaitingMyApproval,
  isInitiatedByUser,
  listApprovalCandidates,
  matchApprovalItemsByAttribute,
  type PendingApprovalItem,
  resolveItemApprovers,
} from './approvalModel';

/**
 * Approvals page content without its own `<HeaderPage>`, for the New Frontend
 * System (where the app shell provides the page header).
 */
export function TemporalApprovalsContent(props: { searchAttribute?: string }) {
  const defaultSearchAttribute =
    props.searchAttribute || DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
  const temporalApi = useApi(temporalApiRef);
  const catalogApi = useApi(catalogApiRef);
  const identityApi = useApi(identityApiRef);
  const configApi = useApi(configApiRef);

  const defaultNamespace =
    configApi.getOptionalString('temporal.connection.defaultNamespace') ||
    'default';
  const namespaces = useMemo(() => {
    const configured =
      configApi.getOptionalStringArray('temporal.connection.namespaces') ?? [];
    return [...new Set([defaultNamespace, ...configured])];
  }, [configApi, defaultNamespace]);

  const [namespace, setNamespace] = useState(defaultNamespace);
  const [tab, setTab] = useState<ApprovalFilterTab>('all');
  const [search, setSearch] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | undefined>();
  const [items, setItems] = useState<PendingApprovalItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [failedAttributes, setFailedAttributes] = useState<
    ApprovalAttributeFailure[]
  >([]);
  // Only the latest load may update state, so a slow response for a previous
  // namespace cannot overwrite the current one.
  const latestRequest = useRef(0);
  const [selectedRunId, setSelectedRunId] = useState<string | undefined>();
  const [submittedRunIds, setSubmittedRunIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [identity, setIdentity] = useState<{
    userEntityRef?: string;
    ownershipEntityRefs: string[];
  }>({ ownershipEntityRefs: [] });

  useEffect(() => {
    let cancelled = false;
    identityApi
      .getBackstageIdentity()
      .then(id => {
        if (!cancelled) {
          setIdentity({
            userEntityRef: id.userEntityRef,
            ownershipEntityRefs: id.ownershipEntityRefs ?? [],
          });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [identityApi]);

  const load = useCallback(
    async (isRefresh = false) => {
      const requestId = ++latestRequest.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setInitialLoading(true);
      }
      setError(undefined);
      try {
        // 1. Fetch all TemporalWorkflow entities once to collect namespace search attributes.
        const entitiesRes = await catalogApi.getEntities({
          filter: { kind: TEMPORAL_WORKFLOW_KIND },
        });
        const entityIndex = buildApprovalEntityIndex(
          entitiesRes.items,
          defaultNamespace,
        );
        const searchAttributes = collectNamespaceSearchAttributes(
          entityIndex,
          namespace,
          defaultSearchAttribute,
        );
        // 2. Fetch running workflows per distinct search attribute (O(distinct attributes), 0 N+1).
        const { listings, failures } = await listApprovalCandidates(
          searchAttributes,
          attr =>
            temporalApi.listWorkflows({
              namespace,
              status: 'Running',
              searchAttribute: attr,
              pageSize: LIST_PAGE_SIZE.max,
            }),
        );
        if (requestId !== latestRequest.current) return;
        setFailedAttributes(failures);
        const matched = matchApprovalItemsByAttribute(listings, entityIndex);
        setItems(matched);
        setTruncated(listings.some(r => r.hasMore));
        // Drop run IDs from submittedRunIds once Visibility no longer returns them.
        const activeRuns = new Set(matched.map(m => m.workflow.runId));
        setSubmittedRunIds(prev => {
          if (prev.size === 0) return prev;
          const next = new Set<string>();
          for (const id of prev) {
            if (activeRuns.has(id)) next.add(id);
          }
          return next;
        });
      } catch (err) {
        if (requestId !== latestRequest.current) return;
        setFailedAttributes([]);
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (requestId === latestRequest.current) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      temporalApi,
      catalogApi,
      namespace,
      defaultNamespace,
      defaultSearchAttribute,
    ],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const activeItems = useMemo(
    () => items.filter(i => !submittedRunIds.has(i.workflow.runId)),
    [items, submittedRunIds],
  );

  const counts = useMemo(
    () => ({
      all: activeItems.length,
      awaiting: activeItems.filter(i =>
        isAwaitingMyApproval(i, identity.ownershipEntityRefs),
      ).length,
      initiated: activeItems.filter(i =>
        isInitiatedByUser(i, identity.userEntityRef),
      ).length,
    }),
    [activeItems, identity.ownershipEntityRefs, identity.userEntityRef],
  );

  const visibleItems = useMemo(
    () =>
      filterPendingApprovals(activeItems, {
        tab,
        search,
        userEntityRef: identity.userEntityRef,
        ownershipEntityRefs: identity.ownershipEntityRefs,
      }),
    [
      activeItems,
      tab,
      search,
      identity.userEntityRef,
      identity.ownershipEntityRefs,
    ],
  );

  const selectedItem = useMemo(
    () => activeItems.find(i => i.workflow.runId === selectedRunId),
    [activeItems, selectedRunId],
  );

  return (
    <Container my="4">
      <Flex direction="column" gap="4">
        <Flex
          justify="between"
          align="center"
          gap="3"
          style={{ flexWrap: 'wrap' }}
        >
          <Flex align="center" gap="2">
            <Text as="span" variant="body-small" weight="bold">
              {`${activeItems.length} pending`}
            </Text>
            {namespaces.length > 1 && (
              <Select
                label="Namespace"
                selectedKey={namespace}
                onSelectionChange={key => key && setNamespace(String(key))}
                options={namespaces.map(ns => ({ value: ns, label: ns }))}
              />
            )}
          </Flex>
          <Button
            variant="secondary"
            isPending={refreshing}
            onPress={() => void load(true)}
          >
            Refresh
          </Button>
        </Flex>

        <Flex
          justify="between"
          align="center"
          gap="3"
          style={{ flexWrap: 'wrap' }}
        >
          <Flex gap="2" style={{ flexWrap: 'wrap' }}>
            <Button
              variant={tab === 'all' ? 'primary' : 'secondary'}
              size="small"
              onPress={() => setTab('all')}
            >
              {`All pending (${counts.all})`}
            </Button>
            <Button
              variant={tab === 'awaiting' ? 'primary' : 'secondary'}
              size="small"
              onPress={() => setTab('awaiting')}
            >
              {`Awaiting my approval (${counts.awaiting})`}
            </Button>
            <Button
              variant={tab === 'initiated' ? 'primary' : 'secondary'}
              size="small"
              onPress={() => setTab('initiated')}
            >
              {`Initiated by me (${counts.initiated})`}
            </Button>
          </Flex>
          <SearchField
            aria-label="Search approvals"
            placeholder="Search workflow ID, type, initiator, or approver"
            value={search}
            onChange={setSearch}
          />
        </Flex>

        {failedAttributes.length > 0 && (
          <Alert
            status="warning"
            icon
            title="Some approval search attributes could not be listed."
            description={describeAttributeFailures(failedAttributes)}
          />
        )}

        {truncated && (
          <Alert
            status="info"
            icon
            title={`Showing only the first ${LIST_PAGE_SIZE.max} pending workflows.`}
          />
        )}

        {initialLoading && <Loading />}
        {error && <ErrorAlert error={error} />}

        {!initialLoading && !error && (
          <div
            style={{
              display: 'grid',
              gap: 16,
              gridTemplateColumns: selectedItem
                ? 'minmax(0, 1fr) minmax(360px, 460px)'
                : 'minmax(0, 1fr)',
              alignItems: 'start',
            }}
          >
            <PanelCard title="Pending approvals">
              {visibleItems.length === 0 ? (
                <Text as="p" variant="body-small" color="secondary">
                  No workflows are waiting for approval.
                </Text>
              ) : (
                <Flex direction="column" gap="2">
                  {visibleItems.map(item => {
                    const approvers = resolveItemApprovers(item);
                    return (
                      <div
                        key={`${item.workflow.workflowId}:${item.workflow.runId}`}
                        data-testid={`approval-row-${item.workflow.workflowId}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          padding: '10px 12px',
                          borderRadius: 6,
                          border:
                            selectedRunId === item.workflow.runId
                              ? '1px solid var(--bui-border-strong, #666)'
                              : '1px solid var(--bui-border, #ddd)',
                        }}
                      >
                        <Flex direction="column" gap="1">
                          <Text as="span" variant="body-medium" weight="bold">
                            {item.entityInfo?.title ??
                              item.workflow.workflowType}
                          </Text>
                          <Text
                            as="span"
                            variant="body-x-small"
                            color="secondary"
                          >
                            {`${item.workflow.workflowId} · ${
                              item.workflow.workflowType
                            } · Initiator: ${
                              item.workflow.initiator ?? 'unknown'
                            }${
                              approvers.length > 0
                                ? ` · Approvers: ${approvers.join(', ')}`
                                : ''
                            } · Waiting: ${formatWaitingDuration(
                              item.workflow.startTime,
                            )}`}
                          </Text>
                        </Flex>
                        <Button
                          variant="secondary"
                          size="small"
                          onPress={() => setSelectedRunId(item.workflow.runId)}
                        >
                          Review
                        </Button>
                      </div>
                    );
                  })}
                </Flex>
              )}
            </PanelCard>

            {selectedItem && (
              <ApprovalDrawer
                item={selectedItem}
                userEntityRef={identity.userEntityRef}
                onClose={() => setSelectedRunId(undefined)}
                onDecided={runId => {
                  setSubmittedRunIds(prev => new Set(prev).add(runId));
                  setSelectedRunId(undefined);
                  void load(true);
                }}
              />
            )}
          </div>
        )}
      </Flex>
    </Container>
  );
}

/**
 * Standalone `/temporal-approvals` page with its own `<HeaderPage>`, for the
 * Legacy Frontend System.
 *
 * @public
 */
export function TemporalApprovalsPage(props: { searchAttribute?: string }) {
  return (
    <>
      <HeaderPage title="Approvals" />
      <TemporalApprovalsContent {...props} />
    </>
  );
}
