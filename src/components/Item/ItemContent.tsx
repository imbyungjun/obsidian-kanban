import { EditorView } from '@codemirror/view';
import { memo } from 'preact/compat';
import {
  Dispatch,
  StateUpdater,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'preact/hooks';
import { StateManager } from 'src/StateManager';
import { useNestedEntityPath } from 'src/dnd/components/Droppable';
import { Path } from 'src/dnd/types';
import { getEntityFromPath } from 'src/dnd/util/data';
import { Drafts } from 'src/drafts';
import { t } from 'src/lang/helpers';
import { getTaskStatusDone, toggleTaskString } from 'src/parsers/helpers/inlineMetadata';

import { MarkdownEditor, allowNewLine } from '../Editor/MarkdownEditor';
import {
  MarkdownClonedPreviewRenderer,
  MarkdownRenderer,
} from '../MarkdownRenderer/MarkdownRenderer';
import { KanbanContext, SearchContext } from '../context';
import { c, useClickOutside, useDraft, useGetDateColorFn, useGetTagColorFn } from '../helpers';
import { EditState, EditingState, Item, isEditing } from '../types';
import { DateAndTime, RelativeDate } from './DateAndTime';
import { InlineMetadata } from './InlineMetadata';
import {
  constructDatePicker,
  constructMenuDatePickerOnChange,
  constructMenuTimePickerOnChange,
  constructTimePicker,
} from './helpers';

export function useDatePickers(item: Item, explicitPath?: Path) {
  const { stateManager, boardModifiers } = useContext(KanbanContext);
  const path = explicitPath || useNestedEntityPath();

  return useMemo(() => {
    const onEditDate = (e: MouseEvent) => {
      constructDatePicker(
        e.view,
        stateManager,
        { x: e.clientX, y: e.clientY },
        constructMenuDatePickerOnChange({
          stateManager,
          boardModifiers,
          item,
          hasDate: true,
          path,
        }),
        item.data.metadata.date?.toDate()
      );
    };

    const onEditTime = (e: MouseEvent) => {
      constructTimePicker(
        e.view, // Preact uses real events, so this is safe
        stateManager,
        { x: e.clientX, y: e.clientY },
        constructMenuTimePickerOnChange({
          stateManager,
          boardModifiers,
          item,
          hasTime: true,
          path,
        }),
        item.data.metadata.time
      );
    };

    return {
      onEditDate,
      onEditTime,
    };
  }, [boardModifiers, path, item, stateManager]);
}

const autosaveDelay = 1000;

export interface ItemContentProps {
  item: Item;
  setEditState: Dispatch<StateUpdater<EditState>>;
  searchQuery?: string;
  showMetadata?: boolean;
  editState: EditState;
  isStatic: boolean;
}

function checkCheckbox(stateManager: StateManager, title: string, checkboxIndex: number) {
  let count = 0;

  const lines = title.split(/\n\r?/g);
  const results: string[] = [];

  lines.forEach((line) => {
    if (count > checkboxIndex) {
      results.push(line);
      return;
    }

    const match = line.match(/^(\s*>)*(\s*[-+*]\s+?\[)([^\]])(\]\s+)/);

    if (match) {
      if (count === checkboxIndex) {
        const updates = toggleTaskString(line, stateManager.file);
        if (updates) {
          results.push(updates);
        } else {
          const check = match[3] === ' ' ? getTaskStatusDone() : ' ';
          const m1 = match[1] ?? '';
          const m2 = match[2] ?? '';
          const m4 = match[4] ?? '';
          results.push(m1 + m2 + check + m4 + line.slice(match[0].length));
        }
      } else {
        results.push(line);
      }
      count++;
      return;
    }

    results.push(line);
  });

  return results.join('\n');
}

