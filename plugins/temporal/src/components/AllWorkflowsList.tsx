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
import { useApi } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import {
  isValidWorkflowIdPrefix,
  isValidWorkflowTypeName,
  WorkflowStatusFilter,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  TemporalWorkflowListActionDef,
  temporalApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { Button, Flex, Text, TextField } from '@backstage/ui';
import useAsyncRetry from 'react-use/esm/useAsyncRetry';
import { ErrorAlert } from './feedback';
import { PanelCard } from './PanelCard';
import {
  Pager,
  StatusSelect,
  workflowLink,
  WorkflowRunsTable,
} from './WorkflowRunsTable';
import { useListScroll, useWorkflowListState } from './listState';
import { AllRunsSwitch, LostPageNotice } from './WorkflowList';
import { WorkflowListActions } from './WorkflowListActions';
import { useRefreshLock } from './useRefreshLock';
import { temporalTranslationRef } from '../translation';

interface Filters {
  status: WorkflowStatusFilter | '';
  workflowType: string;
  workflowIdPrefix: string;
}

/** Every workflow of the default namespace, with filters. */
export function AllWorkflowsList(props: {
  listActions?: TemporalWorkflowListActionDef[];
}) {
  const temporalApi = useApi(temporalApiRef);
  const { t } = useTranslationRef(temporalTranslationRef);
  // Filters, page and page size live in the URL, so they are kept when a
  // workflow is opened and the user comes back.
  const list = useWorkflowListState();
  const filters: Filters = {
    status: list.filters.status,
    workflowType: list.filters.workflowType,
    workflowIdPrefix: list.filters.workflowId,
  };
  const allRuns = list.filters.allRuns;
  // Text fields are applied with the Search button or the Enter key.
  const [draft, setDraft] = useState<Filters>(filters);
  const applied = JSON.stringify(filters);
  useEffect(() => {
    // Back and forward change the filters in the URL.
    setDraft(JSON.parse(applied));
  }, [applied]);
  const pageToken = list.pageToken;

  const typeError =
    draft.workflowType !== '' && !isValidWorkflowTypeName(draft.workflowType);
  const idError =
    draft.workflowIdPrefix !== '' &&
    !isValidWorkflowIdPrefix(draft.workflowIdPrefix);

  const { value, loading, error, retry } = useAsyncRetry(
    () =>
      temporalApi.listWorkflows({
        status: filters.status || undefined,
        allRuns: allRuns || undefined,
        workflowType: filters.workflowType || undefined,
        workflowIdPrefix: filters.workflowIdPrefix || undefined,
        pageSize: list.pageSize,
        pageToken,
      }),
    [temporalApi, applied, allRuns, list.pageSize, pageToken],
  );
  const refresh = useRefreshLock(retry, loading);
  const scrollRef = useListScroll(Boolean(value) && !loading);

  const apply = (next: Filters) => {
    if (
      (next.workflowType && !isValidWorkflowTypeName(next.workflowType)) ||
      (next.workflowIdPrefix && !isValidWorkflowIdPrefix(next.workflowIdPrefix))
    ) {
      return;
    }
    list.setFilters({
      status: next.status,
      allRuns,
      workflowType: next.workflowType,
      workflowId: next.workflowIdPrefix,
    });
  };
  const onEnter = (e: { key: string }) => {
    if (e.key === 'Enter') apply(draft);
  };

  const filterBar = (
    <Flex align="end" gap="2" mb="3" style={{ flexWrap: 'wrap' }}>
      <TextField
        label="Workflow ID starts with"
        size="small"
        value={draft.workflowIdPrefix}
        isInvalid={idError}
        onChange={v => setDraft({ ...draft, workflowIdPrefix: v })}
        onKeyDown={onEnter}
        style={{ minWidth: 220 }}
      />
      <TextField
        label="Workflow type"
        size="small"
        value={draft.workflowType}
        isInvalid={typeError}
        onChange={v => setDraft({ ...draft, workflowType: v })}
        onKeyDown={onEnter}
        style={{ minWidth: 200 }}
      />
      <StatusSelect
        value={draft.status}
        onChange={status => {
          const next = { ...draft, status };
          setDraft(next);
          apply(next);
        }}
      />
      <Button
        variant="primary"
        size="small"
        onPress={() => apply(draft)}
        isDisabled={typeError || idError}
      >
        Search
      </Button>
      <Button
        variant="secondary"
        size="small"
        isPending={refresh.locked}
        onPress={refresh.refresh}
      >
        Refresh
      </Button>
      <AllRunsSwitch
        isSelected={allRuns}
        onChange={next => list.setFilters({ ...list.filters, allRuns: next })}
      />
      <div style={{ marginLeft: 'auto' }}>
        <WorkflowListActions
          actions={props.listActions}
          workflowHref={workflowLink}
        />
      </div>
      {(idError || typeError) && (
        <Text as="p" variant="body-small" color="danger" role="alert">
          {[
            idError && t('allWorkflowsList.invalidWorkflowId'),
            typeError && t('allWorkflowsList.invalidWorkflowType'),
          ]
            .filter(Boolean)
            .join(' ')}
        </Text>
      )}
    </Flex>
  );

  return (
    <div ref={scrollRef}>
      <PanelCard
        title="Workflow executions"
        subtitle={value ? `Namespace: ${value.namespace}` : undefined}
      >
        {filterBar}
        <LostPageNotice page={list.lostPage} />
        {error ? (
          <ErrorAlert error={error} />
        ) : (
          <WorkflowRunsTable
            label="Workflow executions"
            items={value?.items ?? []}
            refreshToken={refresh.count}
            showTaskQueue
            showEntity
            pending={loading}
            emptyText={t('allWorkflowsList.empty')}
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
