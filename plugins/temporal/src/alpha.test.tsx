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
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { convertLegacyRouteRef } from '@backstage/core-compat-api';
import {
  ApiBlueprint,
  AppRootElementBlueprint,
  appTreeApiRef,
  coreExtensionData,
  useApi,
} from '@backstage/frontend-plugin-api';
import {
  createExtensionTester,
  mockApis,
  renderInTestApp,
  renderTestApp,
} from '@backstage/frontend-test-utils';
import { permissionApiRef } from '@backstage/plugin-permission-react';
import {
  EntityProvider,
  entityRouteRef,
} from '@backstage/plugin-catalog-react';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  TemporalWorkflowExtensionsApi,
  temporalWorkflowExtensionsApiRef,
} from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import {
  TemporalStepExtensionBlueprint,
  TemporalWorkflowActionBlueprint,
  TemporalWorkflowSectionBlueprint,
} from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import temporalPlugin from './alpha';
import { EntityCardBlueprint } from '@backstage/plugin-catalog-react/alpha';
import {
  checkoutEntity,
  entity,
  mockTemporalApi,
  workflowEntity,
} from './testData';

function PluginInfoProbe({ nodeId }: { nodeId: string }) {
  const appTreeApi = useApi(appTreeApiRef);
  const [packageName, setPackageName] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    const plugin = appTreeApi.getTree().tree.nodes.get(nodeId)?.spec.plugin;
    void plugin?.info().then(
      info => {
        if (!cancelled) setPackageName(info.packageName);
      },
      err => {
        if (!cancelled) setPackageName(`error: ${err}`);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [appTreeApi, nodeId]);
  return packageName ? (
    <span data-testid="plugin-pkg">{packageName}</span>
  ) : null;
}

describe('temporal (new frontend system)', () => {
  it('exports a frontend plugin with title and icon', () => {
    expect(temporalPlugin.id).toBe('temporal');
    expect(temporalPlugin.title).toBe('Temporal');
    expect(temporalPlugin.icon).toBeTruthy();
  });

  it('renders the Temporal page and resolves package info inside a test app', async () => {
    renderTestApp({
      features: [temporalPlugin],
      extensions: [
        AppRootElementBlueprint.make({
          name: 'info-probe',
          params: { element: <PluginInfoProbe nodeId="page:temporal" /> },
        }),
      ],
      apis: [
        [temporalApiRef, mockTemporalApi()],
        [permissionApiRef, mockApis.permission()],
      ],
      mountedRoutes: {
        '/catalog/:namespace/:kind/:name':
          convertLegacyRouteRef(entityRouteRef),
      },
      initialRouteEntries: ['/temporal?tab=executions'],
    });
    expect(
      await screen.findByRole(
        'grid',
        { name: 'Workflow executions' },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText('order-1')).toBeInTheDocument();
    expect(await screen.findByTestId('plugin-pkg')).toHaveTextContent(
      '@kwkevinchan/backstage-plugin-temporal',
    );
  }, 15_000);

  it('adds the Temporal page with a title and icon for the sidebar', () => {
    const tester = createExtensionTester(
      temporalPlugin.getExtension('page:temporal'),
    );
    expect(tester.get(coreExtensionData.routePath)).toBe('/temporal');
    expect(tester.get(coreExtensionData.title)).toBe('Temporal');
    expect(tester.get(coreExtensionData.icon)).toBeTruthy();
  });

  it('lets an app override an extension of the plugin by its ID', () => {
    // The extensions are not exported by name: the app takes them from the
    // plugin and installs the plugin with the override (see the README).
    const overridden = temporalPlugin.withOverrides({
      extensions: [
        temporalPlugin
          .getExtension('page:temporal')
          .override({ params: { path: '/pipelines', title: 'Pipelines' } }),
      ],
    });
    expect(overridden.id).toBe('temporal');
    const page = createExtensionTester(
      overridden.getExtension('page:temporal'),
    );
    expect(page.get(coreExtensionData.routePath)).toBe('/pipelines');
    expect(page.get(coreExtensionData.title)).toBe('Pipelines');
    // The other extensions stay as they are.
    const original = createExtensionTester(
      overridden.getExtension('entity-content:temporal'),
    );
    expect(original.get(coreExtensionData.routePath)).toBe('temporal');
    // The plugin itself is not changed.
    expect(
      createExtensionTester(temporalPlugin.getExtension('page:temporal')).get(
        coreExtensionData.routePath,
      ),
    ).toBe('/temporal');
  });

  it('lets an app replace the client of the plugin', () => {
    const client = mockTemporalApi();
    const overridden = temporalPlugin.withOverrides({
      extensions: [
        temporalPlugin.getExtension('api:temporal').override({
          params: defineParams =>
            defineParams({
              api: temporalApiRef,
              deps: {},
              factory: () => client,
            }),
        }),
      ],
    });
    const factory = createExtensionTester(
      overridden.getExtension('api:temporal'),
    ).get(ApiBlueprint.dataRefs.factory);
    expect(factory.api.id).toBe(temporalApiRef.id);
    expect(factory.factory({})).toBe(client);
  });

  it('shows the workflow summary card on TemporalWorkflow entities only', () => {
    const card = createExtensionTester(
      temporalPlugin.getExtension('entity-card:temporal/workflow-summary'),
    );
    const filter = card.get(EntityCardBlueprint.dataRefs.filterFunction)!;
    expect(filter(workflowEntity)).toBe(true);
    expect(filter(entity)).toBe(false);
    const related = createExtensionTester(
      temporalPlugin.getExtension('entity-card:temporal/related-workflows'),
    ).get(EntityCardBlueprint.dataRefs.filterFunction)!;
    expect(related(checkoutEntity)).toBe(true);
    expect(related(entity)).toBe(false);
  });

  it('collects blueprint actions and sections in the shared extensions API', () => {
    const action = TemporalWorkflowActionBlueprint.make({
      name: 'approve',
      params: {
        loader: async () => props =>
          <button type="button">Approve {props.workflow.workflowId}</button>,
      },
    });
    const section = TemporalWorkflowSectionBlueprint.make({
      name: 'approvals',
      params: {
        title: 'Approvals',
        loader: async () => () => <div>No approvals yet</div>,
      },
    });
    const stepExt = TemporalStepExtensionBlueprint.make({
      name: 'custom-steps',
      params: {
        extension: {
          id: 'custom-steps',
          matches: () => false,
        },
      },
    });
    const factory = createExtensionTester(
      temporalPlugin.getExtension('api:temporal/workflow-extensions'),
    )
      .add(action)
      .add(section)
      .add(stepExt)
      .get(ApiBlueprint.dataRefs.factory);
    expect(factory.api.id).toBe(temporalWorkflowExtensionsApiRef.id);
    const api = factory.factory({}) as TemporalWorkflowExtensionsApi;
    expect(api.getActions().map(a => a.id)).toEqual([
      'temporal-workflow-action:approve',
    ]);
    expect(api.getSections().map(s => [s.id, s.title])).toEqual([
      ['temporal-workflow-section:approvals', 'Approvals'],
    ]);
    expect(api.getStepExtensions?.().map(s => s.id)).toEqual(['custom-steps']);
  });

  it('shows the shared actions and sections on the entity tab and the Temporal page', async () => {
    const extensions: TemporalWorkflowExtensionsApi = {
      getListActions: () => [],
      getScheduleActions: () => [],
      getActions: () => [
        {
          id: 'approve',
          component: props => (
            <button type="button">Approve {props.workflow.workflowId}</button>
          ),
        },
      ],
      getSections: () => [
        {
          id: 'approvals',
          title: 'Approvals',
          component: () => <div>No approvals yet</div>,
        },
      ],
    };
    for (const id of ['entity-content:temporal', 'page:temporal']) {
      const element = createExtensionTester(
        temporalPlugin.getExtension(id as 'page:temporal'),
      ).get(coreExtensionData.reactElement);
      const { unmount } = renderInTestApp(
        <EntityProvider entity={entity}>{element}</EntityProvider>,
        {
          apis: [
            [temporalApiRef, mockTemporalApi()],
            [temporalWorkflowExtensionsApiRef, extensions],
            [permissionApiRef, mockApis.permission()],
          ],
          initialRouteEntries: [
            '/namespaces/default/workflows/payment-1/runs/run-2',
          ],
        },
      );
      // The page loads its parts lazily; slow under a full parallel run.
      expect(
        await screen.findByRole(
          'button',
          { name: 'Approve payment-1' },
          { timeout: 10_000 },
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('tab', { name: 'Approvals' }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it('restores and updates tab and step URL query params on both entity tab and Temporal page', async () => {
    function LocationProbe() {
      const location = useLocation();
      const type = useNavigationType();
      return (
        <>
          <span data-testid="alpha-location">{`${location.pathname}${location.search}`}</span>
          <span data-testid="alpha-nav">{type}</span>
        </>
      );
    }
    const extensions: TemporalWorkflowExtensionsApi = {
      getListActions: () => [],
      getScheduleActions: () => [],
      getActions: () => [{ id: 'probe', component: LocationProbe }],
      getSections: () => [],
    };
    for (const id of ['entity-content:temporal', 'page:temporal']) {
      const element = createExtensionTester(
        temporalPlugin.getExtension(id as 'page:temporal'),
      ).get(coreExtensionData.reactElement);
      const first = renderInTestApp(
        <EntityProvider entity={entity}>{element}</EntityProvider>,
        {
          apis: [
            [temporalApiRef, mockTemporalApi()],
            [temporalWorkflowExtensionsApiRef, extensions],
            [permissionApiRef, mockApis.permission()],
          ],
          initialRouteEntries: [
            '/namespaces/default/workflows/payment-1/runs/run-2?tab=details&step=activity-11',
          ],
        },
      );
      expect(
        await screen.findByRole(
          'tab',
          { name: 'Details' },
          { timeout: 10_000 },
        ),
      ).toHaveAttribute('aria-selected', 'true');
      expect(await screen.findByTestId('step-drawer')).toHaveTextContent(
        'Card declined',
      );
      await userEvent.click(screen.getByRole('tab', { name: 'Events' }));
      expect(screen.getByTestId('alpha-location')).toHaveTextContent(
        '/namespaces/default/workflows/payment-1/runs/run-2?tab=events&step=activity-11',
      );
      expect(screen.getByTestId('alpha-nav')).toHaveTextContent('REPLACE');
      await userEvent.click(
        screen.getByRole('button', { name: 'Close step details' }),
      );
      expect(screen.getByTestId('alpha-location')).toHaveTextContent(
        '/namespaces/default/workflows/payment-1/runs/run-2?tab=events',
      );
      expect(screen.queryByTestId('step-drawer')).not.toBeInTheDocument();
      first.unmount();

      // Unknown tab/step fall back cleanly without error.
      const fallback = renderInTestApp(
        <EntityProvider entity={entity}>{element}</EntityProvider>,
        {
          apis: [
            [temporalApiRef, mockTemporalApi()],
            [temporalWorkflowExtensionsApiRef, extensions],
            [permissionApiRef, mockApis.permission()],
          ],
          initialRouteEntries: [
            '/namespaces/default/workflows/payment-1/runs/run-2?tab=unknown&step=missing',
          ],
        },
      );
      expect(
        await screen.findByRole('tab', { name: 'Steps' }, { timeout: 10_000 }),
      ).toHaveAttribute('aria-selected', 'true');
      expect(screen.queryByTestId('step-drawer')).not.toBeInTheDocument();
      fallback.unmount();
    }
  });
});
