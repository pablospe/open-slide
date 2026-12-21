import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { CreatedOptions, SelectedTarget } from '@/components/inspector/inspector-provider';
import { isTypingTarget } from '@/lib/keys';
import { useLocale } from '@/lib/use-locale';
import {
  isWrapShortcut,
  type StepActionId,
  type StepInfo,
  stepOp,
  stepRefusalMessage,
} from './step-actions';
import { stepPreview } from './step-preview';
import type { StructureEdit } from './use-editor';
import { readCanvas } from './visual-dom';

type Options = {
  active: boolean;
  inlineEditing: boolean;
  committing: boolean;
  slideId: string;
  selection: SelectedTarget[];
  revision: unknown;
  runEdits: (edits: StructureEdit[], options?: CreatedOptions) => Promise<boolean>;
};

// A location rendered more than once is shared: the server refuses to turn
// one definition into a step for every copy.
function instanceCountOf(target: SelectedTarget): number {
  const root = readCanvas()?.root ?? document;
  return root.querySelectorAll(`[data-slide-loc="${target.line}:${target.column}"]`).length || 1;
}

export function useStepActions({
  active,
  inlineEditing,
  committing,
  slideId,
  selection,
  revision,
  runEdits,
}: Options) {
  const { inspector: t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<StepInfo | null>(null);

  const target = selection.length === 1 ? selection[0] : null;
  const external = !!target && target.anchor.dataset.slideLoc !== `${target.line}:${target.column}`;

  useEffect(() => {
    if (!active) stepPreview.setRevealed(null);
  }, [active]);
  useEffect(() => () => stepPreview.setRevealed(null), []);

  useEffect(() => {
    void revision;
    if (!active || !target || external) {
      setInfo(null);
      return;
    }
    const controller = new AbortController();
    fetch('/__edit/step-info', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        slideId,
        line: target.line,
        column: target.column,
        instanceCount: instanceCountOf(target),
      }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<StepInfo>) : null))
      .then((next) => setInfo(next))
      .catch(() => {
        if (!controller.signal.aborted) setInfo(null);
      });
    return () => controller.abort();
  }, [active, target, external, slideId, revision]);

  const run = useCallback(
    async (id: StepActionId, duration?: number | null) => {
      if (committing || !target) return;
      const refused = info?.actions[id];
      if (refused) {
        toast.error(`${t.stepFailed} ${stepRefusalMessage(t, refused) ?? refused}`);
        return;
      }
      setBusy(true);
      try {
        await runEdits([
          {
            line: target.line,
            column: target.column,
            ops: [stepOp(id, instanceCountOf(target), duration)],
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [committing, target, runEdits, info, t],
  );

  useEffect(() => {
    if (!active || inlineEditing || committing || !target) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        !isWrapShortcut(event) ||
        isTypingTarget(event.target) ||
        document.querySelector('[data-visual-gesture]')
      ) {
        return;
      }
      const el = event.target;
      if (el instanceof Element && el.closest('[role="dialog"], [role="menu"], [role="listbox"]')) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      void run('wrap');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active, inlineEditing, committing, target, run]);

  return useMemo(() => ({ info, run, busy }), [info, run, busy]);
}
