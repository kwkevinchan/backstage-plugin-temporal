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
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { optionalMetricsServiceRef, TemporalMetrics } from './lib/metrics';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import { temporalPermissions } from '@kwkevinchan/backstage-plugin-temporal-common';
import { temporalServiceRef } from '@kwkevinchan/backstage-plugin-temporal-node';
import {
  TemporalControlAction,
  TemporalGraphEnricher,
  temporalAccessServiceRef,
  temporalControlExtensionPoint,
  temporalGraphExtensionPoint,
  temporalWorkflowPermissionResourceRef,
} from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { isValidControlActionId } from './routes/params';
import { temporalWorkflowPermissionRules } from './access/rules';
import { WorkflowTypeEntities } from './access/WorkflowTypeEntities';
import { TemporalReadRepository } from './repositories/TemporalReadRepository';
import { TemporalScheduleRepository } from './repositories/TemporalScheduleRepository';
import { TemporalWriteRepository } from './repositories/TemporalWriteRepository';
import { createControlRouter } from './routes/controlRoutes';
import express from 'express';
import { createRouter } from './routes/router';
import { unexpectedErrorHandler } from './routes/unexpectedErrors';
import { CatalogWorkflowQueries } from './services/CatalogWorkflowQueries';
import { EntityWorkflowSources } from './services/EntityWorkflowSources';
import { ScheduleOwnership } from './services/ScheduleOwnership';
import { SelfApprovalGuard } from './services/SelfApprovalGuard';
import { WorkflowHistoryReader } from './services/WorkflowHistoryReader';
import { WorkflowListQueries } from './services/WorkflowListQueries';
import { WorkflowQueries } from './services/WorkflowQueries';
import {
  readControlOptions,
  WorkflowCommands,
} from './services/WorkflowCommands';

/**
 * Backend plugin for Temporal. Serves routes under `/api/temporal` that read
 * workflows and, unless `temporal.control.enabled` is false, the routes that
 * change them (start, signal, update, cancel, terminate, rerun, custom
 * actions and schedule operations). Every route is checked with the
 * permission framework; the operations are recorded with the auditor.
 *
 * @public
 */
export const temporalPlugin = createBackendPlugin({
  pluginId: 'temporal',
  register(env) {
    // Registered whether or not the operations are enabled, so that the
    // modules that add actions start either way.
    const actions: TemporalControlAction[] = [];
    env.registerExtensionPoint(temporalControlExtensionPoint, {
      addControlAction(action) {
        if (!isValidControlActionId(action.id)) {
          throw new Error(`Invalid control action id: ${action.id}`);
        }
        if (actions.some(a => a.id === action.id)) {
          throw new Error(`Duplicate control action id: ${action.id}`);
        }
        actions.push(action);
      },
    });

    const graphEnrichers: TemporalGraphEnricher[] = [];
    env.registerExtensionPoint(temporalGraphExtensionPoint, {
      addGraphEnricher(enricher) {
        if (!isValidControlActionId(enricher.id)) {
          throw new Error(`Invalid graph enricher id: ${enricher.id}`);
        }
        if (graphEnrichers.some(e => e.id === enricher.id)) {
          throw new Error(`Duplicate graph enricher id: ${enricher.id}`);
        }
        graphEnrichers.push(enricher);
      },
    });

    env.registerInit({
      deps: {
        logger: coreServices.logger,
        config: coreServices.rootConfig,
        auditor: coreServices.auditor,
        auth: coreServices.auth,
        httpAuth: coreServices.httpAuth,
        httpRouter: coreServices.httpRouter,
        permissionsRegistry: coreServices.permissionsRegistry,
        catalog: catalogServiceRef,
        temporal: temporalServiceRef,
        access: temporalAccessServiceRef,
        metrics: optionalMetricsServiceRef,
      },
      async init({
        logger,
        config,
        auditor,
        httpAuth,
        httpRouter,
        permissionsRegistry,
        catalog,
        auth,
        temporal,
        access,
        metrics: metricsService,
      }) {
        const metrics = TemporalMetrics.from(metricsService);
        permissionsRegistry.addPermissions(temporalPermissions);
        // Layers: routes → access (permissions, catalog; shared with the
        // modules through temporalAccessServiceRef) → services (use cases)
        // → repositories (Temporal).
        const temporalReads = new TemporalReadRepository(
          temporal,
          logger,
          metrics,
        );
        const temporalSchedules = new TemporalScheduleRepository(
          temporal,
          logger,
          metrics,
        );
        const sources = new EntityWorkflowSources(temporal, logger);
        const controlEnabled =
          config.getOptionalBoolean('temporal.control.enabled') ?? true;
        // The routes of this plugin, with the handler of their unexpected
        // errors. Other routes of the plugin's router (such as the actions
        // registry's) are outside it and keep their own errors.
        const pluginRouter = express.Router();
        if (controlEnabled) {
          const commands = new WorkflowCommands(
            new TemporalWriteRepository(temporal, logger, metrics),
            temporalSchedules,
            readControlOptions(config),
            logger,
          );
          pluginRouter.use(
            createControlRouter({
              httpAuth,
              access,
              auditor,
              temporal,
              sources,
              commands,
              schedules: new ScheduleOwnership(access, sources, commands),
              selfApproval: new SelfApprovalGuard(
                catalog,
                auth,
                sources,
                logger,
              ),
              actions,
              pauseEnabled:
                config.getOptionalBoolean('temporal.control.pauseEnabled') ===
                true,
            }),
          );
        } else {
          for (const action of actions) {
            logger
              .child({ actionId: action.id })
              .warn(
                'Ignoring a control action: temporal.control.enabled is false, so the routes that change workflows are not served',
              );
          }
        }
        const historyReader = new WorkflowHistoryReader(
          sources,
          temporalReads,
          logger,
        );
        const queries = new WorkflowQueries(
          temporal,
          logger,
          sources,
          temporalReads,
          historyReader,
          graphEnrichers,
        );
        const overviewRatePerSecond = config.getOptionalNumber(
          'temporal.overview.maxVisibilityCallsPerSecond',
        );
        if (
          overviewRatePerSecond !== undefined &&
          (!Number.isFinite(overviewRatePerSecond) ||
            overviewRatePerSecond <= 0)
        ) {
          throw new Error(
            'temporal.overview.maxVisibilityCallsPerSecond must be a positive number',
          );
        }
        const lists = new WorkflowListQueries(
          temporal,
          temporalReads,
          temporalSchedules,
          sources,
          historyReader,
          logger,
          {
            metrics,
            ...(overviewRatePerSecond !== undefined
              ? { overviewRatePerSecond }
              : {}),
          },
        );
        // Workflows as a permission resource, for the list permission.
        // Modules can add more rules (addPermissionRules). The plugin
        // applies the conditions itself, so there is no getResources.
        permissionsRegistry.addResourceType({
          resourceRef: temporalWorkflowPermissionResourceRef,
          rules: Object.values(temporalWorkflowPermissionRules),
        });
        pluginRouter.use(
          createRouter({
            httpAuth,
            auditor,
            access,
            sources,
            queries,
            lists,
            catalogQueries: new CatalogWorkflowQueries(
              access,
              new WorkflowTypeEntities(catalog, sources, logger),
              queries,
              lists,
              logger,
            ),
          }),
        );
        // After every route, so that it sees the errors of all of them.
        pluginRouter.use(unexpectedErrorHandler(logger));
        httpRouter.use(pluginRouter);
      },
    });
  },
});
