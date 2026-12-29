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

import { useEffect, useRef, useState } from 'react';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import type { TemporalScheduleActionProps } from '@kwkevinchan/backstage-plugin-temporal-react';
import { PermissionButton } from '../components/messages/shared';
import {
  temporalWorkflowStartPermission,
  TemporalScheduleOperation,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { useApi } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useControlEnabled } from './config';
import { ConfirmDialog } from './ConfirmDialog';
import { type TemporalTranslate, temporalTranslationRef } from '../translation';

const TEXT: Record<
  TemporalScheduleOperation,
  {
    label: string;
    /** What the button does, as in "You do not have permission to ...". */
    action: string;
    confirm: string;
  }
> = {
  pause: {
    label: 'Pause',
    action: 'pause',
    confirm: 'Pause',
  },
  unpause: {
    label: 'Resume',
    action: 'resume',
    confirm: 'Resume',
  },
  trigger: {
    label: 'Run now',
    action: 'run',
    confirm: 'Run now',
  },
};

/** What the confirmation of an operation asks and says. */
function confirmText(
  t: TemporalTranslate,
  operation: TemporalScheduleOperation,
): { title: string; description: string } {
  switch (operation) {
    case 'pause':
      return {
        title: t('schedulePauseDialog.title'),
        description: t('schedulePauseDialog.description'),
      };
    case 'unpause':
      return {
        title: t('scheduleResumeDialog.title'),
        description: t('scheduleResumeDialog.description'),
      };
    default:
      return {
        title: t('scheduleRunDialog.title'),
        description: t('scheduleRunDialog.description'),
      };
  }
}

/**
 * "Pause" or "Resume", and "Run now", on a schedule. They need
 * `temporal.workflow.start`.
 */
function ScheduleControlsContent(props: TemporalScheduleActionProps) {
  const { schedule, entity, reload } = props;
  const { t } = useTranslationRef(temporalTranslationRef);
  const api = useApi(temporalApiRef);
  const [open, setOpen] = useState<TemporalScheduleOperation>();
  const mountedRef = useRef(true);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (reloadTimerRef.current !== undefined) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = undefined;
      }
    };
  }, []);
  const entityRef = entity ? stringifyEntityRef(entity) : undefined;
  const operations: TemporalScheduleOperation[] = [
    schedule.paused ? 'unpause' : 'pause',
    'trigger',
  ];
  return (
    <>
      {operations.map(operation => (
        <PermissionButton
          key={operation}
          label={TEXT[operation].label}
          action={TEXT[operation].action}
          target="schedule"
          permission={temporalWorkflowStartPermission}
          resourceRef={entityRef}
          onPress={() => setOpen(operation)}
        />
      ))}
      {open && (
        <ConfirmDialog
          {...confirmText(t, open)}
          confirm={TEXT[open].confirm}
          dismiss="Close"
          reason={open === 'trigger' ? undefined : 'optional'}
          onClose={() => setOpen(undefined)}
          onConfirm={async reason => {
            await api.runScheduleOperation(
              {
                namespace: schedule.namespace,
                scheduleId: schedule.scheduleId,
              },
              open,
              reason ? { note: reason } : undefined,
              { entityRef },
            );
            if (!mountedRef.current) return;
            reload();
            if (reloadTimerRef.current !== undefined) {
              clearTimeout(reloadTimerRef.current);
            }
            // The schedule list catches up a moment later.
            reloadTimerRef.current = setTimeout(() => {
              reloadTimerRef.current = undefined;
              if (mountedRef.current) reload();
            }, 1500);
          }}
        />
      )}
    </>
  );
}

/**
 * "Pause" or "Resume", and "Run now", on a schedule. Renders nothing when `temporal.control.enabled` is false.
 */
export function ScheduleControls(props: TemporalScheduleActionProps) {
  return useControlEnabled() ? <ScheduleControlsContent {...props} /> : null;
}
