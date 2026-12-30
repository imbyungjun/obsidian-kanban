export type DraftKind = 'new' | 'edit';

export interface DraftStorage {
  load(): Record<string, string> | null;
  save(drafts: Record<string, string>): void;
}

/**
 * Text typed into a card editor that has not been committed to the board yet.
 *
 * Drafts never touch the board file. Editors can disappear without being committed (dragging,
 * switching notes, the file changing on disk), so the text is kept here until it is committed or
 * explicitly cancelled.
 */
export class Drafts {
  private drafts: Map<string, string>;
  private listeners = new Set<() => void>();

  constructor(private storage: DraftStorage) {
    this.drafts = new Map(Object.entries(storage.load() ?? {}));
  }

  /** `id` is the list title for new cards, and the card's committed text for edits. */
  static key(path: string, kind: DraftKind, id: string) {
    return JSON.stringify([path, kind, id]);
  }

  get(key: string): string | undefined {
    return this.drafts.get(key);
  }

  set(key: string, text: string) {
    if (this.drafts.get(key) === text) return;
    this.drafts.set(key, text);
    this.save();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  clear(key: string) {
    if (this.drafts.delete(key)) this.save();
  }

  /** Follows a renamed file or folder. */
  rename(oldPath: string, newPath: string) {
    this.updatePaths(oldPath, (path) => newPath + path.slice(oldPath.length));
  }

  /** Drops the drafts of a deleted file or folder. */
  remove(path: string) {
    this.updatePaths(path, () => null);
  }

  private updatePaths(target: string, change: (path: string) => string | null) {
    let changed = false;

    for (const [key, text] of Array.from(this.drafts)) {
      const [path, kind, id] = JSON.parse(key);
      if (path !== target && !path.startsWith(target + '/')) continue;

      changed = true;
      this.drafts.delete(key);
      const next = change(path);
      if (next !== null) this.drafts.set(Drafts.key(next, kind, id), text);
    }

    if (changed) this.save();
  }

  private save() {
    const drafts: Record<string, string> = {};
    this.drafts.forEach((text, key) => (drafts[key] = text));
    this.storage.save(drafts);
    this.listeners.forEach((listener) => listener());
  }
}
