import { z } from 'zod';
import type { ToolId } from '@/config/tools';

export const SCHEMA_VERSION = 1;
export const FILE_FORMAT = 'materialtoolbox-projects';
/** Proposed import size limit (V1.2 §10). */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const TOOL_IDS = [
  'MT-01', 'MT-02', 'MT-03', 'MT-04', 'MT-05', 'MT-06', 'MT-07', 'MT-08', 'MT-09', 'MT-10',
  'MT-11', 'MT-12', 'MT-13', 'MT-14', 'MT-15', 'MT-16', 'MT-17', 'MT-18', 'MT-19', 'MT-20',
] as const satisfies readonly ToolId[];

/** Inputs are persisted exactly as typed: JSON-safe strings, booleans, arrays and objects. */
type Json = string | boolean | null | Json[] | { [k: string]: Json };
const json: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string().max(2000), z.boolean(), z.null(), z.array(json).max(200), z.record(z.string().max(64), json)]),
);

const isoDate = z.string().max(40).refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date');

export const scenarioSchema = z.object({
  id: z.string().min(1).max(64),
  toolId: z.enum(TOOL_IDS),
  name: z.string().max(120),
  inputs: z.record(z.string().max(64), json),
  assumptions: z.array(z.string().max(500)).max(50),
  engineVersion: z.string().max(20),
  savedAt: isoDate,
});

export const projectSchema = z.object({
  id: z.string().min(1).max(64),
  schemaVersion: z.literal(SCHEMA_VERSION),
  name: z.string().min(1).max(120),
  createdAt: isoDate,
  updatedAt: isoDate,
  scenarios: z.array(scenarioSchema).max(100),
});

export const projectFileSchema = z.object({
  format: z.literal(FILE_FORMAT),
  schemaVersion: z.number().int(),
  exportedAt: isoDate,
  projects: z.array(projectSchema).max(200),
});

export type Scenario = z.infer<typeof scenarioSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectFile = z.infer<typeof projectFileSchema>;

export class ImportError extends Error {}

/**
 * Validate an imported file: size, JSON, format, version and every value.
 * Imported content is only ever parsed as data, never executed. Stored totals
 * are ignored: results are always recomputed from inputs.
 */
export function parseProjectFile(text: string): ProjectFile {
  if (new Blob([text]).size > MAX_IMPORT_BYTES) throw new ImportError('File is larger than 2 MB.');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new ImportError('File is not valid JSON.'); }
  const migrated = migrate(raw);
  const r = projectFileSchema.safeParse(migrated);
  if (!r.success) throw new ImportError('File is not a valid MaterialToolbox project export.');
  return r.data;
}

/** Explicit migrations by schemaVersion. Only version 1 exists today. */
export function migrate(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const v = (raw as { schemaVersion?: unknown }).schemaVersion;
  if (typeof v === 'number' && v > SCHEMA_VERSION) throw new ImportError('This file was made by a newer version of MaterialToolbox.');
  return raw;
}

export function makeProjectFile(projects: Project[]): ProjectFile {
  return { format: FILE_FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), projects };
}
