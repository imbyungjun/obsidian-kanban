import { EditorView, ViewUpdate } from '@codemirror/view';
import classcat from 'classcat';
import { Dispatch, StateUpdater, useCallback, useContext, useEffect, useRef } from 'preact/hooks';
import { laneTitleWithMaxItems } from 'src/helpers';

import { MarkdownEditor, allowNewLine } from '../Editor/MarkdownEditor';
import { MarkdownRenderer } from '../MarkdownRenderer/MarkdownRenderer';
import { KanbanContext } from '../context';
import { c, useClickOutside } from '../helpers';
import { EditState, EditingState, isEditing } from '../types';

export interface LaneTitleProps {
  title: string;
  maxItems?: number;
  editState: EditState;
  setEditState: Dispatch<StateUpdater<EditState>>;
  onChange: (str: string) => void;
  id: string;
}

export function LaneLimitCounter({
  maxItems,
  itemCount,
  editState,
}: {
  maxItems: number;
  itemCount: number;
  editState: EditState;
}) {
  const { stateManager } = useContext(KanbanContext);
  const hideCount = stateManager.getSetting('hide-card-count');

  if (hideCount || isEditing(editState)) return null;

  return (
    <div
      className={classcat([
        c('lane-title-count'),
        {
          'wip-exceeded': maxItems && maxItems < itemCount,
        },
      ])}
    >
      {itemCount}
      {maxItems > 0 && (
        <>
          <span className={c('lane-title-count-separator')}>/</span>
          <span className={c('lane-title-count-limit')}>{maxItems}</span>
        </>
      )}
    </div>
  );
}

export function LaneTitle({ maxItems, editState, setEditState, title, onChange }: LaneTitleProps) {
  const { stateManager } = useContext(KanbanContext);
  const elRef = useRef<HTMLDivElement>();
  const titleRef = useRef<string | null>(null);

  const isOpen = isEditing(editState);
  const currentTitle = laneTitleWithMaxItems(title, maxItems);
  // The title when editing began. If the file changes under the editor, this component can end up
  // showing a different list, which must not be renamed.
  const initialRef = useRef<string | null>(null);
  if (isOpen) initialRef.current ??= currentTitle;

  const save = () => {
    if (titleRef.current && initialRef.current === currentTitle) onChange(titleRef.current);
    titleRef.current = null;
  };

  useEffect(() => {
    if (isOpen) return;
    if (editState === EditingState.complete) save();
    titleRef.current = null;
    initialRef.current = null;
  }, [editState]);

  useClickOutside(
    () => elRef.current,
    () => {
      // Save right away: the click may start a drag, which moves lists
      save();
      setEditState(EditingState.cancel);
    },
    isOpen
  );

  const onUpdate = useCallback((update: ViewUpdate) => {
    if (update.docChanged) {
      titleRef.current = update.state.doc.toString().trim();
    }
  }, []);
  const onEnter = useCallback(
    (cm: EditorView, mod: boolean, shift: boolean) => {
      if (!allowNewLine(stateManager, mod, shift)) {
        setEditState(EditingState.complete);
        return true;
      }
    },
    [setEditState, stateManager]
  );
  const onSubmit = useCallback(() => setEditState(EditingState.complete), [setEditState]);

  return (
    <div ref={elRef} className={c('lane-title')}>
      {isOpen ? (
        <MarkdownEditor
          editState={editState}
          className={c('lane-input')}
          onChange={onUpdate}
          onEnter={onEnter}
          onEscape={onSubmit}
          onSubmit={onSubmit}
          value={currentTitle}
        />
      ) : (
        <div className={c('lane-title-text')}>
          <MarkdownRenderer markdownString={title} />
        </div>
      )}
    </div>
  );
}
