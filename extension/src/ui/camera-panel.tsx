import { Plus } from '@/src/components/app/icons';
import type { Project, WebcamStyle } from '../domain/model';
import { FieldRow, SliderRow, Segmented, SwitchRow, TileGroup } from '@/src/components/app/app';
import { Button } from '@/src/components/ui/button';
import { cn } from '@/src/lib/utils';
import { Inspector, Section, type Update } from './panels/inspector';

const CORNERS: { id: WebcamStyle['corner']; label: string }[] = [
  { id: 'tl', label: 'Top left' },
  { id: 'tr', label: 'Top right' },
  { id: 'bl', label: 'Bottom left' },
  { id: 'br', label: 'Bottom right' },
];

/** Global webcam style; camera segments on the timeline override it for a range. */
export function CameraPanel({
  project,
  update,
  onAddSegment,
}: {
  project: Project;
  update: Update;
  onAddSegment: () => void;
}) {
  const w = project.webcam;
  const usesBubble =
    w.layout === 'pip' ||
    project.segments.some(
      (s) => s.kind === 'camera' && ['pip', 'small', 'large'].includes(s.layout),
    );
  const set = (patch: Partial<WebcamStyle>, coalesce?: string) =>
    update((p) => ({ ...p, webcam: { ...p.webcam, ...patch } }), coalesce);
  return (
    <Inspector id="camera">
      <Section title="Layout">
        <Segmented
          label="Webcam layout"
          value={w.layout}
          options={[
            { id: 'pip', label: 'Bubble' },
            { id: 'side-by-side', label: 'Side by side' },
            { id: 'stacked', label: 'Stacked' },
          ]}
          onChange={(layout) => set({ layout })}
        />
        {w.layout !== 'pip' && (
          <SliderRow
            label="Camera share"
            thumbLabel="Camera share of the frame"
            min={0.25}
            max={0.5}
            step={0.01}
            value={w.split}
            onChange={(v) => set({ split: v }, 'webcam-split')}
            format={(n) => `${Math.round(n * 100)}%`}
          />
        )}
        {w.layout !== 'pip' && (
          <p className="text-xs text-muted-foreground">The corner determines the camera side.</p>
        )}
      </Section>
      <Section title="Shape">
        <Segmented
          label="Webcam shape"
          value={w.shape}
          options={[
            { id: 'circle', label: 'Circle' },
            { id: 'rounded', label: 'Rounded' },
            { id: 'square', label: 'Square' },
          ]}
          onChange={(shape) => set({ shape })}
        />
      </Section>
      <Section title="Placement">
        <FieldRow label="Corner">
          <TileGroup
            label="Webcam corner"
            className="grid-cols-2 gap-1"
            itemClassName="relative h-8 min-h-0"
            value={w.corner}
            options={CORNERS.map((c) => ({
              id: c.id,
              label: c.label,
              content: (
                <span
                  className={cn(
                    'absolute size-2.5 rounded-sm bg-muted-foreground',
                    c.id[0] === 't' ? 'top-1.5' : 'bottom-1.5',
                    c.id[1] === 'l' ? 'left-1.5' : 'right-1.5',
                    w.corner === c.id && 'bg-primary',
                  )}
                />
              ),
            }))}
            onChange={(corner) => set({ corner })}
          />
        </FieldRow>
        {usesBubble && (
          <SliderRow
            label="Bubble size"
            thumbLabel="Webcam size"
            min={0.1}
            max={0.6}
            step={0.01}
            value={w.size}
            onChange={(v) => set({ size: v }, 'webcam-size')}
            format={(n) => `${Math.round(n * 100)}%`}
          />
        )}
        <SliderRow
          label="Margin"
          thumbLabel="Webcam margin"
          min={0}
          max={0.15}
          step={0.005}
          value={w.margin}
          onChange={(v) => set({ margin: v }, 'webcam-margin')}
          format={(n) => `${Math.round(n * 1000) / 10}%`}
        />
      </Section>
      <Section title="Look">
        <SwitchRow label="Mirror" checked={w.mirror} onChange={(mirror) => set({ mirror })} />
        <SwitchRow label="Shadow" checked={w.shadow} onChange={(shadow) => set({ shadow })} />
        <SwitchRow label="White border" checked={w.border} onChange={(border) => set({ border })} />
      </Section>
      <Section title="Camera segments">
        <Button variant="secondary" onClick={onAddSegment}>
          <Plus /> Add camera segment
        </Button>
      </Section>
    </Inspector>
  );
}
