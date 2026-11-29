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

import { configApiRef, useApi } from '@backstage/core-plugin-api';

/** `temporal.control` settings read by the frontend. */
export interface ControlConfig {
  enabled: boolean;
  allowedSignals: string[];
  allowedUpdates: string[];
  /** Show Pause and Unpause. Defaults to false. */
  pauseEnabled: boolean;
}

export function useControlConfig(): ControlConfig {
  const config = useApi(configApiRef);
  const control = config.getOptionalConfig('temporal.control');
  return {
    enabled: control?.getOptionalBoolean('enabled') ?? true,
    allowedSignals: control?.getOptionalStringArray('allowedSignals') ?? [],
    allowedUpdates: control?.getOptionalStringArray('allowedUpdates') ?? [],
    pauseEnabled: control?.getOptionalBoolean('pauseEnabled') ?? false,
  };
}

/**
 * False when `temporal.control.enabled` is false: the backend then serves
 * no routes that change workflows, so their buttons are not shown.
 */
export function useControlEnabled(): boolean {
  return useControlConfig().enabled;
}
