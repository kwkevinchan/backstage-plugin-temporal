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
  Component,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import Form from '@rjsf/core';
import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import validator from '@rjsf/validator-ajv8';
import type { JsonObject, JsonValue } from '@backstage/types';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { Text } from '@backstage/ui';
import {
  messageDefinitionExampleArgs,
  JsonMessageArgsField,
  type MessageArgsFieldProps,
} from './shared';
import { isJsonObject } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import { tp } from '../styles';
import {
  type TemporalTranslate,
  temporalTranslationRef,
} from '../../translation';

/** Largest input schema shown as a form: its JSON, in characters. */
export const MAX_SCHEMA_CHARS = 64 * 1024;
/** Deepest input schema shown as a form: objects and arrays inside each other. */
export const MAX_SCHEMA_DEPTH = 32;

function deeperThan(value: unknown, limit: number): boolean {
  if (typeof value !== 'object' || value === null) return false;
  if (limit === 0) return true;
  return Object.values(value).some(v => deeperThan(v, limit - 1));
}

type Unusable = 'tooDeep' | 'tooLarge' | 'notCompiled' | 'formFailed';

/**
 * Why an input schema is not shown as a form, or undefined when it can be.
 * The schema comes from the catalog, so its size is limited, and it is
 * compiled once here: a schema that is not valid, or a page whose Content
 * Security Policy has no `'unsafe-eval'` (ajv compiles schemas with
 * `new Function`), gives the JSON field instead of an error.
 */
function unusableSchema(schema: JsonObject): Unusable | undefined {
  if (deeperThan(schema, MAX_SCHEMA_DEPTH)) {
    return 'tooDeep';
  }
  if (JSON.stringify(schema).length > MAX_SCHEMA_CHARS) {
    return 'tooLarge';
  }
  const { validationError } = validator.rawValidation(schema, undefined);
  return validationError ? 'notCompiled' : undefined;
}

function unusableText(t: TemporalTranslate, reason: Unusable): string {
  switch (reason) {
    case 'tooDeep':
      return t('schemaField.tooDeep', { max: String(MAX_SCHEMA_DEPTH) });
    case 'tooLarge':
      return t('schemaField.tooLarge', { max: String(MAX_SCHEMA_CHARS) });
    case 'notCompiled':
      return t('schemaField.notCompiled');
    default:
      return t('schemaField.formFailed');
  }
}

function FallbackField(props: MessageArgsFieldProps & { reason: Unusable }) {
  const { reason, ...field } = props;
  const { t } = useTranslationRef(temporalTranslationRef);
  return (
    <>
      <Text
        as="p"
        variant="body-small"
        color="secondary"
        data-testid="message-form-fallback"
      >
        {unusableText(t, reason)}
      </Text>
      <JsonMessageArgsField {...field} />
    </>
  );
}

/** Shows `fallback` when the form throws while it renders. */
class FormBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  static getDerivedStateFromError() {
    return { failed: true };
  }

  state = { failed: false };

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * The arguments field of the signal, update and query dialogs: a form for a
 * message definition with an input schema (from `spec.messages`), the JSON field
 * otherwise. The form gives the message's one argument. A schema that is too
 * large or too deep, cannot be compiled, or makes the form fail gives the
 * JSON field with a note.
 *
 * @alpha
 */
export function SchemaArgsField(props: MessageArgsFieldProps) {
  const schema = props.messageDefinition?.inputSchema;
  const reason = useMemo(
    () => (schema ? unusableSchema(schema) : undefined),
    [schema],
  );
  if (!schema) return <JsonMessageArgsField {...props} />;
  if (reason) return <FallbackField {...props} reason={reason} />;
  return (
    <FormBoundary fallback={<FallbackField {...props} reason="formFailed" />}>
      <SchemaForm {...props} schema={schema} />
    </FormBoundary>
  );
}

const DEFAULT_TEXTAREA_ROWS = 4;

