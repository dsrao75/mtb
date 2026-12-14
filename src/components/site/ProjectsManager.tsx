import { useCallback, useEffect, useRef, useState } from 'react';
import { indexedDbStore } from '@/storage/store';
import { parseProjectFile, ImportError, type Project } from '@/storage/types';
import { clearPrefs, hasSaveConsent, writePrefs, CONSENT_VERSION } from '@/storage/prefs';
import { toolById, toolPath } from '@/config/tools';

type Msg = { level: 'ok' | 'err'; text: string } | null;

/** FR-07/FR-09/SEC-05: list, open, delete, delete all, export backup and import — all local. */
export default function ProjectsManager() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    indexedDbStore.list().then((p) => { setProjects(p); setUnavailable(false); }).catch(() => { setUnavailable(true); setProjects([]); });
  }, []);
  useEffect(() => { setConsent(hasSaveConsent()); refresh(); }, [refresh]);

  const exportAll = async () => {
    try {
      const file = await indexedDbStore.exportAll();
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `materialtoolbox-projects-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg({ level: 'ok', text: `Exported ${file.projects.length} project(s).` });
    } catch { setMsg({ level: 'err', text: 'Export failed: browser storage is unavailable.' }); }
  };

  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      if (!hasSaveConsent()) { writePrefs({ consentVersion: CONSENT_VERSION }); setConsent(true); }
      const n = await indexedDbStore.importFile(parseProjectFile(await f.text()));
      setMsg({ level: 'ok', text: `Imported ${n} project(s). Results will be recalculated when opened.` });
      refresh();
    } catch (e) {
      setMsg({ level: 'err', text: e instanceof ImportError ? e.message : 'Import failed: the file is invalid or storage is unavailable.' });
    } finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  const removeScenario = async (p: Project, id: string) => {
    const scenarios = p.scenarios.filter((s) => s.id !== id);
    try {
      if (scenarios.length === 0) await indexedDbStore.delete(p.id);
      else await indexedDbStore.save({ ...p, scenarios, updatedAt: new Date().toISOString() });
      refresh();
    } catch { setMsg({ level: 'err', text: 'Could not update storage.' }); }
  };

  const deleteAll = async () => {
    try { await indexedDbStore.deleteAll(); } catch { /* storage may be unavailable */ }
    clearPrefs();
    setConsent(false); setConfirmAll(false); refresh();
    setMsg({ level: 'ok', text: 'All local projects and preferences were deleted from this browser.' });
  };

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm text-slate-700">
          Local saving is <strong>{consent ? 'on' : 'off'}</strong>. Projects live only in this browser and are not encrypted.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportAll} disabled={!projects?.length}>Export backup</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>Import file</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => importFile(e.target.files?.[0])} />
        </div>
      </div>

      <div aria-live="polite">{msg && <p className={`rounded-[10px] px-4 py-2 text-sm font-medium ${msg.level === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-800'}`}>{msg.level === 'ok' ? '✓ ' : '✕ '}{msg.text}</p>}</div>

      {unavailable && <p className="rounded-[10px] bg-amber-50 px-4 py-3 text-sm text-amber-900">! Browser storage is unavailable here (private browsing or blocked by settings). You can still export and import project files from each tool.</p>}

      {projects === null ? (
        <p className="text-slate-600">Loading saved projects…</p>
      ) : projects.length === 0 ? (
        <div className="card blueprint-light p-8 text-center">
          <p className="text-lg font-semibold text-navy-900">No saved projects in this browser</p>
          <p className="mt-1 text-slate-600">Use <strong>Save to my projects</strong> on any tool result, or import a project file.</p>
          <a href="/tools/" className="btn btn-primary mt-4">Open a tool</a>
        </div>
      ) : (
        <ul className="space-y-4">
          {projects.map((p) => (
            <li key={p.id} className="card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <p className="text-xs text-slate-500">Updated {new Date(p.updatedAt).toLocaleString()}</p>
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {p.scenarios.map((s) => {
                  const t = toolById(s.toolId);
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-medium text-navy-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{t.name} · engine v{s.engineVersion} · {new Date(s.savedAt).toLocaleDateString()}</p>
                      </div>
                      <div className="flex gap-2">
                        <a className="btn btn-ghost btn-sm" href={`${toolPath(t)}?project=${encodeURIComponent(p.id)}&scenario=${encodeURIComponent(s.id)}`}>Open</a>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeScenario(p, s.id)} aria-label={`Delete ${s.name} from ${p.name}`}>Delete</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <section className="rounded-[12px] border border-red-200 bg-white p-5" aria-labelledby="danger-h">
        <h2 id="danger-h" className="text-base font-semibold text-red-900">Delete all local data</h2>
        <p className="mt-1 text-sm text-slate-700">Removes every saved project and your preferences from this browser. This cannot be undone — export a backup first if you need one.</p>
        {!confirmAll ? (
          <button type="button" className="btn btn-ghost btn-sm mt-3 border-red-300 text-red-800" onClick={() => setConfirmAll(true)}>Delete all local data…</button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-red-900">Delete everything permanently?</span>
            <button type="button" className="btn btn-sm bg-red-700 text-white hover:bg-red-800" onClick={deleteAll}>Yes, delete all</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmAll(false)}>Cancel</button>
          </div>
        )}
      </section>
    </div>
  );
}
