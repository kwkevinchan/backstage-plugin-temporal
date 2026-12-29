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

import { stringifyEntityRef } from '@backstage/catalog-model';
import { useApi } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntity } from '@backstage/plugin-catalog-react';
import {
  isTemporalWorkflowEntityRef,
  type RelatedWorkflows,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  TemporalWorkflowListActionDef,
  temporalApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { Alert, Button, Switch } from '@backstage/ui';
import useAsyncRetry from 'react-use/esm/useAsyncRetry';
import { ErrorAlert } from './feedback';
import { useListScroll, useWorkflowListState } from './listState';
import { PanelCard } from './PanelCard';
import {
  Pager,
  StatusSelect,
  workflowLink,
  WorkflowRunsTable,
} from './WorkflowRunsTable';
import { WorkflowListActions } from './WorkflowListActions';
import { statusLabel } from './status';
import { useRefreshLock } from './useRefreshLock';
import { temporalTranslationRef } from '../translation';

/**
 * Switch of the workflow lists: off lists only the latest run of a workflow
 * that continues as new.
 */
export function AllRunsSwitch(props: {
  isSelected: boolean;
  onChange(next: boolean): void;
}) {
  return (
    <Switch
      label="Show all runs"
      isSelected={props.isSelected}
      onChange={props.onChange}
    />
  );
}

/** Notice when a page of the list could not be opened again. */
export function LostPageNotice(props: { page?: number }) {
  const { t } = useTranslationRef(temporalTranslationRef);
  if (!props.page) return null;
  return (
    <Alert
      status="info"
      icon
      title={t('workflowList.lostPage', { page: String(props.page) })}
      style={{ marginBottom: 12 }}
      data-testid="list-lost-page"
    />
  );
}

/** Notice when the merged list covers only the first related workflow types. */
function RelatedWorkflowsTruncationNotice(props: {
  relatedWorkflows?: RelatedWorkflows;
}) {
  const { t } = useTranslationRef(temporalTranslationRef);
  const related = props.relatedWorkflows;
  if (!related || related.total <= related.queried) return null;
  return (
    <Alert
      status="info"
      icon
      title={t('workflowList.relatedTruncated', {
        queried: String(related.queried),
        total: String(related.total),
      })}
      style={{ marginBottom: 12 }}
      data-testid="related-workflows-truncated"
    />
  );
}

/** Workflow list of the current entity. */
export function WorkflowList(props: {
  listActions?: TemporalWorkflowListActionDef[];
}) {
  const { entity } = useEntity();
  const temporalApi = useApi(temporalApiRef);
  const { t } = useTranslationRef(temporalTranslationRef);
  const entityRef = stringifyEntityRef(entity);
  // Filters, page and page size live in the URL, so they are kept when a
  // workflow is opened and the user comes back.
  const list = useWorkflowListState();
  const { status, allRuns } = list.filters;

  const { value, loading, error, retry } = useAsyncRetry(
    () =>
      temporalApi.listEntityWorkflows(entityRef, {
        status: status || undefined,
        allRuns: allRuns || undefined,
        pageSize: list.pageSize,
        pageToken: list.pageToken,
      }),
    [temporalApi, entityRef, status, allRuns, list.pageSize, list.pageToken],
  );
  const refresh = useRefreshLock(retry, loading);
  const scrollRef = useListScroll(Boolean(value) && !loading);

  // A TemporalWorkflow entity lists the runs of its one workflow type.
  const isWorkflowTypeEntity = isTemporalWorkflowEntityRef(entityRef);

  return (
    <div ref={scrollRef}>
      <PanelCard
        title="Workflow executions"
        subtitle={value ? `Namespace: ${value.namespace}` : undefined}
        actions={
          <>
            <AllRunsSwitch
              isSelected={allRuns}
              onChange={next =>
                list.setFilters({ ...list.filters, allRuns: next })
              }
            />
            <StatusSelect
              value={status}
              onChange={next =>
                list.setFilters({ ...list.filters, status: next })
              }
            />
            <Button
              variant="secondary"
              size="small"
              isPending={refresh.locked}
              onPress={refresh.refresh}
            >
              Refresh
            </Button>
            <WorkflowListActions
              actions={props.listActions}
              entity={entity}
              workflowHref={workflowLink}
            />
          </>
        }
      >
        <LostPageNotice page={list.lostPage} />
        <RelatedWorkflowsTruncationNotice
          relatedWorkflows={value?.relatedWorkflows}
        />
        {error ? (
          <ErrorAlert error={error} />
        ) : (
          <WorkflowRunsTable
            label="Workflow executions"
            items={value?.items ?? []}
            refreshToken={refresh.count}
            entityRef={entityRef}
            hideType={isWorkflowTypeEntity}
            pending={loading}
            emptyText={
              status
                ? t('workflowList.emptyStatus', { status: statusLabel(status) })
                : t('workflowList.empty')
            }
          />
        )}
        <Pager
          page={list.page}
          pageSize={list.pageSize}
          onPageSizeChange={list.setPageSize}
          hasPrevious={list.page > 1}
          hasNext={Boolean(value?.nextPageToken)}
          disabled={loading}
          onPrevious={list.previousPage}
          onNext={() => list.nextPage(value?.nextPageToken)}
        />
      </PanelCard>
    </div>
  );
}