function isMultilineStringSchema(node: Record<string, unknown>): boolean {
  if (node.type !== 'string') return false;
  return (
    node['ui:widget'] === 'textarea' ||
    node['x-multiline'] === true ||
    node.multiline === true ||
    node.format === 'textarea' ||
    node.format === 'multiline'
  );
}

function textareaRowsOf(node: Record<string, unknown>): number {
  const uiOpts = node['ui:options'];
  const raw =
    (uiOpts && typeof uiOpts === 'object' && !Array.isArray(uiOpts)
      ? (uiOpts as Record<string, unknown>).rows
      : undefined) ?? node['x-rows'];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.min(20, Math.max(2, Math.floor(raw)));
  }
  return DEFAULT_TEXTAREA_ROWS;
}

/**
 * Derives an RJSF `UiSchema` from JSON Schema metadata so string fields marked
 * with `'ui:widget': 'textarea'`, `'x-multiline': true`, `multiline: true`,
 * or `format: 'textarea' | 'multiline'` render as resizable `<textarea>` inputs.
 */
function buildPropertyUiSchema(node: unknown): UiSchema | undefined {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    return undefined;
  }
  const obj = node as Record<string, unknown>;
  if (isMultilineStringSchema(obj)) {
    return {
      'ui:widget': 'textarea',
      'ui:options': { rows: textareaRowsOf(obj) },
    };
  }
  const out: UiSchema = {};
  let hasEntries = false;
  if (
    obj.properties &&
    typeof obj.properties === 'object' &&
    !Array.isArray(obj.properties)
  ) {
    for (const [key, propSchema] of Object.entries(
      obj.properties as Record<string, unknown>,
    )) {
      const child = buildPropertyUiSchema(propSchema);
      if (child) {
        out[key] = child;
        hasEntries = true;
      }
    }
  }
  if (obj.items) {
    const child = buildPropertyUiSchema(obj.items);
    if (child) {
      out.items = child;
      hasEntries = true;
    }
  }
  return hasEntries ? out : undefined;
}

function SchemaForm(props: MessageArgsFieldProps & { schema: JsonObject }) {
  const { messageDefinition, userEntityRef, onChange } = props;
  const schema = props.schema as RJSFSchema;
  const field = messageDefinition?.userField;
  // rjsf's default ID prefix is `root`, the ID of the element Backstage
  // mounts the app in: the labels would point there.
  const idPrefix = `tp-message-${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const [data, setData] = useState<JsonValue | undefined>(() => {
    const [first] = messageDefinitionExampleArgs(
      messageDefinition,
      userEntityRef,
    );
    return first ?? (schema.type === 'object' ? {} : undefined);
  });
  // The user's reference may come after the form opens.
  useEffect(() => {
    if (!field || !userEntityRef) return;
    setData(current => ({
      ...(isJsonObject(current) ? current : {}),
      [field]: userEntityRef,
    }));
  }, [field, userEntityRef]);
  useEffect(() => {
    const { errors } = validator.validateFormData(data, schema);
    onChange(
      errors.length > 0
        ? { error: errors[0].stack }
        : { args: [data === undefined ? null : data] },
    );
  }, [data, schema, onChange]);
  const uiSchema = useMemo<UiSchema>(() => {
    const derived = buildPropertyUiSchema(schema) ?? {};
    return {
      ...derived,
      'ui:submitButtonOptions': { norender: true },
      ...(field
        ? {
            [field]: {
              ...(typeof derived[field] === 'object' && derived[field] !== null
                ? (derived[field] as UiSchema)
                : {}),
              'ui:readonly': true,
            },
          }
        : {}),
    };
  }, [schema, field]);
  return (
    <div className={tp('tp-schema-form')} data-testid="message-form">
      <Form
        tagName="div"
        idPrefix={idPrefix}
        schema={schema}
        uiSchema={uiSchema}
        formData={data}
        validator={validator}
        liveValidate
        showErrorList={false}
        onChange={event => setData(event.formData as JsonValue | undefined)}
      />
    </div>
  );
}
