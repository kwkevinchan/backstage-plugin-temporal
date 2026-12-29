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

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WorkflowMessageDefinition } from '@kwkevinchan/backstage-plugin-temporal-common';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import type { TemporalWorkflowExtensionProps } from '@kwkevinchan/backstage-plugin-temporal-react';
import { PermissionButton } from '../components/messages/shared';
import {
  MessageDialog,
  type MessageDialogText,
  useWorkflowMessageDefinitions,
} from '../components/messages/MessageDialog';
import {
  temporalWorkflowCancelPermission,
  temporalWorkflowPausePermission,
  temporalWorkflowRerunPermission,
  temporalWorkflowSignalPermission,
  temporalWorkflowTerminatePermission,
  temporalWorkflowUpdatePermission,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { useApi } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useControlConfig, useControlEnabled } from './config';
import { ConfirmDialog } from './ConfirmDialog';
import { type TemporalTranslate, temporalTranslationRef } from '../translation';

/** A new update ID; `crypto.randomUUID` needs a secure context. */
function newUpdateId(): string {
  const webCrypto: Crypto | undefined = globalThis.crypto;
  if (webCrypto?.randomUUID) return webCrypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = Math.floor(Math.random() * 16);
    return (c === 'x' ? n : (n & 0x3) | 0x8).toString(16);
  });
}

type MessageKind = 'signal' | 'update';
type Open =
  | MessageKind
  | 'cancel'
  | 'terminate'
  | 'rerun'
  | 'pause'
  | 'unpause'
  | undefined;

function messageText(
  t: TemporalTranslate,
  kind: MessageKind,
  paused: boolean,
  continuedAsNew: boolean,
): MessageDialogText {
  if (kind === 'signal') {
    return {
      label: 'Signal name',
      done: name => t('signalDialog.done', { name }),
      title: 'Send a signal',
      submit: 'Send signal',
      help: paused ? t('signalDialog.helpPaused') : t('signalDialog.help'),
    };
  }
  return {
    label: 'Update name',
    done: name => t('updateDialog.done', { name }),
    title: 'Send an update',
    submit: 'Send update',
    help: continuedAsNew
      ? t('updateDialog.helpContinuedAsNew')
      : t('updateDialog.help'),
  };
}

/**
 * The operations on a workflow in the action bar of the details page:
 * signal, update, cancel and terminate while it runs; the same except
 * update while it is paused; pause and unpause when
 * `temporal.control.pauseEnabled` is true; rerun once it has ended. Each
 * button is disabled when the user does not have its permission on the
 * workflow's entity.
 */
function cancelDescription(
  t: TemporalTranslate,
  paused: boolean,
  continuedAsNew: boolean,
): string {
  if (paused) return t('cancelDialog.descriptionPaused');
  if (continuedAsNew) return t('cancelDialog.descriptionContinuedAsNew');
  return t('cancelDialog.description');
}

function terminateDescription(
  t: TemporalTranslate,
  paused: boolean,
  continuedAsNew: boolean,
): string {
  if (paused) return t('terminateDialog.descriptionPaused');
  if (continuedAsNew) return t('terminateDialog.descriptionContinuedAsNew');
  return t('terminateDialog.description');
}

