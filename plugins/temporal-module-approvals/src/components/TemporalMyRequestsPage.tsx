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
import { Link } from 'react-router-dom';
import {
  configApiRef,
  identityApiRef,
  useApi,
  useApiHolder,
  useRouteRef,
} from '@backstage/core-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import { scaffolderApiRef } from '@backstage/plugin-scaffolder-react';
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
import { temporalPlugin } from '@kwkevinchan/backstage-plugin-temporal';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  TEMPORAL_WORKFLOW_KIND,
  type WorkflowProgressResponse,
  type WorkflowSummary,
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
  type ApprovalAttributeFailure,
  type ApprovalEntityInfo,
  buildApprovalEntityIndex,
  collectNamespaceSearchAttributes,
  describeAttributeFailures,
  filterPendingApprovals,
  formatWaitingDuration,
  isAwaitingMyApproval,
  listApprovalCandidates,
  matchApprovalItemsByAttribute,
  type PendingApprovalItem,
  resolveItemApprovers,
} from './approvalModel';
import {
  filterMyRequests,
  formatElapsedDuration,
  isInitiatedByCurrentUser,
  mergeMyRequests,
  type MyRequestsStatusFilter,
  type MyRequestsTab,
  resolveRowStage,
  type ScaffolderTaskWithOutput,
  workflowRunKey,
} from './myRequestsModel';

const MAX_PROGRESS_CONCURRENCY = 4;
const SCAFFOLDER_TASK_LIMIT = 100;

function useTemporalRootPath(): string {
  try {
    const rootRoute = useRouteRef(temporalPlugin.routes.root);
    return rootRoute().replace(/\/+$/, '');
  } catch {
    return '/temporal';
  }
}

/**
 * My Requests page content without its own `<HeaderPage>`, for the New Frontend
 * System (where the app shell provides the page header).
 */
