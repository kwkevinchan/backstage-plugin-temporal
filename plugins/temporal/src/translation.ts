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

import {
  createTranslationRef,
  type TranslationFunction,
} from '@backstage/frontend-plugin-api';

/**
 * The sentences of the plugin, in English and Traditional Chinese (`zh-TW`).
 * Short labels, such as buttons, column headers and status names, are always
 * in English and not in here.
 *
 * @alpha
 */
export const temporalTranslationRef = createTranslationRef({
  id: 'plugin.temporal',
  messages: {
    allWorkflowsList: {
      empty: 'No Temporal workflows match these filters.',
      invalidWorkflowId: 'Workflow ID: letters, digits and _ . : / - only.',
      invalidWorkflowType: 'Not a valid workflow type.',
    },
    argsField: {
      help: 'A JSON array is the list of arguments; any other value is the only argument.',
      invalidJson: 'Not valid JSON: {{message}}',
    },
    cancelDialog: {
      title: 'Cancel this workflow?',
      description:
        'Asks the workflow’s current running execution to cancel (including if this run continues as new). It can clean up before it closes, or ignore the request.',
      descriptionContinuedAsNew:
        'This run already continued as new. If this workflow still has a running run, cancellation is requested for it; it can clean up before it closes, or ignore the request. Nothing happens when the whole workflow has already ended.',
      descriptionPaused:
        'The workflow is paused. Cancellation is recorded and takes effect after it is unpaused. The workflow can clean up before it closes, or ignore the request.',
    },
    controlError: {
      continuedAsNew: 'This run continued as new.',
    },
    // Where a run is now, by the code of the backend, see backendText.ts.
    current: {
      failedAt: 'Failed at {{step}}',
      historyLong: 'History is long; showing the start',
      more: '{{list}} (+{{number}} more)',
      separator: '; ',
      step: '{{step}}: {{text}}',
      workflowTaskFailing: 'Workflow task failing: {{message}}',
    },
    deadline: {
      firesIn: 'fires in {{time}}',
      firesNow: 'fires now',
      timesOutIn: 'times out in {{time}}',
      timesOutNow: 'times out now',
    },
    // Errors by their code, see describeError.ts.
    error: {
      backendMissing:
        'The Backstage backend does not serve the Temporal plugin: install @kwkevinchan/backstage-plugin-temporal-backend in the backend (or check that this app reaches the backend that runs it)',
      operationNotServed:
        'The Temporal backend does not serve this operation: either temporal.control.enabled is false in the backend, or @kwkevinchan/backstage-plugin-temporal-backend is not installed in it',
      notFound: 'Not found in Temporal',
      requestInvalid: 'Temporal rejected the request as invalid',
      alreadyExists: 'The resource already exists in Temporal',
      wrongState: 'The resource is not in a state that allows this',
      notReachable: 'Temporal is not reachable',
      deadlineExceeded: 'Temporal did not answer in time',
      rateLimited: 'Temporal is rate limiting the backend',
      credentialsRefused: 'Temporal refused the credentials of the backend',
      noWorker: 'No worker answered in time',
      queryFailed: 'The workflow failed the query',
      queryRejected: 'The workflow rejected the query',
      updateTimeout: 'The update did not finish in time',
      pauseNotSupported:
        'Temporal Server does not support workflow pause, or frontend.WorkflowPauseEnabled is off. Workflow pause needs Temporal Server 1.30 or newer with that dynamic config enabled.',
      workflowNotRunning: 'Workflow {{workflowId}} is not running ({{status}})',
      workflowStillRunning:
        'Workflow {{workflowId}} is still running; only a closed run can be rerun',
      workflowPausedNotEnded:
        'Workflow {{workflowId}} is paused and has not ended; only a closed run can be rerun',
      workflowPausedNoUpdates:
        'Workflow {{workflowId}} is paused and does not accept updates',
      workflowPausedNoQueries:
        'Workflow {{workflowId}} is paused and does not accept queries',
      workflowNotPaused: 'Workflow {{workflowId}} is not paused ({{status}})',
      workflowAlreadyEnded: 'Workflow {{workflowId}} has already ended',
      workflowOtherChain:
        'Workflow {{workflowId}} now belongs to a different execution chain',
    },
    eventGroupsTab: {
      description:
        'Groups the workflow put its steps in (Temporal Event Groups). Which group is inside which is read from their steps.',
      labelsInGraph: 'Labels on its steps in the graph',
      notInGraph: 'Not in the graph',
    },
    externalPayload: {
      stored: 'Stored in External Storage',
    },
    graphCard: {
      groupsTruncated:
        'The run has more event groups than the backend reads; some groups are left out.',
      loading: 'Loading graph',
      refreshError: 'Could not refresh graph',
      truncated: 'The history is long; the graph shows its first events.',
    },
    groupNode: {
      collapse:
        'Collapse. The button at the end of the title bar shows the {{source}}.',
      nextButton: 'The next button shows the {{source}}',
      showSource: 'Show the {{source}} that started this group',
      unreadableLabel:
        'The label cannot be read (it may be encoded by a payload codec); the group ID is shown.',
    },
    groupNotice: {
      framesFailed:
        'The frames of the event groups could not be laid out, so every group is shown as labels on its steps. The Timeline and the Event Groups tab show every group.',
      oneName: '“{{name}}”',
      refused:
        '“{{name}}” could not be expanded: the groups you expanded already hold {{limit}} boxes. Collapse one of them, or see the steps in the Timeline or the Event Groups tab.',
      severalNames: '“{{first}}”, “{{second}}” and {{more}} more',
      tooBig_one:
        '{{names}} holds more than {{limit}} boxes, so it is shown as labels on the steps instead of a frame.',
      tooBig_other:
        '{{names}} hold more than {{limit}} boxes, so they are shown as labels on the steps instead of a frame.',
      tooLong:
        'The graph is too long to lay out with frames, so expanded groups are shown as labels on their steps. The Timeline and the Event Groups tab show every group.',
      twoNames: '“{{first}}” and “{{second}}”',
    },
    loading: {
      label: 'Loading',
    },
    messageDialog: {
      noResult: 'No result',
    },
    pauseDialog: {
      title: 'Pause this workflow?',
      description:
        'Pauses the workflow. Signals stay queued and a cancellation request waits until it is unpaused. Queries and updates are rejected while it is paused. The reason is kept in its history.',
    },
    payloadView: {
      custom: 'Encoded by a payload codec or a custom data converter.',
      decodeError: 'Codec decode failed: {{message}}',
      decoding: 'Decoding payload with codec server...',
      encrypted:
        'Encrypted by a payload codec. The plugin does not decrypt payloads.',
      encryptedWithKey:
        'Encrypted by a payload codec (key ID {{keyId}}). The plugin does not decrypt payloads.',
      fetchError: 'Failed to fetch raw payload: {{message}}',
      invalidJson: 'The content is not valid JSON.',
      notText: 'Not text, so only its size is shown.',
      protobuf: 'Reading it needs the protobuf schema.',
      protobufWithType:
        'Message type {{type}}. Reading it needs the protobuf schema.',
    },
    permissionButton: {
      deniedAction:
        'You do not have permission to run this action ({{permission}})',
      deniedSchedule:
        'You do not have permission to {{action}} this schedule ({{permission}})',
      deniedWorkflow:
        'You do not have permission to {{action}} this workflow ({{permission}})',
    },
    queryDialog: {
      done: 'Query {{name}} answered',
      help: 'A query reads the state of the workflow without changing it.',
    },
    relatedWorkflowsCard: {
      description:
        'Workflow types this entity depends on (TemporalWorkflow entities in spec.dependsOn); their executions are listed below.',
      empty: 'This entity does not depend on any TemporalWorkflow entity.',
    },
    rerunDialog: {
      title: 'Run this workflow again?',
      description:
        'A new workflow starts with the input, type, task queue and search attributes of this run, under a new workflow ID. This run stays as it is.',
    },
    runHelp: {
      text: 'This workflow continued as new: long workflows restart as a new run (same Workflow ID, new Run ID) to keep their history small.',
    },
    schedulePauseDialog: {
      title: 'Pause this schedule?',
      description:
        'It starts no workflows until it is resumed. Workflows it already started keep running.',
    },
    scheduleResumeDialog: {
      title: 'Resume this schedule?',
      description: 'It starts workflows again at its next times.',
    },
    scheduleRunDialog: {
      title: 'Start a workflow of this schedule now?',
      description:
        'The schedule starts one workflow now, as at one of its times, with its overlap policy.',
    },
    schedulesCard: {
      description: 'Temporal schedules of the default namespace',
      descriptionEntity: 'Temporal schedules that start these workflows',
      empty: 'No schedules.',
      truncated: 'Only the first {{max}} schedules of the namespace are read.',
    },
    schemaField: {
      formFailed:
        'The form of the input schema could not be shown. Enter the arguments as JSON.',
      notCompiled:
        'The input schema could not be compiled. Enter the arguments as JSON.',
      tooDeep:
        'The input schema is nested more than {{max}} levels deep. Enter the arguments as JSON.',
      tooLarge:
        'The input schema is larger than {{max}} characters. Enter the arguments as JSON.',
    },
    signalDialog: {
      done: 'Signal {{name}} sent',
      help: 'The workflow gets the signal the next time it runs; there is no result.',
      helpPaused:
        'The workflow is paused. The signal is queued and handled after it is unpaused.',
    },
    startDialog: {
      noTaskQueue: 'The workflow does not name a task queue.',
      starts: 'Starts {{workflowType}}.',
      startsOnTaskQueue: 'Starts {{workflowType}} on task queue {{taskQueue}}.',
      workflowIdHelp: 'Leave empty to make one from the workflow type.',
    },
    step: {
      continuesInNewRun: 'Continues in a new run',
      continuesInRun: 'Continues in run {{run}}',
    },
    stepDrawer: {
      attemptsKept:
        'Temporal keeps only the last attempt and the failure before it.',
    },
    stepsTable: {
      empty: 'No steps',
    },
    terminateDialog: {
      title: 'Terminate this workflow?',
      description:
        'Stops the workflow’s current running execution at once (including if this run continues as new), without running any more code. The reason is kept in its history.',
      descriptionContinuedAsNew:
        'This run already continued as new. Terminating stops the run of this workflow that is currently running at once, without running any more code. The reason is kept in its history.',
      descriptionPaused:
        'The workflow is paused. Terminating stops it at once, without running any more code. The reason is kept in its history.',
    },
    timelineTab: {
      truncated: 'The history is long; the timeline shows its first events.',
    },
    unpauseDialog: {
      title: 'Unpause this workflow?',
      description:
        'Continues the workflow from where it paused. Queued signals and a recorded cancellation are handled then. The reason is kept in its history.',
    },
    updateDialog: {
      disabledPaused: 'A paused workflow does not accept updates',
      done: 'Update {{name}} done',
      help: 'Applies to the workflow’s current running execution (including if this run continues as new). The workflow handles the update and returns a result, or rejects it.',
      helpContinuedAsNew:
        'This run already continued as new. The update is sent to the run of this workflow that is currently running, and returns its result or rejects it.',
    },
    // What a step waits for, by the code of the backend, see backendText.ts.
    waiting: {
      activityPaused: 'Activity is paused',
      forAttribute: 'Waiting for {{name}}',
      forAttributeValue: 'Waiting for {{name}}: {{value}}',
      forChild: 'Waiting for child workflow {{workflowId}}',
      forEvent: 'Waiting for an external event (signal or update)',
      forWorker: 'Waiting for a worker',
      retrying: 'Retrying after attempt {{attempt}} failed: {{message}}',
      running: 'Running',
      runningAttempt: 'Running attempt {{attempt}}',
      signaling: 'Signaling {{workflowId}}',
      startingChild: 'Starting child workflow {{workflowId}}',
      updateNotAccepted: 'Update waits to be accepted',
      updateRunning: 'Update handler running',
    },
    workflowDetailPage: {
      loading: 'Loading workflow',
      notFound: 'Workflow not found',
    },
    workflowGraph: {
      layoutError: 'The graph could not be laid out',
      tooManySteps:
        'The run has too many steps in a row to lay out as a graph. Use the Steps tab to inspect them.',
    },
    workflowHeader: {
      continuedAsNew: 'This run continued as new.',
      notLatest: 'This is not the latest run of this workflow ID.',
      refreshError: 'Could not refresh',
    },
    workflowHistory: {
      allLoaded: 'All events loaded',
    },
    workflowList: {
      empty: 'No Temporal workflows were found for this entity.',
      emptyStatus: 'No workflows with status {{status}}.',
      lostPage:
        'Page {{page}} could not be opened again, so the first page is shown.',
      relatedTruncated:
        'Showing executions of the first {{queried}} of {{total}} workflow types. Open a workflow type above to see its executions.',
    },
    workflowProgress: {
      noSteps: 'No steps',
      truncated: 'Partial count · first events only',
      truncatedHelp:
        'The history is long; only its first events were read, so the step count is incomplete.',
    },
    workflowRunsPage: {
      description:
        'One workflow ID can have several runs: a run that continues as new, a reset or a later start with the same ID. The latest run is listed first.',
      empty:
        'No runs of this workflow ID can be shown. The workflow may not exist, its runs may be past the retention period, or you may not have access to them.',
      loading: 'Loading runs…',
      subtitle: 'Runs of this workflow ID · Namespace: {{namespace}}',
    },
    workflowStatsCard: {
      description_one:
        'Completed and failed in the last {{days}} days; average of the last {{count}} run',
      description_other:
        'Completed and failed in the last {{days}} days; average of the last {{count}} runs',
      empty: 'No statistics',
    },
    workflowSummaryCard: {
      description:
        'This entity is one Temporal Workflow Type and its Workflow Definition (the workflow code).',
      wrongEntityTitle: 'Not a TemporalWorkflow entity',
      wrongEntityDescription:
        'This card only works on entities of kind TemporalWorkflow.',
    },
    workflowTimeline: {
      help: 'Drag across the chart to zoom in; Ctrl + scroll zooms, Shift + scroll pans.',
    },
    workflowTypesList: {
      averageHelp:
        'Mean duration of the closed runs among the 50 most recent runs.',
      countsHelp:
        "Running now / completed in the last {{days}} days / failed, timed out or terminated in the last {{days}} days. Approximate: Temporal's visibility store is eventually consistent, and the numbers are up to a minute old.",
      description:
        'The TemporalWorkflow entities you can see, with the numbers of their runs.',
      empty: 'No TemporalWorkflow entities match these filters.',
      noRuns: 'No runs',
      numbersError: 'The numbers of the workflows could not be read',
      rateLimitedTitle: 'Temporal is rate limiting the backend',
      rateLimitedDescription:
        'Some numbers could not be read. Retry them in a moment.',
    },
  },
  translations: {
    'zh-TW': () => import('./translations/zh-TW'),
  },
});

/**
 * Gives the sentences of {@link temporalTranslationRef}, as
 * `useTranslationRef(temporalTranslationRef)` returns it.
 *
 * @alpha
 */
export type TemporalTranslate = TranslationFunction<
  typeof temporalTranslationRef.T
>;
