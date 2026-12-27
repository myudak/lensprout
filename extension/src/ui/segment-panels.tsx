import { useRef } from 'react';
import { Trash2 } from '@/src/components/app/icons';
import {
  FULL_FRAME,
  SPEEDS,
  clamp,
  seconds,
  us,
  type Project,
  type Recording,
  type Rect,
  type Segment,
  CAMERA_LAYOUTS,
  type CameraLayout,
} from '../domain/model';
import { isFullFrame } from '../domain/crop';
import {
  FieldRow,
  SliderRow,
  IconAction,
  NumberField,
  Segmented,
  SwitchRow,
  Choice,
  ColorPicker,
} from '@/src/components/app/app';
import { FrameMask, frameStyle, nudge } from './panels/geometry';
import { Textarea } from '@/src/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/src/components/ui/toggle-group';
import { cn } from '@/src/lib/utils';
import { Block, Inspector, Section, type Update } from './panels/inspector';
import { KIND_INFO } from './kinds';
import { LAYOUT_LABELS } from './Timeline';

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';
/**
 * A frame thumbnail (drawn by the editor through `canvasRef`) with a draggable, resizable
 * rectangle. Emits previews while dragging and a final value on release.
 */
export function RectEditor({
  canvasRef,
  aspect,
  rect,
  label,
  minimum = 0.05,
  onCancel,
  onChange,
}: {
  canvasRef: (canvas: HTMLCanvasElement | null) => void;
  aspect: number;
  rect: Rect;
  label: string;
  minimum?: number;
  onCancel: () => void;
  onChange: (rect: Rect, done: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    drag = useRef<{ handle: Handle; x: number; y: number; start: Rect } | null>(null);
  const adjust = (s: Rect, handle: Handle, dx: number, dy: number): Rect => {
    if (handle === 'move')
      return { ...s, x: clamp(s.x + dx, 0, 1 - s.width), y: clamp(s.y + dy, 0, 1 - s.height) };
    let left = s.x,
      top = s.y,
      right = s.x + s.width,
      bottom = s.y + s.height;
    if (handle.includes('w')) left = clamp(left + dx, 0, right - minimum);
    if (handle.includes('e')) right = clamp(right + dx, left + minimum, 1);
    if (handle.includes('n')) top = clamp(top + dy, 0, bottom - minimum);
    if (handle.includes('s')) bottom = clamp(bottom + dy, top + minimum, 1);
    return { x: left, y: top, width: right - left, height: bottom - top };
  };
  const next = (e: React.PointerEvent): Rect => {
    const d = drag.current!,
      r = box.current!.getBoundingClientRect();
    return adjust(d.start, d.handle, (e.clientX - d.x) / r.width, (e.clientY - d.y) / r.height);
  };
  const start = (handle: Handle) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, start: rect };
  };
  const corners = {
    nw: '-top-1 -left-1 cursor-nwse-resize',
    ne: '-top-1 -right-1 cursor-nesw-resize',
    sw: '-bottom-1 -left-1 cursor-nesw-resize',
    se: '-bottom-1 -right-1 cursor-nwse-resize',
  } as const;
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className={cn(frameStyle, 'my-1')}
      tabIndex={0}
      aria-description="Arrow keys move the frame. Hold Alt to resize and Shift for larger steps."
      onKeyDown={(e) => {
        const delta = nudge(e);
        if (delta) onChange(adjust(rect, e.altKey ? 'se' : 'move', delta.x, delta.y), true);
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(next(e), false);
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        const value = next(e);
        drag.current = null;
        onChange(value, true);
      }}
      onPointerCancel={() => {
        if (drag.current) onCancel();
        drag.current = null;
      }}
      style={{ paddingTop: `${100 / aspect}%` }}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full rounded-md" />
      <FrameMask rect={rect} />
      <div
        className="absolute cursor-move border border-white outline outline-black/70"
        style={{
          left: `${rect.x * 100}%`,
          top: `${rect.y * 100}%`,
          width: `${rect.width * 100}%`,
          height: `${rect.height * 100}%`,
        }}
        onPointerDown={start('move')}
      >
        {(Object.keys(corners) as (keyof typeof corners)[]).map((corner) => (
          <span
            key={corner}
            className={cn(
              'absolute size-2 rounded-[2px] border border-black/80 bg-white after:absolute after:-inset-1',
              corners[corner],
            )}
            onPointerDown={start(corner)}
          />
        ))}
      </div>
    </div>
  );
}