export function TemporalMyRequestsContent(props: {
  searchAttribute?: string;
  scaffolderRootPath?: string;
}) {
  const defaultSearchAttribute =
    props.searchAttribute || DEFAULT_APPROVAL_SEARCH_ATTRIBUTE;
  const temporalApi = useApi(temporalApiRef);
  const catalogApi = useApi(catalogApiRef);
  const identityApi = useApi(identityApiRef);
  const configApi = useApi(configApiRef);
  const apiHolder = useApiHolder();
  const scaffolderApi = apiHolder.get(scaffolderApiRef);
  const temporalRootPath = useTemporalRootPath();

  const defaultNamespace =
    configApi.getOptionalString('temporal.connection.defaultNamespace') ||
    'default';
  const namespaces = useMemo(() => {
    const configured =
      configApi.getOptionalStringArray('temporal.connection.namespaces') ?? [];
    return [...new Set([defaultNamespace, ...configured])];
  }, [configApi, defaultNamespace]);

  const [namespace, setNamespace] = useState(defaultNamespace);
  const [tab, setTab] = useState<MyRequestsTab>('requests');
  const [statusFilter, setStatusFilter] =
    useState<MyRequestsStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | undefined>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [tasks, setTasks] = useState<ScaffolderTaskWithOutput[]>([]);
  const [entityIndex, setEntityIndex] = useState<
    Map<string, ApprovalEntityInfo>
  >(() => new Map());
  const [pendingApprovals, setPendingApprovals] = useState<
    PendingApprovalItem[]
  >([]);
  const [progressByRowId, setProgressByRowId] = useState<
    Record<string, WorkflowProgressResponse>
  >({});
  const [selectedApprovalRunId, setSelectedApprovalRunId] = useState<
    string | undefined
  >();
  const [submittedRunIds, setSubmittedRunIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [identity, setIdentity] = useState<{
    loaded: boolean;
    userEntityRef?: string;
    ownershipEntityRefs: string[];
  }>({ loaded: false, ownershipEntityRefs: [] });

  const latestRequest = useRef(0);

  useEffect(() => {
    let cancelled = false;
    identityApi
      .getBackstageIdentity()
      .then(id => {
        if (!cancelled) {
          setIdentity({
            loaded: true,
            userEntityRef: id.userEntityRef,
            ownershipEntityRefs: id.ownershipEntityRefs ?? [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIdentity({ loaded: true, ownershipEntityRefs: [] });
        }
      });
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
      setWarnings([]);

      try {
        const nextWarnings: string[] = [];

        const [entitiesResult, workflowsResult, tasksResult] =
          await Promise.allSettled([
            catalogApi.getEntities({
              filter: { kind: TEMPORAL_WORKFLOW_KIND },
            }),
            temporalApi.listWorkflows({
              namespace,
              pageSize: LIST_PAGE_SIZE.max,
            }),
            scaffolderApi
              ? scaffolderApi.listTasks({
                  filterByOwnership: 'owned',
                  limit: SCAFFOLDER_TASK_LIMIT,
                })
              : Promise.resolve({ tasks: [] as ScaffolderTaskWithOutput[] }),
          ]);

        if (requestId !== latestRequest.current) return;

        const nextEntityIndex =
          entitiesResult.status === 'fulfilled'
            ? buildApprovalEntityIndex(
                entitiesResult.value.items,
                defaultNamespace,
              )
            : new Map<string, ApprovalEntityInfo>();
        if (entitiesResult.status === 'rejected') {
          nextWarnings.push(
            `Could not load TemporalWorkflow catalog entities: ${
              entitiesResult.reason instanceof Error
                ? entitiesResult.reason.message
                : String(entitiesResult.reason)
            }`,
          );
        }

        const nextWorkflows =
          workflowsResult.status === 'fulfilled'
            ? workflowsResult.value.items
            : [];
        if (workflowsResult.status === 'rejected') {
          nextWarnings.push(
            `Could not load Temporal workflows: ${
              workflowsResult.reason instanceof Error
                ? workflowsResult.reason.message
                : String(workflowsResult.reason)
            }`,
          );
        }

        const nextTasks =
          tasksResult.status === 'fulfilled'
            ? (tasksResult.value.tasks as ScaffolderTaskWithOutput[])
            : [];
        if (tasksResult.status === 'rejected') {
          nextWarnings.push(
            `Could not load Scaffolder tasks: ${
              tasksResult.reason instanceof Error
                ? tasksResult.reason.message
                : String(tasksResult.reason)
            }`,
          );
        }

        // If every primary data source failed, surface a fatal error alert.
        const bothPrimaryFailed =
          workflowsResult.status === 'rejected' &&
          (!scaffolderApi || tasksResult.status === 'rejected');
        if (bothPrimaryFailed) {
          const reason = workflowsResult.reason;
          setError(
            reason instanceof Error ? reason : new Error(String(reason)),
          );
          return;
        }

        // Load pending approvals for stage labeling and the Awaiting My Approval tab.
        let nextApprovals: PendingApprovalItem[] = [];
        try {
          const searchAttributes = collectNamespaceSearchAttributes(
            nextEntityIndex,
            namespace,
            defaultSearchAttribute,
          );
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
          if (failures.length > 0) {
            nextWarnings.push(
              `Some approval search attributes could not be listed: ${describeAttributeFailures(
                failures as ApprovalAttributeFailure[],
              )}`,
            );
          }
          nextApprovals = matchApprovalItemsByAttribute(
            listings,
            nextEntityIndex,
          );
        } catch {
          // Pending approval attributes may not be registered in every namespace;
          // keep showing My Requests without failing the whole page.
        }

        if (requestId !== latestRequest.current) return;

        setEntityIndex(nextEntityIndex);
        setWorkflows(nextWorkflows);
        setTasks(nextTasks);
        setPendingApprovals(nextApprovals);
        setWarnings(nextWarnings);
        setProgressByRowId({});

        const activeRuns = new Set(nextApprovals.map(m => m.workflow.runId));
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
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (requestId === latestRequest.current) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      catalogApi,
      temporalApi,
      scaffolderApi,
      namespace,
      defaultNamespace,
      defaultSearchAttribute,
    ],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const activePendingApprovals = useMemo(
    () => pendingApprovals.filter(i => !submittedRunIds.has(i.workflow.runId)),
    [pendingApprovals, submittedRunIds],
  );

  const pendingApprovalRunKeys = useMemo(
    () => new Set(activePendingApprovals.map(i => workflowRunKey(i.workflow))),
    [activePendingApprovals],
  );

  const myWorkflows = useMemo(
    () =>
      workflows.filter(wf =>
        isInitiatedByCurrentUser(wf, identity.userEntityRef),
      ),
    [workflows, identity.userEntityRef],
  );

  const mergedRows = useMemo(
    () =>
      mergeMyRequests({
        workflows: myWorkflows,
        tasks,
        pendingApprovalRunKeys,
        entityIndex,
        temporalRootPath,
        scaffolderRootPath: props.scaffolderRootPath,
      }),
    [
      myWorkflows,
      tasks,
      pendingApprovalRunKeys,
      entityIndex,
      temporalRootPath,
      props.scaffolderRootPath,
    ],
  );

  // Load live current step for active Temporal rows that are not awaiting approval.
  useEffect(() => {
    const targets = mergedRows.filter(
      row => row.workflow && row.isActive && !row.isAwaitingApproval,
    );
    if (targets.length === 0) return undefined;

    let cancelled = false;
    let cursor = 0;

    const worker = async () => {
      while (!cancelled && cursor < targets.length) {
        const current = targets[cursor++];
        const wf = current.workflow;
        if (!wf) continue;
        try {
          const progress = await temporalApi.getWorkflowProgress({
            namespace: wf.namespace,
            workflowId: wf.workflowId,
            runId: wf.runId,
          });
          if (!cancelled) {
            setProgressByRowId(prev => ({ ...prev, [current.id]: progress }));
          }
        } catch {
          // Keep the fallback status label if progress cannot be loaded.
        }
      }
    };

    const workerCount = Math.min(MAX_PROGRESS_CONCURRENCY, targets.length);
    for (let i = 0; i < workerCount; i += 1) {
      void worker();
    }

    return () => {
      cancelled = true;
    };
  }, [mergedRows, temporalApi]);

  const runningCount = useMemo(
    () => mergedRows.filter(r => r.isActive).length,
    [mergedRows],
  );

  const visibleRequests = useMemo(
    () =>
      filterMyRequests(mergedRows, {
        statusFilter,
        search,
        progressByRowId,
      }),
    [mergedRows, statusFilter, search, progressByRowId],
  );

  const awaitingMyApprovalItems = useMemo(
    () =>
      activePendingApprovals.filter(item =>
        isAwaitingMyApproval(item, identity.ownershipEntityRefs),
      ),
    [activePendingApprovals, identity.ownershipEntityRefs],
  );

  const visibleApprovals = useMemo(
    () =>
      filterPendingApprovals(activePendingApprovals, {
        tab: 'awaiting',
        search,
        userEntityRef: identity.userEntityRef,
        ownershipEntityRefs: identity.ownershipEntityRefs,
      }),
    [
      activePendingApprovals,
      search,
      identity.userEntityRef,
      identity.ownershipEntityRefs,
    ],
  );

  const selectedApprovalItem = useMemo(
    () =>
      awaitingMyApprovalItems.find(
        i => i.workflow.runId === selectedApprovalRunId,
      ),
    [awaitingMyApprovalItems, selectedApprovalRunId],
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
          <Flex align="center" gap="2" style={{ flexWrap: 'wrap' }}>
            <Button
              variant={tab === 'requests' ? 'primary' : 'secondary'}
              size="small"
              onPress={() => setTab('requests')}
            >
              {`My Requests (${mergedRows.length})`}
            </Button>
            <Button
              variant={tab === 'awaiting' ? 'primary' : 'secondary'}
              size="small"
              onPress={() => setTab('awaiting')}
            >
              {`Awaiting my approval (${awaitingMyApprovalItems.length})`}
            </Button>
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
          {tab === 'requests' ? (
            <Flex gap="2" style={{ flexWrap: 'wrap' }}>
              <Button
                variant={statusFilter === 'all' ? 'primary' : 'secondary'}
                size="small"
                onPress={() => setStatusFilter('all')}
              >
                {`All (${mergedRows.length})`}
              </Button>
              <Button
                variant={statusFilter === 'running' ? 'primary' : 'secondary'}
                size="small"
                onPress={() => setStatusFilter('running')}
              >
                {`Running (${runningCount})`}
              </Button>
            </Flex>
          ) : (
            <Link to="/temporal-approvals" style={{ fontSize: 13 }}>
              Open full Approvals inbox
            </Link>
          )}
          <SearchField
            aria-label={
              tab === 'requests' ? 'Search my requests' : 'Search approvals'
            }
            placeholder={
              tab === 'requests'
                ? 'Search request name, status, or stage'
                : 'Search workflow ID, type, initiator, or approver'
            }
            value={search}
            onChange={setSearch}
          />
        </Flex>

        {warnings.length > 0 && (
          <Alert
            status="warning"
            icon
            title="Some request sources could not be loaded."
            description={warnings.join(' · ')}
          />
        )}

        {(initialLoading || !identity.loaded) && <Loading />}
        {error && <ErrorAlert error={error} />}

        {!initialLoading && identity.loaded && !error && tab === 'requests' && (
          <PanelCard title="My Requests">
            {visibleRequests.length === 0 ? (
              <Text as="p" variant="body-small" color="secondary">
                No matching requests found.
              </Text>
            ) : (
              <Flex direction="column" gap="2">
                {visibleRequests.map(row => {
                  const stage = resolveRowStage(row, progressByRowId[row.id]);
                  const elapsed = formatElapsedDuration(
                    row.startedAt,
                    row.endedAt,
                  );
                  return (
                    <div
                      key={row.id}
                      data-testid={`request-row-${row.id}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 6,
                        border: '1px solid var(--bui-border, #ddd)',
                      }}
                    >
                      <Flex direction="column" gap="1">
                        <Link
                          to={row.href}
                          style={{
                            fontWeight: 600,
                            textDecoration: 'none',
                            color: 'inherit',
                          }}
                        >
                          {row.title}
                        </Link>
                        <Text
                          as="span"
                          variant="body-x-small"
                          color="secondary"
                        >
                          {`${row.subtitle} · Status: ${row.status} · Stage: ${stage} · Elapsed: ${elapsed}`}
                        </Text>
                      </Flex>
                      <Link to={row.href} style={{ fontSize: 13 }}>
                        Open
                      </Link>
                    </div>
                  );
                })}
              </Flex>
            )}
          </PanelCard>
        )}

        {!initialLoading && identity.loaded && !error && tab === 'awaiting' && (
          <div
            style={{
              display: 'grid',
              gap: 16,
              gridTemplateColumns: selectedApprovalItem
                ? 'minmax(0, 1fr) minmax(360px, 460px)'
                : 'minmax(0, 1fr)',
              alignItems: 'start',
            }}
          >
            <PanelCard title="Awaiting my approval">
              {visibleApprovals.length === 0 ? (
                <Text as="p" variant="body-small" color="secondary">
                  No workflows are waiting for your approval.
                </Text>
              ) : (
                <Flex direction="column" gap="2">
                  {visibleApprovals.map(item => {
                    const approvers = resolveItemApprovers(item);
                    return (
                      <div
                        key={`${item.workflow.workflowId}:${item.workflow.runId}`}
                        data-testid={`my-approval-row-${item.workflow.workflowId}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          padding: '10px 12px',
                          borderRadius: 6,
                          border:
                            selectedApprovalRunId === item.workflow.runId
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
                          onPress={() =>
                            setSelectedApprovalRunId(item.workflow.runId)
                          }
                        >
                          Review
                        </Button>
                      </div>
                    );
                  })}
                </Flex>
              )}
            </PanelCard>

            {selectedApprovalItem && (
              <ApprovalDrawer
                item={selectedApprovalItem}
                userEntityRef={identity.userEntityRef}
                onClose={() => setSelectedApprovalRunId(undefined)}
                onDecided={runId => {
                  setSubmittedRunIds(prev => new Set(prev).add(runId));
                  setSelectedApprovalRunId(undefined);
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
 * Standalone `/my-requests` personal requests overview page with its own
 * `<HeaderPage>`, for the Legacy Frontend System.
 *
 * @public
 */
export function TemporalMyRequestsPage(props: {
  searchAttribute?: string;
  scaffolderRootPath?: string;
}) {
  return (
    <>
      <HeaderPage title="My Requests" />
      <TemporalMyRequestsContent {...props} />
    </>
  );
}
