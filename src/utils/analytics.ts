/**
 * Analytics stub (V1.2 §17). No provider is loaded at MVP (SEC-06). Events carry
 * only codes/ids — never raw values, inputs or project names (SEC-03). Wire a
 * privacy-reviewed provider here later; nothing else needs to change.
 */
export type AnalyticsEvent =
  | 'tool_viewed' | 'calculation_completed' | 'validation_error' | 'comparison_completed'
  | 'export_clicked' | 'related_tool_clicked';

type Props = { toolId?: string; code?: string; format?: string; target?: string };

export function track(event: AnalyticsEvent, props: Props = {}): void {
  const safe: Props = {};
  if (props.toolId) safe.toolId = props.toolId.slice(0, 8);
  if (props.code) safe.code = props.code.slice(0, 40);
  if (props.format) safe.format = props.format.slice(0, 10);
  if (props.target) safe.target = props.target.slice(0, 8);
  if (import.meta.env.DEV) console.debug('[analytics]', event, safe);
}