const pct = (n: number) => Math.round(n * 1000) / 10;
/** Numeric rectangle fields (percent), the accessible alternative to dragging. */
function RectFields({
  rect,
  prefix,
  minimum,
  onRect,
}: {
  rect: Rect;
  prefix: string;
  minimum: number;
  onRect: (rect: Rect) => void;
}) {
  const set = (patch: Partial<Rect>) => {
    const r = { ...rect, ...patch };
    const width = clamp(r.width, minimum, 1),
      height = clamp(r.height, minimum, 1);
    onRect({ x: clamp(r.x, 0, 1 - width), y: clamp(r.y, 0, 1 - height), width, height });
  };
  return (
    <div className="grid grid-cols-1 gap-2">
      <NumberField
        label={`${prefix} left (%)`}
        displayLabel="Left"
        suffix="%"
        value={pct(rect.x)}
        step={0.5}
        onValue={(n) => set({ x: n / 100 })}
      />
      <NumberField
        label={`${prefix} top (%)`}
        displayLabel="Top"
        suffix="%"
        value={pct(rect.y)}
        step={0.5}
        onValue={(n) => set({ y: n / 100 })}
      />
      <NumberField
        label={`${prefix} width (%)`}
        displayLabel="Width"
        suffix="%"
        value={pct(rect.width)}
        step={0.5}
        onValue={(n) => set({ width: n / 100 })}
      />
      <NumberField
        label={`${prefix} height (%)`}
        displayLabel="Height"
        suffix="%"
        value={pct(rect.height)}
        step={0.5}
        onValue={(n) => set({ height: n / 100 })}
      />
    </div>
  );
}

/** Most frequent browser viewport seen during a screen/window capture. */
export function autoCrop(recording: Recording): Rect | undefined {
  const best = recording.viewports?.[0]?.rect;
  if (!best) return undefined;
  const x = clamp(best.x),
    y = clamp(best.y);
  return { x, y, width: clamp(best.width, 0.1, 1 - x), height: clamp(best.height, 0.1, 1 - y) };
}

export function CropPanel({
  project,
  recording,
  fullmapRef,
  update,
  preview,
  cancelPreview,
}: {
  project: Project;
  recording: Recording;
  fullmapRef: (canvas: HTMLCanvasElement | null) => void;
  update: Update;
  cancelPreview: () => void;
  preview: (change: (p: Project) => Project) => void;
}) {
  const crop = project.composition.crop,
    auto = autoCrop(recording);
  const setCrop = (rect: Rect, done = true) => {
    const change = (p: Project) => ({ ...p, composition: { ...p.composition, crop: rect } });
    if (done) update(change);
    else preview(change);
  };
  const same = (a?: Rect) => !!a && JSON.stringify(a) === JSON.stringify(crop);
  return (
    <Inspector id="crop">
      <Section title="Crop">
        <ToggleGroup
          aria-label="Crop preset"
          variant="segmented"
          spacing={1}
          className="w-full"
          value={isFullFrame(crop) ? ['none'] : same(auto) ? ['browser'] : []}
          onValueChange={([choice]) => {
            if (choice === 'none') setCrop({ ...FULL_FRAME });
            if (choice === 'browser' && auto) setCrop(auto);
          }}
        >
          <ToggleGroupItem value="none">None</ToggleGroupItem>
          <ToggleGroupItem value="browser" className="basis-auto" disabled={!auto}>
            Crop browser bars
          </ToggleGroupItem>
        </ToggleGroup>
        {!auto && (
          <p className="text-xs text-muted-foreground">
            {recording.source === 'tab'
              ? 'Tab recordings already exclude browser bars.'
              : recording.source === 'file'
                ? 'Imported videos have no page data. Crop manually.'
                : 'No web page detected. Crop manually.'}
          </p>
        )}
        <RectEditor
          onCancel={cancelPreview}
          canvasRef={fullmapRef}
          aspect={recording.width / recording.height}
          rect={crop}
          minimum={0.1}
          label="Crop area. Drag the frame or its corners."
          onChange={setCrop}
        />
        <RectFields rect={crop} prefix="Crop" minimum={0.1} onRect={(r) => setCrop(r)} />
        <p className="text-xs text-muted-foreground">
          Cropping repositions fixed zooms and blur areas.
        </p>
      </Section>
    </Inspector>
  );
}

