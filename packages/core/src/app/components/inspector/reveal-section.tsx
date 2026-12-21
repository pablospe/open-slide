import { ArrowDown, ArrowUp, Eye, ListMinus, ListPlus, Minus, Timer } from 'lucide-react';
import { IconAction, NumberField, PropertyRow, Section } from '@/components/panel/panel-fields';
import { Slider } from '@/components/ui/slider';
import { stepRefusalMessage } from '@/lib/inspector/step-actions';
import { stepPreview, useStepPreview } from '@/lib/inspector/step-preview';
import { format, useLocale } from '@/lib/use-locale';
import { useInspector } from './inspector-provider';

const DEFAULT_FADE_MS = 180;
const HINT = 'text-[11px] leading-relaxed text-muted-foreground';

export function RevealSection() {
  const { steps, committing } = useInspector();
  const { inspector: t } = useLocale();
  const { info, busy } = steps;
  const disabled = committing || busy || !info;

  const status = !info
    ? null
    : info.inStep
      ? info.index !== null && info.count !== null
        ? format(t.stepStatus, { index: info.index, count: info.count })
        : t.stepLoose
      : t.notAStep;
  const wrapRefusal = info && !info.inStep ? stepRefusalMessage(t, info.actions.wrap) : null;

  return (
    <Section
      title={t.revealSection}
      action={
        <>
          {info?.inStep && (
            <>
              <IconAction
                label={t.moveStepEarlier}
                icon={ArrowUp}
                disabled={disabled || !!info.actions.earlier}
                onClick={() => void steps.run('earlier')}
              />
              <IconAction
                label={t.moveStepLater}
                icon={ArrowDown}
                disabled={disabled || !!info.actions.later}
                onClick={() => void steps.run('later')}
              />
            </>
          )}
          {info?.inStep ? (
            <IconAction
              label={t.unwrapStep}
              icon={ListMinus}
              disabled={disabled || !!info.actions.unwrap}
              onClick={() => void steps.run('unwrap')}
            />
          ) : (
            <IconAction
              label={t.wrapInStep}
              icon={ListPlus}
              disabled={disabled || !!info?.actions.wrap}
              onClick={() => void steps.run('wrap')}
            />
          )}
        </>
      }
    >
      {status && (
        <p className={HINT} data-step-status>
          {status}
        </p>
      )}
      {wrapRefusal && (
        <p className={HINT} data-step-refusal>
          {wrapRefusal}
        </p>
      )}
      {info?.inStep && !info.actions.duration && (
        <PropertyRow>
          <NumberField
            icon={Timer}
            suffix="ms"
            label={t.stepDuration}
            value={info.duration ?? DEFAULT_FADE_MS}
            min={0}
            max={60000}
            disabled={disabled}
            onChange={(value) => void steps.run('duration', Math.round(value))}
            className="col-span-2"
          />
          {info.duration !== null && (
            <IconAction
              label={format(t.removeProperty, { name: t.stepDuration })}
              icon={Minus}
              disabled={disabled}
              onClick={() => void steps.run('duration', null)}
            />
          )}
        </PropertyRow>
      )}
      <StepScrubber />
    </Section>
  );
}

function StepScrubber() {
  const { inspector: t } = useLocale();
  const { revealed, aggregate } = useStepPreview();
  const count = aggregate.stepCount;
  const previewing = revealed !== null;

  if (count === 0 && !previewing) return null;
  const shown = previewing ? Math.min(revealed, count) : count;
  return (
    <div className="flex h-7 items-center gap-2" data-step-preview>
      <IconAction
        label={t.stepPreview}
        icon={Eye}
        pressed={previewing}
        onClick={() => stepPreview.setRevealed(previewing ? null : count)}
      />
      <Slider
        aria-label={t.stepPreview}
        min={0}
        max={Math.max(count, 1)}
        step={1}
        value={[shown]}
        disabled={!previewing}
        onValueChange={(value) => {
          const next = Array.isArray(value) ? value[0] : value;
          if (typeof next === 'number') stepPreview.setRevealed(next);
        }}
      />
      <span
        className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground"
        data-step-preview-status
      >
        {format(t.stepPreviewStatus, { revealed: shown, count })}
      </span>
    </div>
  );
}
