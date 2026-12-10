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

import { Button, Flex, Text } from '@backstage/ui';
import { PanelCard } from '@kwkevinchan/backstage-plugin-temporal/ui';
import { ApprovalDrawer } from './ApprovalDrawer';
import {
  formatWaitingDuration,
  type PendingApprovalItem,
  resolveItemApprovers,
} from './approvalModel';

export function ApprovalsListWithDrawer(props: {
  title: string;
  emptyText: string;
  rowTestIdPrefix: string;
  items: PendingApprovalItem[];
  selectedItem?: PendingApprovalItem;
  userEntityRef?: string;
  onSelect: (runId: string | undefined) => void;
  onDecided: (runId: string) => void;
}) {
  const { selectedItem } = props;
  return (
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
      <PanelCard title={props.title}>
        {props.items.length === 0 ? (
          <Text as="p" variant="body-small" color="secondary">
            {props.emptyText}
          </Text>
        ) : (
          <Flex direction="column" gap="2">
            {props.items.map(item => {
              const approvers = resolveItemApprovers(item);
              const selected =
                selectedItem?.workflow.runId === item.workflow.runId;
              return (
                <div
                  key={`${item.workflow.workflowId}:${item.workflow.runId}`}
                  data-testid={`${props.rowTestIdPrefix}-${item.workflow.workflowId}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 6,
                    border: selected
                      ? '1px solid var(--bui-border-strong, #666)'
                      : '1px solid var(--bui-border, #ddd)',
                  }}
                >
                  <Flex direction="column" gap="1">
                    <Text as="span" variant="body-medium" weight="bold">
                      {item.entityInfo?.title ?? item.workflow.workflowType}
                    </Text>
                    <Text as="span" variant="body-x-small" color="secondary">
                      {`${item.workflow.workflowId} · ${
                        item.workflow.workflowType
                      } · Initiator: ${item.workflow.initiator ?? 'unknown'}${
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
                    onPress={() => props.onSelect(item.workflow.runId)}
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
          userEntityRef={props.userEntityRef}
          onClose={() => props.onSelect(undefined)}
          onDecided={props.onDecided}
        />
      )}
    </div>
  );
}
