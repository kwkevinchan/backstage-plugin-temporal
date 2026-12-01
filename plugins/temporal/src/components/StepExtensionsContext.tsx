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

import { createContext, useContext } from 'react';
import type { TemporalStepExtensionDef } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';

const EMPTY: TemporalStepExtensionDef[] = [];

const StepExtensionsContext = createContext<TemporalStepExtensionDef[]>(EMPTY);

export const StepExtensionsProvider = StepExtensionsContext.Provider;

export function useStepExtensions(
  override?: TemporalStepExtensionDef[],
): TemporalStepExtensionDef[] {
  const fromContext = useContext(StepExtensionsContext);
  return override ?? fromContext;
}