function WorkflowControlsContent(props: TemporalWorkflowExtensionProps) {
  const { workflow, entity, reload } = props;
  const { t } = useTranslationRef(temporalTranslationRef);
  const api = useApi(temporalApiRef);
  const navigate = useNavigate();
  const config = useControlConfig();
  const [open, setOpen] = useState<Open>();
  const running = workflow.status === 'Running';
  const paused = workflow.status === 'Paused';
  const continuedAsNew = workflow.status === 'ContinuedAsNew';
  const canOperateChain = running || continuedAsNew;
  const acceptsSignal = running || paused;
  const entityRef = entity ? stringifyEntityRef(entity) : undefined;
  const resourceRef = entityRef ?? workflow.entityRef;
  const ref = {
    namespace: workflow.namespace,
    workflowId: workflow.workflowId,
    runId: workflow.runId,
  };
  const messageDefinitions = useWorkflowMessageDefinitions(
    ref,
    entityRef,
    open === 'signal' || open === 'update',
  );
  // The update ID of the request being tried again: the same while the
  // name and the arguments stay as they are, so that a retry after a timeout
  // does not send a second update.
  const updateAttempt = useRef<{ request: string; updateId: string }>();
  const close = () => {
    updateAttempt.current = undefined;
    setOpen(undefined);
  };

  const messageOptions = (
    kind: MessageKind,
  ): [WorkflowMessageDefinition[], boolean] => {
    const defined =
      (kind === 'signal'
        ? messageDefinitions?.signals
        : messageDefinitions?.updates) ?? [];
    const allowed =
      kind === 'signal' ? config.allowedSignals : config.allowedUpdates;
    if (allowed.length > 0) {
      // Only the configured names, with what the workflow tells of them.
      return [
        allowed.map(name => defined.find(h => h.name === name) ?? { name }),
        false,
      ];
    }
    return [defined, true];
  };

  return (
    <>
      {config.pauseEnabled && running && (
        <PermissionButton
          label="Pause"
          permission={temporalWorkflowPausePermission}
          resourceRef={resourceRef}
          additionalResourceRef={workflow.workflowEntityRef}
          onPress={() => setOpen('pause')}
        />
      )}
      {config.pauseEnabled && paused && (
        <PermissionButton
          label="Unpause"
          permission={temporalWorkflowPausePermission}
          resourceRef={resourceRef}
          additionalResourceRef={workflow.workflowEntityRef}
          onPress={() => setOpen('unpause')}
        />
      )}
      {acceptsSignal && (
        <PermissionButton
          label="Signal…"
          permission={temporalWorkflowSignalPermission}
          resourceRef={resourceRef}
          additionalResourceRef={workflow.workflowEntityRef}
          onPress={() => setOpen('signal')}
        />
      )}
      {(canOperateChain || paused) && (
        <>
          <PermissionButton
            label="Update…"
            permission={temporalWorkflowUpdatePermission}
            resourceRef={resourceRef}
            additionalResourceRef={workflow.workflowEntityRef}
            disabledReason={
              paused ? t('updateDialog.disabledPaused') : undefined
            }
            onPress={() => {
              if (paused) return;
              updateAttempt.current = undefined;
              setOpen('update');
            }}
          />
          <PermissionButton
            label="Cancel"
            permission={temporalWorkflowCancelPermission}
            resourceRef={resourceRef}
            additionalResourceRef={workflow.workflowEntityRef}
            onPress={() => setOpen('cancel')}
          />
          <PermissionButton
            label="Terminate"
            destructive
            permission={temporalWorkflowTerminatePermission}
            resourceRef={resourceRef}
            additionalResourceRef={workflow.workflowEntityRef}
            onPress={() => setOpen('terminate')}
          />
        </>
      )}
      {!running && !paused && (
        <PermissionButton
          label="Rerun"
          permission={temporalWorkflowRerunPermission}
          resourceRef={resourceRef}
          additionalResourceRef={workflow.workflowEntityRef}
          onPress={() => setOpen('rerun')}
        />
      )}

      {(open === 'signal' || open === 'update') && (
        <MessageDialog
          key={open}
          kind={open}
          text={messageText(t, open, paused, continuedAsNew)}
          messageDefinitions={messageOptions(open)[0]}
          allowsCustomValue={messageOptions(open)[1]}
          showResult={open === 'update'}
          context={props}
          send={async request => {
            let result = {};
            if (open === 'signal') {
              await api.signalWorkflow(ref, request, { entityRef });
            } else {
              const key = JSON.stringify([request.name, request.args]);
              if (updateAttempt.current?.request !== key) {
                updateAttempt.current = {
                  request: key,
                  updateId: newUpdateId(),
                };
              }
              const { updateId } = updateAttempt.current;
              result = await api.updateWorkflow(
                ref,
                { ...request, updateId },
                { entityRef },
              );
              // Sent again, the same update would not run a second time.
              updateAttempt.current = undefined;
            }
            reload();
            return result;
          }}
          onClose={close}
        />
      )}
      {open === 'cancel' && (
        <ConfirmDialog
          title={t('cancelDialog.title')}
          description={cancelDescription(t, paused, continuedAsNew)}
          confirm="Cancel workflow"
          dismiss="Keep running"
          context={props}
          onClose={close}
          onConfirm={async () => {
            await api.cancelWorkflow(ref, { entityRef });
            reload();
          }}
        />
      )}
      {open === 'terminate' && (
        <ConfirmDialog
          title={t('terminateDialog.title')}
          description={terminateDescription(t, paused, continuedAsNew)}
          confirm="Terminate"
          dismiss="Keep running"
          destructive
          reason
          context={props}
          onClose={close}
          onConfirm={async reason => {
            await api.terminateWorkflow(ref, { reason }, { entityRef });
            reload();
          }}
        />
      )}
      {(open === 'pause' || open === 'unpause') && (
        <ConfirmDialog
          title={
            open === 'pause' ? t('pauseDialog.title') : t('unpauseDialog.title')
          }
          description={
            open === 'pause'
              ? t('pauseDialog.description')
              : t('unpauseDialog.description')
          }
          confirm={open === 'pause' ? 'Pause' : 'Unpause'}
          dismiss="Close"
          reason="optional"
          context={props}
          onClose={close}
          onConfirm={async reason => {
            const request = reason ? { reason } : {};
            if (open === 'pause') {
              await api.pauseWorkflow(ref, request, { entityRef });
            } else {
              await api.unpauseWorkflow(ref, request, { entityRef });
            }
            reload();
          }}
        />
      )}
      {open === 'rerun' && (
        <ConfirmDialog
          title={t('rerunDialog.title')}
          description={t('rerunDialog.description')}
          confirm="Rerun"
          dismiss="Close"
          context={props}
          onClose={close}
          onConfirm={async () => {
            const started = await api.rerunWorkflow(ref, {}, { entityRef });
            navigate(props.workflowHref(started));
          }}
        />
      )}
    </>
  );
}

/**
 * The operations on a workflow in the action bar of the details page. Renders nothing when `temporal.control.enabled` is false.
 */
export function WorkflowControls(props: TemporalWorkflowExtensionProps) {
  return useControlEnabled() ? <WorkflowControlsContent {...props} /> : null;
}