export function SegmentPanel({
  project,
  recording,
  selected,
  minimapRef,
  update,
  preview,
  cancelPreview,
  onDelete,
}: {
  project: Project;
  recording: Recording;
  selected: Segment[];
  minimapRef: (canvas: HTMLCanvasElement | null) => void;
  update: Update;
  cancelPreview: () => void;
  preview: (change: (p: Project) => Project) => void;
  onDelete: () => void;
}) {
  if (!selected.length)
    return (
      <Block>
        <p className="text-xs text-muted-foreground">
          Select a segment on the timeline to edit it.
        </p>
      </Block>
    );
  if (selected.length !== 1)
    return (
      <Block>
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{selected.length} segments selected</span>
          <IconAction label="Delete" icon={Trash2} onClick={onDelete} />
        </div>
      </Block>
    );
  const s = selected[0]!;
  const info = KIND_INFO[s.kind];
  const edit = (patch: Partial<Segment>, coalesce?: string, done = true) => {
    const change = (p: Project) => ({
      ...p,
      segments: p.segments.map((x) => (x.id === s.id ? ({ ...x, ...patch } as Segment) : x)),
    });
    if (done) update(change, coalesce);
    else preview(change);
  };
  const crop = project.composition.crop;
  return (
    <Inspector key={s.kind} id={`segment-${s.kind}`}>
      <Block>
        <div className="flex min-h-8 items-center gap-2">
          <span className="font-medium">{info.label}</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {seconds(s.startUs).toFixed(2)}–{seconds(s.endUs).toFixed(2)} s · track {s.track + 1}
          </span>
          <span className="flex-1" />
          <IconAction label="Delete segment" icon={Trash2} onClick={onDelete} />
        </div>
        {s.kind === 'cut' && (
          <p className="text-xs text-muted-foreground">Preview and export skip this range.</p>
        )}
      </Block>
      {s.kind === 'speed' && (
        <Section title="Speed">
          <ToggleGroup
            aria-label="Segment speed"
            value={[String(s.speed)]}
            onValueChange={(v) => v[0] && edit({ speed: Number(v[0]) })}
            variant="segmented"
            spacing={1}
            className="grid w-full grid-cols-3"
          >
            {SPEEDS.map((v) => (
              <ToggleGroupItem key={v} value={String(v)}>
                {v}×
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-xs text-muted-foreground">Changing speed also changes audio pitch.</p>
        </Section>
      )}
      {s.kind === 'audio' && (
        <Section title="Volume">
          <SwitchRow
            label="Mute this range"
            checked={s.volume === 0}
            onChange={(mute) => edit({ volume: mute ? 0 : 1 })}
          />
          <SliderRow
            label="Volume"
            thumbLabel="Segment volume"
            min={0}
            max={1}
            step={0.05}
            value={s.volume}
            onChange={(v) => edit({ volume: v }, 'volume')}
            format={(n) => `${Math.round(n * 100)}%`}
          />
        </Section>
      )}
      {s.kind === 'text' && (
        <Section title="Text">
          <Textarea
            aria-label="Text content"
            rows={3}
            maxLength={200}
            value={s.text}
            onChange={(e) => edit({ text: e.target.value }, 'text')}
          />
          <FieldRow label="Style">
            <Segmented
              label="Text style"
              value={s.style}
              options={[
                { id: 'pill', label: 'Pill' },
                { id: 'box', label: 'Box' },
                { id: 'plain', label: 'Plain' },
              ]}
              onChange={(style) => edit({ style })}
            />
          </FieldRow>
          <SliderRow
            label="Size"
            thumbLabel="Text size"
            min={16}
            max={160}
            step={2}
            value={s.size}
            onChange={(v) => edit({ size: v }, 'size')}
          />
          <FieldRow label="Color">
            <ColorPicker
              label="Text color"
              value={s.color}
              onChange={(color) => edit({ color }, 'color')}
            />
          </FieldRow>

          <Segmented
            label="Text position"

            value={
              s.position.x === 0.5 && [0.12, 0.5, 0.85].includes(s.position.y)
                ? String(s.position.y)
                : 'custom'
            }
            options={[
              { id: '0.12', label: 'Top' },
              { id: '0.5', label: 'Middle' },
              { id: '0.85', label: 'Bottom' },
            ]}
            onChange={(y) => edit({ position: { x: 0.5, y: Number(y) } })}
          />
          <p className="text-xs text-muted-foreground">
            Drag text in the preview for a custom position.
          </p>
        </Section>
      )}
      {s.kind === 'camera' && (
        <Section title="Camera layout">
          <FieldRow label="Layout">
            <Choice
              label="Camera layout"
              value={s.layout}
              options={CAMERA_LAYOUTS.map((l) => ({ id: l, label: LAYOUT_LABELS[l] }))}
              onChange={(layout) => edit({ layout: layout as CameraLayout })}
            />
          </FieldRow>
          <p className="text-xs text-muted-foreground">
            Overrides the camera layout for this range.
          </p>
        </Section>
      )}
      {s.kind === 'blur' && (
        <Section title="Blur area">
          <RectEditor
            onCancel={cancelPreview}
            canvasRef={minimapRef}
            aspect={(recording.width * crop.width) / (recording.height * crop.height)}
            rect={s.rect}
            minimum={0.02}
            label="Blur area. Drag the box or its corners."
            onChange={(rect, done) => edit({ rect }, undefined, done)}
          />
          <RectFields
            rect={s.rect}
            prefix="Blur"
            minimum={0.02}
            onRect={(rect) => edit({ rect })}
          />
          <SliderRow
            label="Strength"
            thumbLabel="Blur strength"
            min={4}
            max={60}
            step={1}
            value={s.strength}
            onChange={(v) => edit({ strength: v }, 'strength')}
          />
        </Section>
      )}
      <Section title="Timing">
        <div className="grid grid-cols-1 gap-2">
          <NumberField
            label="Segment start (s)"
            displayLabel="Start"
            value={seconds(s.startUs)}
            onValue={(n) => edit({ startUs: us(Math.max(0, n)) })}
            suffix="s"
          />
          <NumberField
            label="Segment end (s)"
            displayLabel="End"
            value={seconds(s.endUs)}
            onValue={(n) => edit({ endUs: us(n) })}
            suffix="s"
          />
        </div>
      </Section>
    </Inspector>
  );
}
