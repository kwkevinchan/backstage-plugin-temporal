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

// The layers of the published packages (see "Package layers" and "Backend
// layout" in CONTRIBUTING.md). Run with `yarn lint:deps`. Tests are not
// checked: they may reach into any layer, for example to compare a module's
// copy of a rule with the core's.

const COMMON = '^plugins/temporal-common/src';
const NODE = '^plugins/temporal-node/src';
const REACT = '^plugins/temporal-react/src';
const BE = '^plugins/temporal-backend/src';
const FE = '^plugins/temporal/src';
const GRAPH = `${FE}/components/graph`;
const ZIGFLOW = '^plugins/temporal-module-zigflow/src';

/** The gateway classes that the use cases are given. */
const GIVEN_REPOSITORIES = `${BE}/repositories/Temporal(Read|Schedule|Write)Repository\\.ts$`;

/** Files of the frontend that hold logic without React. */
const PURE_FRONTEND = [
  `${FE}/components/timeline/timeline\\.ts$`,
  `${GRAPH}/edgeKind\\.ts$`,
  `${GRAPH}/eventGroups\\.ts$`,
  `${GRAPH}/frameEdge\\.ts$`,
  `${GRAPH}/layout\\.ts$`,
  `${GRAPH}/stackLayout\\.ts$`,
  `${GRAPH}/geometry\\.ts$`,
];

module.exports = {
  forbidden: [
    {
      name: 'temporal-common-is-the-model',
      severity: 'error',
      comment:
        'plugins/temporal-common is shared by frontend and backend: it imports nothing else of this repository, and of other packages only these three.',
      from: { path: `${COMMON}/` },
      to: {
        pathNot: [
          `${COMMON}/`,
          '^node_modules/@backstage/(catalog-model|plugin-permission-common|types)/',
        ],
      },
    },
    {
      name: 'services-do-not-import-repositories',
      severity: 'error',
      comment:
        'Use cases (services/) do not depend on the gateways (repositories/), apart from the repositories they are given (see services-are-given-the-repositories). What both layers need (payload formats, deadlines, error messages) is in lib/.',
      from: { path: `${BE}/services/` },
      to: {
        path: `${BE}/repositories/`,
        pathNot: GIVEN_REPOSITORIES,
      },
    },
    {
      name: 'services-are-given-the-repositories',
      severity: 'error',
      comment:
        'The use cases are given the repositories that the plugin (or the access service factory) creates: TemporalReadRepository for the reads, TemporalScheduleRepository for the schedules, TemporalWriteRepository for the operations. They import their types only, so that they cannot create a second one or call Temporal around them. The repositories have no interface: the classes of the plugin are plain.',
      from: { path: `${BE}/services/` },
      to: {
        path: GIVEN_REPOSITORIES,
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'gateways-do-not-import-use-cases',
      severity: 'error',
      comment:
        'Gateways (repositories/) and what they share with the use cases (lib/) do not depend on the use cases, the routes or the access checks.',
      from: { path: `${BE}/(repositories|lib)/` },
      to: { path: `${BE}/(services|routes|access)/` },
    },
    {
      name: 'services-do-not-import-express',
      severity: 'error',
      comment: 'HTTP belongs to routes/; the use cases do not know it.',
      from: { path: `${BE}/services/` },
      to: { path: '^node_modules/express/' },
    },
    {
      name: 'pure-frontend-files-without-react',
      severity: 'error',
      comment:
        'These files hold logic without React, so that it can be tested and reused outside a component: they reach no component file (.tsx) and no React package.',
      from: { path: PURE_FRONTEND },
      to: {
        path: [
          '\\.tsx$',
          '^node_modules/(react|react-dom|@remixicon/react|@backstage/ui)/',
        ],
        reachable: true,
      },
    },
    {
      name: 'layout-without-react-flow',
      severity: 'error',
      comment:
        'The layout of the graph, with the routes of its arrows, does not depend on the drawing library: an upgrade of React Flow cannot move a box. frameEdge.ts computes the smooth step that React Flow draws itself; its tests compare the two.',
      from: {
        path: [
          `${GRAPH}/eventGroups\\.ts$`,
          `${GRAPH}/frameEdge\\.ts$`,
          `${GRAPH}/geometry\\.ts$`,
          `${GRAPH}/layout\\.ts$`,
          `${GRAPH}/stackLayout\\.ts$`,
        ],
      },
      to: { path: '^node_modules/@xyflow/', reachable: true },
    },
    {
      name: 'only-components-import-react-flow',
      severity: 'error',
      comment:
        'Only component files (.tsx) import React Flow (@xyflow/react and the other packages of @xyflow): no file of logic takes its types or its functions.',
      from: {
        path: '^plugins/[^/]+/src/',
        pathNot: '\\.tsx$',
      },
      to: { path: '^node_modules/@xyflow/' },
    },
    {
      name: 'zigflow-tab-is-given-its-definition-source',
      severity: 'error',
      comment:
        'The Definition tab of the Zigflow module reads the definition file from the DefinitionSource it is given; its components import api.ts for types only, so that a test can give the tab another source. DefinitionContentPage.tsx, which the extensions mount, creates the client of the backend route.',
      from: {
        path: `${ZIGFLOW}/components/`,
        pathNot: `${ZIGFLOW}/components/definition/DefinitionContentPage\\.tsx$`,
      },
      to: {
        path: `${ZIGFLOW}/api\\.ts$`,
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'packages-use-common-entry-points',
      severity: 'error',
      comment:
        'Packages import temporal-common only through its exported entry points (. and ./alpha).',
      from: {
        path: '^plugins/(?!temporal-common/)[^/]+/src/',
      },
      to: {
        path: '^plugins/temporal-common/src/',
        pathNot: [`${COMMON}/(index|alpha)\\.ts$`],
      },
    },
    {
      name: 'packages-use-node-entry-points',
      severity: 'error',
      comment:
        'Packages import temporal-node only through its exported entry points (. and ./alpha).',
      from: {
        path: '^plugins/(?!temporal-node/)[^/]+/src/',
      },
      to: {
        path: '^plugins/temporal-node/src/',
        pathNot: [`${NODE}/(index|alpha)\\.ts$`],
      },
    },
    {
      name: 'packages-use-react-entry-points',
      severity: 'error',
      comment:
        'Packages import temporal-react only through its exported entry points (. and ./alpha).',
      from: {
        path: '^plugins/(?!temporal-react/)[^/]+/src/',
      },
      to: {
        path: '^plugins/temporal-react/src/',
        pathNot: [`${REACT}/(index|alpha)\\.ts$`],
      },
    },
    {
      name: 'modules-use-core-entry-points',
      severity: 'error',
      comment:
        'A module imports the core package of its side only through the entry points the core package exports.',
      from: {
        path: '^plugins/(?!temporal(-backend)?/)[^/]+/src/',
      },
      to: {
        path: '^plugins/temporal(-backend)?/src/',
        pathNot: [
          `${BE}/(index|alpha)\\.ts$`,
          `${FE}/(index|ui)\\.ts$`,
          `${FE}/alpha\\.tsx$`,
        ],
      },
    },
  ],
  options: {
    includeOnly: '^(plugins/[^/]+/src/|node_modules/)',
    exclude: {
      path: ['\\.test\\.tsx?$', '/__testUtils__/', '/setupTests\\.ts$'],
    },
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    combinedDependencies: false,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.d.ts', '.json'],
      mainFields: ['types', 'typings', 'module', 'main'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
