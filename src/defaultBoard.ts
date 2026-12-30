import { App, TFile, normalizePath } from 'obsidian';

import { t } from './lang/helpers';
import { basicFrontmatter, completeString } from './parsers/common';

export const defaultBoardPath = 'Kanban/Default.md';

export function getDefaultBoardPath(setting?: string) {
  const path = normalizePath(setting?.trim() || defaultBoardPath);
  return /\.md$/i.test(path) ? path : `${path}.md`;
}

export function getDefaultBoardContent() {
  const lists = [t('Later'), t('This week'), t('Doing')].map((title) => `## ${title}\n\n\n\n`);
  return `${basicFrontmatter}${lists.join('')}## ${t('Finished')}\n\n${completeString}\n\n`;
}

/** Returns the default board, creating it first if needed. An existing file is never modified. */
export async function ensureDefaultBoard(app: App, path: string): Promise<TFile> {
  const existing = app.vault.getAbstractFileByPath(path);
  if (existing instanceof TFile) return existing;

  const folders = path.split('/').slice(0, -1);
  for (let i = 1; i <= folders.length; i++) {
    const folder = folders.slice(0, i).join('/');
    if (!app.vault.getAbstractFileByPath(folder)) await app.vault.createFolder(folder);
  }

  return app.vault.create(path, getDefaultBoardContent());
}
