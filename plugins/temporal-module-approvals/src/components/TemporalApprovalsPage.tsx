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

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  configApiRef,
  identityApiRef,
  useApi,
} from '@backstage/core-plugin-api';
import { catalogApiRef } from '@backstage/plugin-catalog-react';
import {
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
  filterPendingApprovals,
  formatWaitingDuration,
  isInitiatedByUser,
  isOwnedByUser,
  matchApprovalItems,
  type PendingApprovalItem,
} from './approvalModel';

/**
 * Standalone `/temporal-approvals` page listing running Temporal workflows
 * awaiting human approval. Loads pending runs and `TemporalWorkflow` catalog
 * metadata in two parallel requests with zero N+1 queries; summary data is
 * fetched lazily only when opening the approval drawer.
 *
 * @public
 */
export function TemporalApprovalsPage(props: { searchAttribute?: string }) {
  const searchAttribute =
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
    const set = new Set([defaultNamespace, ...configured]);
    return [...set];
  }, [configApi, defaultNamespace]);

  const [namespace, setNamespace] = useState(defaultNamespace);
  const [tab, setTab] = useState<ApprovalFilterTab>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | undefined>();
  const [items, setItems] = useState<PendingApprovalItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | undefined>();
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      // Fixed 2 requests: visibility list + catalog TemporalWorkflow metadata (0 N+1 queries).
      const [listRes, entitiesRes] = await Promise.all([
        temporalApi.listWorkflows({
          namespace,
          status: 'Running',
          searchAttribute,
        }),
        catalogApi.getEntities({
          filter: { kind: TEMPORAL_WORKFLOW_KIND },
        }),
      ]);
      const entityIndex = buildApprovalEntityIndex(entitiesRes.items);
      const matched = matchApprovalItems(listRes.items, entityIndex);
      setItems(matched);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, [temporalApi, catalogApi, namespace, searchAttribute]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: items.length,
      owned: items.filter(i => isOwnedByUser(i, identity.ownershipEntityRefs))
        .length,
      initiated: items.filter(i => isInitiatedByUser(i, identity.userEntityRef))
        .length,
    }),
    [items, identity.ownershipEntityRefs, identity.userEntityRef],
  );

  const visibleItems = useMemo(
    () =>
      filterPendingApprovals(items, {
        tab,
        search,
        userEntityRef: identity.userEntityRef,
        ownershipEntityRefs: identity.ownershipEntityRefs,
      }),
    [items, tab, search, identity.userEntityRef, identity.ownershipEntityRefs],
  );

  const selectedItem = useMemo(
    () => items.find(i => i.workflow.runId === selectedRunId),
    [items, selectedRunId],
  );

  return (
    <>
      <HeaderPage title="Approvals" />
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
                {`${items.length} pending`}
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
            <Button variant="secondary" onPress={() => void load()}>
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
                variant={tab === 'owned' ? 'primary' : 'secondary'}
                size="small"
                onPress={() => setTab('owned')}
              >
                {`Owned by me (${counts.owned})`}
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
              placeholder="Search workflow ID, type, or initiator"
              value={search}
              onChange={setSearch}
            />
          </Flex>

          {loading && <Loading />}
          {error && <ErrorAlert error={error} />}

          {!loading && !error && (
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
                    {visibleItems.map(item => (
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
                    ))}
                  </Flex>
                )}
              </PanelCard>

              {selectedItem && (
                <ApprovalDrawer
                  item={selectedItem}
                  userEntityRef={identity.userEntityRef}
                  onClose={() => setSelectedRunId(undefined)}
                  onDecided={() => {
                    setSelectedRunId(undefined);
                    void load();
                  }}
                />
              )}
            </div>
          )}
        </Flex>
      </Container>
    </>
  );
}
