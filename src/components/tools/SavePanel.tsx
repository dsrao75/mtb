import { useEffect, useState } from 'react';
import type { ToolId } from '@/config/tools';
import { toolById } from '@/config/tools';
import { CONSENT_VERSION, hasSaveConsent, writePrefs } from '@/storage/prefs';
import { indexedDbStore } from '@/storage/store';
import { SCHEMA_VERSION, type Project } from '@/storage/types';
import { uid } from '@/utils/path';
import type { LoadedFrom } from './useToolForm';

interface Props {
  toolId: ToolId;
  engineVersion: string;
  inputs: unknown;
  assumptions: string[];
  onSaved: (l: LoadedFrom) => void;
  onCancel: () => void;
}

/** Opt-in local save (FR-09). Inline panel, not a pop-up. */
export function SavePanel({ toolId, engineVersion, inputs, assumptions, onSaved, onCancel }: Props) {
  const meta = toolById(toolId);
  const [consent, setConsent] = useState(false);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [target, setTarget] = useState('new');
  const [projectName, setProjectName] = useState('');
  const [scenarioName, setScenarioName] = useState(meta.name);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setConsent(hasSaveConsent()); }, []);
  useEffect(() => {
    if (!consent) return;
    indexedDbStore.list().then(setProjects).catch(() => setError('Browser storage is unavailable (private browsing or blocked). Use "Export project file" instead.'));
  }, [consent]);

  if (!consent) {
    return (
      <div className="mt-4 rounded-[10px] border border-slate-200 bg-slate-50 p-4 text-sm" role="region" aria-label="Turn on local saving">
        <p className="font-semibold text-navy-900">Save projects in this browser?</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
          <li>Projects are stored only on this device (IndexedDB). Nothing is sent to a server.</li>
          <li>Browser storage is not encrypted. Avoid saving on shared or public computers.</li>
          <li>Clearing browser data, private windows or storage limits can erase projects — export a backup file for anything important.</li>
          <li>You can delete all local projects at any time from <a href="/projects/">My projects</a>.</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-accent btn-sm" onClick={() => { if (writePrefs({ consentVersion: CONSENT_VERSION })) setConsent(true); else setError('Preferences could not be stored: browser storage is blocked.'); }}>Turn on local saving</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Not now</button>
        </div>
        {error && <p className="mt-2 font-medium text-red-700" role="alert">{error}</p>}
      </div>
    );
  }

  const save = async () => {
    setError(null);
    const now = new Date().toISOString();
    const scName = scenarioName.trim() || meta.name;
    let project: Project | undefined;
    if (target === 'new') {
      const name = projectName.trim();
      if (!name) { setError('Give the project a name.'); return; }
      project = { id: uid('p'), schemaVersion: SCHEMA_VERSION, name: name.slice(0, 120), createdAt: now, updatedAt: now, scenarios: [] };
    } else {
      project = projects?.find((x) => x.id === target);
      if (!project) { setError('Choose a project.'); return; }
    }
    const scenario = { id: uid('s'), toolId, name: scName.slice(0, 120), inputs: JSON.parse(JSON.stringify(inputs)) as Record<string, never>, assumptions, engineVersion, savedAt: now };
    setBusy(true);
    try {
      await indexedDbStore.save({ ...project, updatedAt: now, scenarios: [...project.scenarios, scenario] });
      onSaved({ projectId: project.id, projectName: project.name, scenarioId: scenario.id });
    } catch {
      setError('Saving failed: browser storage is unavailable or full. Use "Export project file" instead.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 space-y-3 rounded-[10px] border border-slate-200 bg-slate-50 p-4 text-sm" role="region" aria-label="Save to my projects">
      <div>
        <label htmlFor="save-target" className="mb-1 block font-medium text-navy-900">Project</label>
        <select id="save-target" className="field-input" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="new">New project…</option>
          {projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {target === 'new' && (
        <div>
          <label htmlFor="save-project-name" className="mb-1 block font-medium text-navy-900">Project name</label>
          <input id="save-project-name" className="field-input" maxLength={120} value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="e.g. Kitchen floor" />
        </div>
      )}
      <div>
        <label htmlFor="save-scenario-name" className="mb-1 block font-medium text-navy-900">Scenario name</label>
        <input id="save-scenario-name" className="field-input" maxLength={120} value={scenarioName} onChange={(e) => setScenarioName(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-accent btn-sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
      </div>
      {error && <p className="font-medium text-red-700" role="alert">{error}</p>}
    </div>
  );
}
