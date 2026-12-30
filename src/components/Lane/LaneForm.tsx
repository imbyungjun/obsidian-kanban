import { EditorView } from '@codemirror/view';
import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/compat';
import { t } from 'src/lang/helpers';
import { parseLaneTitle } from 'src/parsers/helpers/parser';

import { MarkdownEditor, allowNewLine } from '../Editor/MarkdownEditor';
import { KanbanContext } from '../context';
import { c, generateInstanceId, useClickOutside } from '../helpers';
import { LaneTemplate } from '../types';

interface LaneFormProps {
  onNewLane: () => void;
  closeLaneForm: () => void;
}

export function LaneForm({ onNewLane, closeLaneForm }: LaneFormProps) {
  const [shouldMarkAsComplete, setShouldMarkAsComplete] = useState(false);
  const editorRef = useRef<EditorView>();
  const inputRef = useRef<HTMLTextAreaElement>();
  const formRef = useRef<HTMLDivElement>();

  const { boardModifiers, stateManager } = useContext(KanbanContext);

  useLayoutEffect(() => {
    inputRef.current?.focus();
  }, []);

  const createLane = useCallback(
    (cm: EditorView, title: string) => {
      boardModifiers.addLane({
        ...LaneTemplate,
        id: generateInstanceId(),
        children: [],
        data: {
          ...parseLaneTitle(title),
          shouldMarkItemsComplete: shouldMarkAsComplete,
        },
      });

      cm.dispatch({
        changes: {
          from: 0,
          to: cm.state.doc.length,
          insert: '',
        },
      });

      setShouldMarkAsComplete(false);
      onNewLane();
    },
    [onNewLane, setShouldMarkAsComplete, boardModifiers]
  );

  const finish = () => {
    const cm = editorRef.current;
    const title = cm?.state.doc.toString();
    if (title?.trim()) createLane(cm, title);
    closeLaneForm();
  };
  // The editor keeps the callbacks from its first render
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useClickOutside(() => formRef.current, finish, true);

  const editState = useMemo(() => ({ x: 0, y: 0 }), []);
  const onEnter = useCallback(
    (cm: EditorView, mod: boolean, shift: boolean) => {
      if (!allowNewLine(stateManager, mod, shift)) {
        createLane(cm, cm.state.doc.toString());
        return true;
      }
    },
    [createLane]
  );
  const onSubmit = useCallback(
    (cm: EditorView) => createLane(cm, cm.state.doc.toString()),
    [createLane]
  );

  return (
    <div ref={formRef} className={c('lane-form-wrapper')}>
      <div className={c('lane-input-wrapper')}>
        <MarkdownEditor
          className={c('lane-input')}
          editorRef={editorRef}
          editState={editState}
          onEnter={onEnter}
          onEscape={() => finishRef.current()}
          onSubmit={onSubmit}
        />
      </div>
      <div className={c('checkbox-wrapper')}>
        <div className={c('checkbox-label')}>{t('Mark cards in this list as complete')}</div>
        <div
          onClick={() => setShouldMarkAsComplete(!shouldMarkAsComplete)}
          className={`checkbox-container ${shouldMarkAsComplete ? 'is-enabled' : ''}`}
        />
      </div>
      <div className={c('lane-input-actions')}>
        <button
          className={c('lane-action-add')}
          onClick={() => {
            if (editorRef.current) {
              createLane(editorRef.current, editorRef.current.state.doc.toString());
            }
          }}
        >
          {t('Add list')}
        </button>
        <button className={c('lane-action-cancel')} onClick={finish}>
          {t('Done')}
        </button>
      </div>
    </div>
  );
}
