import { EditorView } from '@codemirror/view';
import { Dispatch, StateUpdater, useContext, useEffect, useRef } from 'preact/hooks';
import { Drafts } from 'src/drafts';
import { t } from 'src/lang/helpers';

import { MarkdownEditor, allowNewLine } from '../Editor/MarkdownEditor';
import { getDropAction } from '../Editor/helpers';
import { KanbanContext } from '../context';
import { c, useClickOutside, useDraft } from '../helpers';
import { EditState, EditingState, Item, isEditing } from '../types';

interface ItemFormProps {
  addItems: (items: Item[]) => void;
  laneTitle: string;
  editState: EditState;
  setEditState: Dispatch<StateUpdater<EditState>>;
  hideButton?: boolean;
}

export function ItemForm({
  addItems,
  laneTitle,
  editState,
  setEditState,
  hideButton,
}: ItemFormProps) {
  const { stateManager, view } = useContext(KanbanContext);
  const editorRef = useRef<EditorView>();

  const { drafts } = view.plugin;
  const draftKey = Drafts.key(stateManager.file.path, 'new', laneTitle);
  const draft = useDraft(drafts, draftKey);
  const isOpen = isEditing(editState);
  const formRef = useRef<HTMLDivElement>();

  const close = () => setEditState(EditingState.cancel);
  const cancel = () => {
    drafts.clear(draftKey);
    close();
  };
  useClickOutside(
    () => formRef.current,
    () => {
      const title = editorRef.current?.state.doc.toString();
      if (title?.trim()) createItem(title);
      close();
    },
    isOpen
  );

  useEffect(() => {
    const cm = editorRef.current;
    if (isOpen && cm) cm.dispatch({ selection: { anchor: cm.state.doc.length } });
  }, [isOpen]);

  const createItem = (title: string) => {
    addItems([stateManager.getNewItem(title, ' ')]);
    const cm = editorRef.current;
    if (cm) {
      cm.dispatch({
        changes: {
          from: 0,
          to: cm.state.doc.length,
          insert: '',
        },
      });
    }
  };

  if (isOpen) {
    return (
      <div className={c('item-form')} ref={formRef}>
        <div className={c('item-input-wrapper')}>
          <MarkdownEditor
            editorRef={editorRef}
            editState={{ x: 0, y: 0 }}
            className={c('item-input')}
            placeholder={t('Card title...')}
            onEnter={(cm, mod, shift) => {
              if (!allowNewLine(stateManager, mod, shift)) {
                createItem(cm.state.doc.toString());
                return true;
              }
            }}
            onSubmit={(cm) => {
              createItem(cm.state.doc.toString());
            }}
            onEscape={cancel}
            value={draft}
            onChange={(update) => {
              if (!update.docChanged) return;
              const text = update.state.doc.toString();
              if (text.trim()) drafts.set(draftKey, text);
              else drafts.clear(draftKey);
            }}
          />
        </div>
      </div>
    );
  }

  if (hideButton) return null;

  return (
    <div className={c('item-button-wrapper')}>
      <button
        className={c('new-item-button')}
        onClick={() => setEditState({ x: 0, y: 0 })}
        onDragOver={(e) => {
          if (getDropAction(stateManager, e.dataTransfer)) {
            setEditState({ x: 0, y: 0 });
          }
        }}
      >
        <span className={c('item-button-plus')}>+</span>{' '}
        {t(draft === undefined ? 'Add a card' : 'Continue draft')}
      </button>
    </div>
  );
}
