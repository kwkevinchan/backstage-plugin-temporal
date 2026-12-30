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
import { Link, useHref } from 'react-router-dom';
import {
  configApiRef,
  identityApiRef,
  useApi,
  useApiHolder,
  useRouteRef,
} from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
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
  currentText,
  ErrorAlert,
  Loading,
  PanelCard,
  temporalTranslationRef,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import { ApprovalsListWithDrawer } from './ApprovalsListWithDrawer';
import {
  type ApprovalEntityInfo,
  buildApprovalEntityIndex,
  collectNamespaceSearchAttributes,
  describeAttributeFailures,
  filterPendingApprovals,
  isAwaitingMyApproval,
  listApprovalCandidates,
  matchApprovalItemsByAttribute,
  type PendingApprovalItem,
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
import {
  type Translate,
  temporalApprovalsTranslationRef,
} from '../translation';

const MAX_PROGRESS_CONCURRENCY = 4;
const SCAFFOLDER_TASK_LIMIT = 100;

/** A source of the page that could not be loaded, and why. */
interface SourceWarning {
  source: 'entities' | 'workflows' | 'tasks' | 'attributes';
  message: string;
}

function warningText(t: Translate, warning: SourceWarning): string {
  const { source, message } = warning;
  switch (source) {
    case 'entities':
      return t('myRequestsPage.entitiesError', { message });
    case 'workflows':
      return t('myRequestsPage.workflowsError', { message });
    case 'tasks':
      return t('myRequestsPage.tasksError', { message });
    default:
      return t('myRequestsPage.attributesError', { message });
  }
}

const errorText = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

function useTemporalRootPath(): string {
  try {
    return useRouteRef(temporalPlugin.routes.root)().replace(/\/+$/, '');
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
  const { t } = useTranslationRef(temporalApprovalsTranslationRef);
  const { t: temporalT } = useTranslationRef(temporalTranslationRef);
  const catalogApi = useApi(catalogApiRef);
  const identityApi = useApi(identityApiRef);
  const configApi = useApi(configApiRef);
  const scaffolderApi = useApiHolder().get(scaffolderApiRef);
  const temporalRootPath = useTemporalRootPath();
  const appBasename = useHref('/');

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
  const [warnings, setWarnings] = useState<SourceWarning[]>([]);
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
  const translatedProgress = (rowId: string) => {
    const progress = progressByRowId[rowId];
    return (
      progress && { ...progress, current: currentText(temporalT, progress) }
    );
  };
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
    identityApi.getBackstageIdentity().then(
      id =>
        !cancelled &&
        setIdentity({
          loaded: true,
          userEntityRef: id.userEntityRef,
          ownershipEntityRefs: id.ownershipEntityRefs ?? [],
        }),
      () =>
        !cancelled && setIdentity({ loaded: true, ownershipEntityRefs: [] }),
    );
    return () => {
      cancelled = true;
    };
  }, [identityApi]);

  const load = useCallback(
    async (isRefresh = false) => {
      const requestId = ++latestRequest.current;
      if (isRefresh) setRefreshing(true);
      else setInitialLoading(true);
      setError(undefined);
      setWarnings([]);

      try {
        const nextWarnings: SourceWarning[] = [];
        const [entitiesRes, workflowsRes, tasksRes] = await Promise.allSettled([
          catalogApi.getEntities({ filter: { kind: TEMPORAL_WORKFLOW_KIND } }),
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

        if (
          workflowsRes.status === 'rejected' &&
          (!scaffolderApi || tasksRes.status === 'rejected')
        ) {
          setError(
            workflowsRes.reason instanceof Error
              ? workflowsRes.reason
              : new Error(String(workflowsRes.reason)),
          );
          return;
        }

        const nextEntityIndex =
          entitiesRes.status === 'fulfilled'
            ? buildApprovalEntityIndex(
                entitiesRes.value.items,
                defaultNamespace,
              )
            : new Map<string, ApprovalEntityInfo>();
        if (entitiesRes.status === 'rejected') {
          nextWarnings.push({
            source: 'entities',
            message: errorText(entitiesRes.reason),
          });
        }
        if (workflowsRes.status === 'rejected') {
          nextWarnings.push({
            source: 'workflows',
            message: errorText(workflowsRes.reason),
          });
        }
        if (tasksRes.status === 'rejected') {
          nextWarnings.push({
            source: 'tasks',
            message: errorText(tasksRes.reason),
          });
        }

        let nextApprovals: PendingApprovalItem[] = [];
        try {
          const attrs = collectNamespaceSearchAttributes(
            nextEntityIndex,
            namespace,
            defaultSearchAttribute,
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
          if (requestId !== latestRequest.current) return;
          if (failures.length > 0) {
            nextWarnings.push({
              source: 'attributes',
              message: describeAttributeFailures(failures),
            });
          }
          nextApprovals = matchApprovalItemsByAttribute(
            listings,
            nextEntityIndex,
          );
        } catch {
          // Approval search attributes may not be registered in every namespace.
        }

        if (requestId !== latestRequest.current) return;
        setEntityIndex(nextEntityIndex);
        setWorkflows(
          workflowsRes.status === 'fulfilled' ? workflowsRes.value.items : [],
        );
        setTasks(
          tasksRes.status === 'fulfilled'
            ? (tasksRes.value.tasks as ScaffolderTaskWithOutput[])
            : [],
        );
        setPendingApprovals(nextApprovals);
        setWarnings(nextWarnings);
        setProgressByRowId({});

        const activeRuns = new Set(nextApprovals.map(m => m.workflow.runId));
        setSubmittedRunIds(prev => {
          if (prev.size === 0) return prev;
          return new Set([...prev].filter(id => activeRuns.has(id)));
        });
      } catch (err) {
        if (requestId === latestRequest.current) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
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

  const mergedRows = useMemo(
    () =>
      mergeMyRequests({
        workflows: workflows.filter(wf =>
          isInitiatedByCurrentUser(wf, identity.userEntityRef),
        ),
        tasks,
        pendingApprovalRunKeys,
        entityIndex,
        temporalRootPath,
        scaffolderRootPath: props.scaffolderRootPath,
        appBasename,
      }),
    [
      workflows,
      identity.userEntityRef,
      tasks,
      pendingApprovalRunKeys,
      entityIndex,
      temporalRootPath,
      props.scaffolderRootPath,
      appBasename,
    ],
  );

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

    const count = Math.min(MAX_PROGRESS_CONCURRENCY, targets.length);
    for (let i = 0; i < count; i += 1) void worker();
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
      filterMyRequests(mergedRows, { statusFilter, search, progressByRowId }),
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

  const ready = !initialLoading && identity.loaded && !error;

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
                ? t('myRequestsPage.search')
                : t('myRequestsPage.searchApprovals')
            }
            value={search}
            onChange={setSearch}
          />
        </Flex>

        {warnings.length > 0 && (
          <Alert
            status="warning"
            icon
            title={t('myRequestsPage.sourcesError')}
            description={warnings.map(w => warningText(t, w)).join(' · ')}
          />
        )}

        {(initialLoading || !identity.loaded) && <Loading />}
        {error && <ErrorAlert error={error} />}

        {ready && tab === 'requests' && (
          <PanelCard title="My Requests">
            {visibleRequests.length === 0 ? (
              <Text as="p" variant="body-small" color="secondary">
                {t('myRequestsPage.empty')}
              </Text>
            ) : (
              <Flex direction="column" gap="2">
                {visibleRequests.map(row => (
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
                      <Text as="span" variant="body-x-small" color="secondary">
                        {`${row.subtitle} · Status: ${
                          row.status
                        } · Stage: ${resolveRowStage(
                          row,
                          translatedProgress(row.id),
                        )} · Elapsed: ${formatElapsedDuration(
                          row.startedAt,
                          row.endedAt,
                        )}`}
                      </Text>
                    </Flex>
                    <Link to={row.href} style={{ fontSize: 13 }}>
                      Open
                    </Link>
                  </div>
                ))}
              </Flex>
            )}
          </PanelCard>
        )}

        {ready && tab === 'awaiting' && (
          <ApprovalsListWithDrawer
            title="Awaiting my approval"
            emptyText={t('myRequestsPage.approvalsEmpty')}
            rowTestIdPrefix="my-approval-row"
            items={visibleApprovals}
            selectedItem={selectedApprovalItem}
            userEntityRef={identity.userEntityRef}
            onSelect={setSelectedApprovalRunId}
            onDecided={runId => {
              setSubmittedRunIds(prev => new Set(prev).add(runId));
              setSelectedApprovalRunId(undefined);
              void load(true);
            }}
          />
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