export function Tags({
  tags,
  searchQuery,
  alwaysShow,
}: {
  tags?: string[];
  searchQuery?: string;
  alwaysShow?: boolean;
}) {
  const { stateManager } = useContext(KanbanContext);
  const getTagColor = useGetTagColorFn(stateManager);
  const search = useContext(SearchContext);
  const shouldShow = stateManager.useSetting('move-tags') || alwaysShow;

  if (!tags.length || !shouldShow) return null;

  return (
    <div className={c('item-tags')}>
      {tags.map((tag, i) => {
        const tagColor = getTagColor(tag);

        return (
          <a
            href={tag}
            onClick={(e) => {
              e.preventDefault();

              const tagAction = stateManager.getSetting('tag-action');
              if (search && tagAction === 'kanban') {
                search.search(tag, true);
                return;
              }

              (stateManager.app as any).internalPlugins
                .getPluginById('global-search')
                .instance.openGlobalSearch(`tag:${tag}`);
            }}
            key={i}
            className={`tag ${c('item-tag')} ${
              searchQuery && tag.toLocaleLowerCase().contains(searchQuery) ? 'is-search-match' : ''
            }`}
            style={
              tagColor && {
                '--tag-color': tagColor.color,
                '--tag-background': tagColor.backgroundColor,
              }
            }
          >
            <span>{tag[0]}</span>
            {tag.slice(1)}
          </a>
        );
      })}
    </div>
  );
}

