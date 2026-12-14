import { type Project, type ProjectFile, makeProjectFile, projectSchema } from './types';

/** Storage interface (V1.2 §09): local implementation now, cloud adapter later. */
export interface ProjectStore {
  save(project: Project): Promise<void>;
  get(id: string): Promise<Project | undefined>;
  list(): Promise<Project[]>;
  delete(id: string): Promise<void>;
  deleteAll(): Promise<void>;
  exportAll(): Promise<ProjectFile>;
  importFile(file: ProjectFile): Promise<number>;
}

export class StorageUnavailableError extends Error {
  constructor(message = 'Browser storage is unavailable (private browsing or blocked by settings).') { super(message); }
}

const DB_NAME = 'materialtoolbox';
const STORE = 'projects';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new StorageUnavailableError());
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(DB_NAME, 1); } catch { return reject(new StorageUnavailableError()); }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new StorageUnavailableError());
    req.onblocked = () => reject(new StorageUnavailableError('Storage is busy in another tab. Close other MaterialToolbox tabs and try again.'));
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
    t.onerror = () => { db.close(); reject(t.error ?? new StorageUnavailableError()); };
    t.onabort = () => { db.close(); reject(t.error ?? new StorageUnavailableError('Storage quota exceeded or write was aborted.')); };
  });
}

export const indexedDbStore: ProjectStore = {
  async save(project) {
    const valid = projectSchema.parse(project);
    await tx('readwrite', (s) => s.put(valid));
  },
  async get(id) {
    const raw = await tx<unknown>('readonly', (s) => s.get(id));
    const r = projectSchema.safeParse(raw);
    return r.success ? r.data : undefined;
  },
  async list() {
    const raw = (await tx<unknown[]>('readonly', (s) => s.getAll())) ?? [];
    return raw
      .map((p) => projectSchema.safeParse(p))
      .filter((r) => r.success)
      .map((r) => r.data!)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async delete(id) { await tx('readwrite', (s) => s.delete(id)); },
  async deleteAll() { await tx('readwrite', (s) => s.clear()); },
  async exportAll() { return makeProjectFile(await this.list()); },
  async importFile(file) {
    for (const p of file.projects) await this.save(p);
    return file.projects.length;
  },
};