export const ItemContent = memo(function ItemContent({
  item,
  editState,
  setEditState,
  searchQuery,
  showMetadata = true,
  isStatic,
}: ItemContentProps) {
  const { stateManager, filePath, boardModifiers, view } = useContext(KanbanContext);
  const getDateColor = useGetDateColorFn(stateManager);
  const titleRef = useRef<string | null>(null);

  const editorWrapperRef = useRef<HTMLDivElement>();
  const path = useNestedEntityPath();

  const search = useContext(SearchContext);

  // The card's text as last saved by this editor. Paths and ids are positional, so if the file
  // changes under the editor they can end up pointing at a different card.
  const savedRef = useRef<string | null>(null);
  // The card's text when editing began, restored when the edit is discarded.
  const initialRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number>(0);

  const isEditorOpen = !isStatic && isEditing(editState);
  if (isEditorOpen && savedRef.current === null) {
    savedRef.current = item.data.titleRaw;
    initialRef.current = item.data.titleRaw;
  }

  const { drafts } = view.plugin;
  const getDraftKey = (title: string) => Drafts.key(stateManager.file.path, 'edit', title);
  const draft = useDraft(drafts, getDraftKey(isEditorOpen ? savedRef.current : item.data.titleRaw));

  const save = (title: string | null) => {
    if (title === null) return;
    const key = getDraftKey(savedRef.current);

    if (title !== savedRef.current) {
      // Never write over a different card. The text stays available as a draft instead.
      const target = getEntityFromPath(stateManager.state, path) as Item;
      if (target.data.titleRaw !== savedRef.current) return;

      const updated = stateManager.updateItemContent(target, title);
      savedRef.current = updated.data.titleRaw;
      boardModifiers.updateItem(path, updated);
    }

    drafts.clear(key);
  };

  const discard = () => {
    drafts.clear(getDraftKey(savedRef.current));
    save(initialRef.current);
  };

  // An emptied card is more likely a slip than a request to blank it
  const saveOrRestore = () => (titleRef.current === '' ? discard() : save(titleRef.current));

  const autosave = (cm: EditorView) => {
    // Saving updates the search results, which can remove the card being edited
    if (search?.query || !titleRef.current) return;
    if (cm.composing) scheduleAutosave(cm);
    else save(titleRef.current);
  };
  // The editor keeps the callbacks from its first render
  const autosaveRef = useRef(autosave);
  autosaveRef.current = autosave;

  const scheduleAutosave = (cm: EditorView) => {
    activeWindow.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = activeWindow.setTimeout(() => autosaveRef.current(cm), autosaveDelay);
  };

  useEffect(() => () => activeWindow.clearTimeout(saveTimerRef.current), []);

  useEffect(() => {
    if (isStatic) return;
    if (isEditing(editState)) {
      // The editor starts with the draft, so saving without further typing must include it
      if (titleRef.current === null && draft !== undefined) titleRef.current = draft.trim();
      return;
    }

    activeWindow.clearTimeout(saveTimerRef.current);
    if (savedRef.current === null) return;
    if (editState === EditingState.complete) saveOrRestore();
    if (editState === EditingState.discard) discard();
    titleRef.current = null;
    savedRef.current = null;
    initialRef.current = null;
  }, [editState, stateManager, item]);

  useClickOutside(
    () => editorWrapperRef.current?.closest(`.${c('item-content-wrapper')}`),
    () => {
      // Save right away: the click may start a drag, which moves cards
      saveOrRestore();
      titleRef.current = null;
      setEditState(EditingState.cancel);
    },
    isEditorOpen
  );

  const { onEditDate, onEditTime } = useDatePickers(item);
  const onEnter = useCallback(
    (cm: EditorView, mod: boolean, shift: boolean) => {
      if (!allowNewLine(stateManager, mod, shift)) {
        setEditState(EditingState.complete);
        return true;
      }
    },
    [stateManager]
  );

  const onWrapperClick = useCallback(
    (e: MouseEvent) => {
      if (e.targetNode.instanceOf(HTMLElement)) {
        if (e.targetNode.hasClass(c('item-metadata-date'))) {
          onEditDate(e);
        } else if (e.targetNode.hasClass(c('item-metadata-time'))) {
          onEditTime(e);
        }
      }
    },
    [onEditDate, onEditTime]
  );

  const onSubmit = useCallback(() => setEditState(EditingState.complete), []);

  const onEscape = useCallback(() => {
    setEditState(EditingState.complete);
    return true;
  }, [item]);

  const onCheckboxContainerClick = useCallback(
    (e: PointerEvent) => {
      const target = e.target as HTMLElement;

      if (target.hasClass('task-list-item-checkbox')) {
        if (target.dataset.src) {
          return;
        }

        const checkboxIndex = parseInt(target.dataset.checkboxIndex, 10);
        const checked = checkCheckbox(stateManager, item.data.titleRaw, checkboxIndex);
        const updated = stateManager.updateItemContent(item, checked);

        boardModifiers.updateItem(path, updated);
      }
    },
    [path, boardModifiers, stateManager, item]
  );

  if (isEditorOpen) {
    return (
      <div className={c('item-input-wrapper')} ref={editorWrapperRef}>
        <MarkdownEditor
          editState={editState}
          className={c('item-input')}
          onEnter={onEnter}
          onEscape={onEscape}
          onSubmit={onSubmit}
          value={draft ?? item.data.titleRaw}
          onChange={(update) => {
            if (!update.docChanged) return;
            const text = update.state.doc.toString();
            titleRef.current = text.trim();
            const key = getDraftKey(savedRef.current);
            if (titleRef.current === savedRef.current) drafts.clear(key);
            else drafts.set(key, text);
            scheduleAutosave(update.view);
          }}
        />
      </div>
    );
  }

  return (
    <div onClick={onWrapperClick} className={c('item-title')}>
      {!isStatic && draft !== undefined && (
        <div className={c('item-draft')} aria-label={t('Unsaved draft')}>
          {t('Continue draft')}
        </div>
      )}
      {isStatic ? (
        <MarkdownClonedPreviewRenderer
          entityId={item.id}
          className={c('item-markdown')}
          markdownString={item.data.title}
          searchQuery={searchQuery}
          onPointerUp={onCheckboxContainerClick}
        />
      ) : (
        <MarkdownRenderer
          entityId={item.id}
          className={c('item-markdown')}
          markdownString={item.data.title}
          searchQuery={searchQuery}
          onPointerUp={onCheckboxContainerClick}
        />
      )}
      {showMetadata && (
        <div className={c('item-metadata')}>
          <RelativeDate item={item} stateManager={stateManager} />
          <DateAndTime
            item={item}
            stateManager={stateManager}
            filePath={filePath}
            getDateColor={getDateColor}
          />
          <InlineMetadata item={item} stateManager={stateManager} />
          <Tags tags={item.data.metadata.tags} searchQuery={searchQuery} />
        </div>
      )}
    </div>
  );
});
