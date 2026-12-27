import { useEffect, useRef, useState } from 'react';
import { MousePointer2, RefreshCw, RotateCcw, Trash2 } from '@/src/components/app/icons';
import {
  DEPTH_PRESETS,
  NO_MOVE,
  OFFSET_LIMIT,
  clamp,
  seconds,
  us,
  type Point,
  type Project,
  type Recording,
  type Zoom,
} from '../../domain/model';
import type { Camera } from '../../engine/camera';
import {
  FieldRow,
  SliderRow,
  NumberField,
  Segmented,
  SwitchRow,
  Choice,
  IconAction,
} from '@/src/components/app/app';
import { Button } from '@/src/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/src/components/ui/tabs';
import { cn } from '@/src/lib/utils';
import { MoveControl } from '../stage-panel';
import { FrameMask, nudge, frameStyle } from './geometry';
import { Inspector, Section, Block, type Update } from './inspector';

/**
 * Where the cursor sits inside a follow-cursor zoom. The box is the zoomed view; the camera keeps
 * the cursor at the dot (offset from the center as a fraction of the view, ±OFFSET_LIMIT).
 */
function OffsetPad({
  onCancel,
  label,
  value,
  aspect,
  onChange,
}: {
  label: string;
  value: Point;
  onCancel: () => void;
  aspect: number;
  onChange: (offset: Point, done: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    dragging = useRef(false);
  const limit = (n: number) => Math.round(clamp(n, -OFFSET_LIMIT, OFFSET_LIMIT) * 100) / 100;
  const at = (e: React.PointerEvent): Point => {
    const r = box.current!.getBoundingClientRect();
    return {
      x: limit((e.clientX - r.left) / r.width - 0.5),
      y: limit((e.clientY - r.top) / r.height - 0.5),
    };
  };
  const centered = value.x === 0 && value.y === 0;
  return (
    <div className="grid gap-2">
      <div
        ref={box}
        role="group"
        tabIndex={0}
        aria-label={`${label}. Drag, or use the arrow keys, to move the cursor within the zoomed view.`}
        className="relative w-full cursor-crosshair touch-none overflow-hidden rounded-md border border-input bg-muted/50 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        style={{ paddingTop: `${100 / Math.max(0.3, Math.min(4, aspect))}%` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
          onChange(at(e), false);
        }}
        onPointerMove={(e) => dragging.current && onChange(at(e), false)}
        onPointerCancel={() => {
          if (dragging.current) onCancel();
          dragging.current = false;
        }}
        onPointerUp={(e) => {
          if (!dragging.current) return;
          dragging.current = false;
          onChange(at(e), true);
        }}
        onKeyDown={(e) => {
          const d = nudge(e, 0.02);
          if (d) onChange({ x: limit(value.x + d.x), y: limit(value.y + d.y) }, true);
        }}
      >
        <span
          className="pointer-events-none absolute border border-foreground/20"
          style={{
            left: `${(0.5 - OFFSET_LIMIT) * 100}%`,
            top: `${(0.5 - OFFSET_LIMIT) * 100}%`,
            right: `${(0.5 - OFFSET_LIMIT) * 100}%`,
            bottom: `${(0.5 - OFFSET_LIMIT) * 100}%`,
          }}
        />
        <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-foreground/25" />
        <span className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-foreground/25" />
        <span
          className="pointer-events-none absolute size-2 -translate-1/2 rounded-full border border-background bg-foreground"
          style={{ left: `${(0.5 + value.x) * 100}%`, top: `${(0.5 + value.y) * 100}%` }}
        />
        <MousePointer2
          aria-hidden
          className="pointer-events-none absolute size-5 -translate-0.5 fill-foreground text-background"
          style={{ left: `${(0.5 + value.x) * 100}%`, top: `${(0.5 + value.y) * 100}%` }}
        />
      </div>
      <div className="grid grid-cols-1 gap-2">
        <NumberField
          label="Offset X (%)"
          displayLabel="Offset X"
          suffix="%"
          min={-OFFSET_LIMIT * 100}
          max={OFFSET_LIMIT * 100}
          step={1}
          value={Math.round(value.x * 100)}
          onValue={(x) => onChange({ x: limit(x / 100), y: value.y }, true)}
        />
        <NumberField
          label="Offset Y (%)"
          displayLabel="Offset Y"
          suffix="%"
          min={-OFFSET_LIMIT * 100}
          max={OFFSET_LIMIT * 100}
          step={1}
          value={Math.round(value.y * 100)}
          onValue={(y) => onChange({ x: value.x, y: limit(y / 100) }, true)}
        />
        <Button variant="ghost" disabled={centered} onClick={() => onChange({ x: 0, y: 0 }, true)}>
          <RotateCcw /> Center
        </Button>
      </div>
    </div>
  );
}

function DepthControl({
  value,
  onChange,
  label = 'Zoom depth',
}: {
  value: number;
  onChange: (value: number, coalesce?: string) => void;
  label?: string;
}) {
  const preset = DEPTH_PRESETS.find((d) => Math.abs(d.value - value) < 1e-6)?.id ?? 'custom';
  return (
    <div className="grid grid-cols-1 gap-2">
      <FieldRow label="Preset">
        <Choice
          label={`${label} preset`}
          value={preset}
          options={[
            ...DEPTH_PRESETS.map((d) => ({ id: d.id, label: d.label })),
            ...(preset === 'custom' ? [{ id: 'custom', label: 'Custom' }] : []),
          ]}
          onChange={(id) => {
            const p = DEPTH_PRESETS.find((d) => d.id === id);
            if (p) onChange(p.value);
          }}
        />
      </FieldRow>
      <SliderRow
        label="Depth"
        thumbLabel={label}
        min={1.1}
        max={4}
        step={0.05}
        value={value}
        onChange={(v) => onChange(v, label)}
        format={(n) => `${n.toFixed(2)}×`}
      />
    </div>
  );
}

/** Full-frame source thumbnail with a draggable focus target or frame rectangle. */
function Minimap({
  onCancel,
  minimapRef,
  aspect,
  zoom,
  camera,
  pointer,
  mode,
  onFocus,
}: {
  minimapRef: (canvas: HTMLCanvasElement | null) => void;
  onCancel: () => void;
  aspect: number;
  zoom: Zoom;
  camera?: Camera;
  pointer?: Point;
  mode: 'target' | 'frame';
  onFocus: (point: Point, done: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    dragging = useRef(false);
  const fixed = zoom.focus.mode === 'fixed' ? zoom.focus.point : null;
  const toPoint = (e: React.PointerEvent): Point => {
    const r = box.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };
  // Fill projects view a narrower column (fx) or band (fy) of the frame.
  const fx = camera?.fx ?? 1,
    fy = camera?.fy ?? 1,
    hx = (0.5 * fx) / zoom.magnification,
    hy = (0.5 * fy) / zoom.magnification;
  const view =
    mode === 'frame' && fixed
      ? {
          x: clamp(fixed.x, hx, 1 - hx),
          y: clamp(fixed.y, hy, 1 - hy),
          zoom: zoom.magnification,
          fx,
          fy,
        }
      : camera;
  const frame =
    view && (mode === 'frame' || !fixed)
      ? {
          x: view.x - (0.5 * view.fx) / view.zoom,
          y: view.y - (0.5 * view.fy) / view.zoom,
          width: view.fx / view.zoom,
          height: view.fy / view.zoom,
        }
      : null;
  return (
    <div
      ref={box}
      className={cn(frameStyle, 'overflow-hidden', fixed && 'cursor-crosshair')}
      role="group"
      aria-label={fixed ? 'Zoom focus. Drag or use the arrow keys to position it.' : 'Zoom preview'}
      tabIndex={fixed ? 0 : undefined}
      onKeyDown={(e) => {
        if (!fixed) return;
        const delta = nudge(e);
        if (delta) {
          const origin = mode === 'frame' && view ? view : fixed;
          const minX = mode === 'frame' ? hx : 0;
          const minY = mode === 'frame' ? hy : 0;
          onFocus(
            {
              x: clamp(origin.x + delta.x, minX, 1 - minX),
              y: clamp(origin.y + delta.y, minY, 1 - minY),
            },
            true,
          );
        }
      }}
      onPointerCancel={() => {
        if (dragging.current) onCancel();
        dragging.current = false;
      }}
      // Padding keeps the box height explicit for the grid; the canvas fills it absolutely.
      style={{ paddingTop: `${100 / aspect}%` }}
      onPointerDown={(e) => {
        if (!fixed) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        onFocus(toPoint(e), false);
      }}
      onPointerMove={(e) => dragging.current && onFocus(toPoint(e), false)}
      onPointerUp={(e) => {
        if (!dragging.current) return;
        dragging.current = false;
        onFocus(toPoint(e), true);
      }}
    >
      <canvas
        ref={minimapRef}
        aria-label="Source frame. Drag to place the zoom focus."
        className="absolute inset-0 size-full"
      />
      {frame && (
        <>
          <FrameMask rect={frame} />
          <span
            className="pointer-events-none absolute border border-white outline outline-black/70"
            style={{
              left: `${frame.x * 100}%`,
              top: `${frame.y * 100}%`,
              width: `${frame.width * 100}%`,
              height: `${frame.height * 100}%`,
            }}
          />
        </>
      )}
      {fixed && mode === 'target' && (
        <span
          className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border border-white bg-black/40 outline outline-black/70 before:absolute before:inset-1.5 before:rounded-full before:bg-white"
          style={{ left: `${fixed.x * 100}%`, top: `${fixed.y * 100}%` }}
        />
      )}
      {!fixed && pointer && (
        <span
          className="pointer-events-none absolute size-2 -translate-1/2 rounded-full border border-black bg-white"
          style={{ left: `${pointer.x * 100}%`, top: `${pointer.y * 100}%` }}
        />
      )}
    </div>
  );
}

export function ZoomPanel({
  project,
  recording,
  selected,
  time,
  camera,
  pointer,
  minimapRef,
  update,
  preview,
  cancelPreview,
  onDelete,
  onRegenerate,
}: {
  project: Project;
  recording: Recording;
  selected: Zoom[];
  time: number;
  camera?: Camera;
  pointer?: Point;
  minimapRef: (canvas: HTMLCanvasElement | null) => void;
  update: Update;
  cancelPreview: () => void;
  preview: (change: (p: Project) => Project) => void;
  onDelete: () => void;
  onRegenerate: () => void;
}) {
  const [tab, setTab] = useState<'segment' | 'global'>(selected.length ? 'segment' : 'global');
  const [mode, setMode] = useState<'target' | 'frame'>('target');
  const firstId = selected[0]?.id;
  useEffect(() => {
    if (firstId) setTab('segment');
  }, [firstId]);
  const ids = new Set(selected.map((z) => z.id));
  const editSelected = (patch: (z: Zoom) => Partial<Zoom>, coalesce?: string) =>
    update(
      (p) => ({
        ...p,
        zooms: p.zooms.map((z) =>
          ids.has(z.id) ? { ...z, ...patch(z), provenance: 'manual' } : z,
        ),
      }),
      coalesce,
    );
  const zoom = selected.length === 1 ? selected[0]! : undefined;
  const active = tab === 'segment' && selected.length ? 'segment' : 'global';
  const crop = project.composition.crop;
  return (
    <Tabs
      value={active}
      onValueChange={(value) => setTab(value === 'segment' ? 'segment' : 'global')}
      className="min-w-0 gap-0"
    >
      <div className="px-4 pt-3">
        <TabsList
          aria-label="Zoom settings scope"
          className="w-full"
          onKeyDown={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.stopPropagation();
          }}
        >
          <TabsTrigger value="segment" disabled={!selected.length}>
            Segment
          </TabsTrigger>
          <TabsTrigger value="global">Global</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="segment">
        {zoom && (
          <Inspector id="zoom-segment">
            <Block>
              <div className="flex items-center gap-2">
                <span className="font-medium">
                  {zoom.provenance === 'generated' ? 'Auto' : 'Manual'}
                </span>
                <span className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {seconds(zoom.startUs).toFixed(2)}–{seconds(zoom.endUs).toFixed(2)} s
                </span>
                <span className="flex-1" />
                <IconAction label="Delete zoom" icon={Trash2} onClick={onDelete} />
              </div>
            </Block>
            <Section title="Position">
              <Segmented
                label="Focus"
                value={zoom.focus.mode}
                options={[
                  { id: 'follow-pointer', label: 'Follow cursor' },
                  { id: 'fixed', label: 'Fixed' },
                ]}
                onChange={(m) =>
                  editSelected(() => ({
                    focus:
                      m === 'fixed'
                        ? {
                            mode: 'fixed',
                            point: camera
                              ? { x: camera.x, y: camera.y }
                              : (pointer ?? { x: 0.5, y: 0.5 }),
                          }
                        : project.autoZoom.offset.x || project.autoZoom.offset.y
                          ? { mode: 'follow-pointer', offset: { ...project.autoZoom.offset } }
                          : { mode: 'follow-pointer' },
                  }))
                }
              />
              {zoom.focus.mode === 'fixed' && (
                <Segmented
                  label="Fixed focus mode"
                  value={mode}
                  options={[
                    { id: 'target', label: 'Target' },
                    { id: 'frame', label: 'Frame' },
                  ]}
                  onChange={setMode}
                />
              )}
              <Minimap
                onCancel={cancelPreview}
                minimapRef={minimapRef}
                aspect={(recording.width * crop.width) / (recording.height * crop.height)}
                zoom={zoom}
                camera={camera}
                pointer={pointer}
                mode={mode}
                onFocus={(point, done) => {
                  const change = (p: Project) => ({
                    ...p,
                    zooms: p.zooms.map((z) =>
                      z.id === zoom.id
                        ? {
                            ...z,
                            focus: { mode: 'fixed' as const, point },
                            provenance: 'manual' as const,
                          }
                        : z,
                    ),
                  });
                  if (done) update(change);
                  else preview(change);
                }}
              />
              {zoom.focus.mode === 'follow-pointer' && (
                <>
                  <span className="text-control font-medium">Cursor offset</span>
                  <OffsetPad
                    onCancel={cancelPreview}
                    label="Cursor position in the zoomed view"
                    aspect={(recording.width * crop.width) / (recording.height * crop.height)}
                    value={zoom.focus.offset ?? { x: 0, y: 0 }}
                    onChange={(offset, done) => {
                      const change = (p: Project) => ({
                        ...p,
                        zooms: p.zooms.map((z) =>
                          z.id === zoom.id
                            ? {
                                ...z,
                                focus: {
                                  mode: 'follow-pointer' as const,
                                  ...(offset.x || offset.y ? { offset } : {}),
                                },
                                provenance: 'manual' as const,
                              }
                            : z,
                        ),
                      });
                      if (done) update(change);
                      else preview(change);
                    }}
                  />
                </>
              )}
              {zoom.focus.mode === 'fixed' && (
                <div className="grid grid-cols-1 gap-2">
                  <NumberField
                    label="Focus X (0–1)"
                    min={0}
                    max={1}
                    step={0.01}
                    value={zoom.focus.point.x}
                    onValue={(x) =>
                      editSelected((z) => ({
                        focus: {
                          mode: 'fixed',
                          point: {
                            x: clamp(x),
                            y: z.focus.mode === 'fixed' ? z.focus.point.y : 0.5,
                          },
                        },
                      }))
                    }
                  />
                  <NumberField
                    label="Focus Y (0–1)"
                    min={0}
                    max={1}
                    step={0.01}
                    value={zoom.focus.point.y}
                    onValue={(y) =>
                      editSelected((z) => ({
                        focus: {
                          mode: 'fixed',
                          point: {
                            x: z.focus.mode === 'fixed' ? z.focus.point.x : 0.5,
                            y: clamp(y),
                          },
                        },
                      }))
                    }
                  />
                </div>
              )}
            </Section>
            <Section title="Depth">
              <DepthControl
                value={zoom.magnification}
                onChange={(magnification, coalesce) =>
                  editSelected(() => ({ magnification }), coalesce)
                }
              />
              <NumberField
                label="Magnification"
                value={zoom.magnification}
                min={1}
                max={4}
                onValue={(n) => editSelected(() => ({ magnification: clamp(n, 1, 4) }))}
                suffix="×"
              />
            </Section>
            <Section title="Timing">
              <div className="grid grid-cols-1 gap-2">
                <NumberField
                  label="Zoom start (s)"
                  displayLabel="Start"
                  value={seconds(zoom.startUs)}
                  onValue={(n) => editSelected(() => ({ startUs: us(Math.max(0, n)) }))}
                  min={0}
                  max={seconds(zoom.endUs)}
                  suffix="s"
                />
                <NumberField
                  label="Zoom end (s)"
                  displayLabel="End"
                  value={seconds(zoom.endUs)}
                  onValue={(n) => editSelected(() => ({ endUs: us(n) }))}
                  min={seconds(zoom.startUs)}
                  max={seconds(recording.durationUs)}
                  suffix="s"
                />
              </div>
            </Section>
            <Section title="3D camera move">
              <MoveControl
                label="Camera move"
                value={zoom.move ?? project.stage.defaultMove ?? NO_MOVE}
                threeD={project.stage.mode === '3d'}
                onChange={(move, coalesce) => editSelected(() => ({ move }), coalesce)}
              />
            </Section>
          </Inspector>
        )}
        {selected.length > 1 && (
          <Inspector id="zoom-multi">
            <Block>
              <div className="flex items-center gap-2">
                <span className="font-medium">{selected.length} zooms selected</span>
                <span className="flex-1" />
                <IconAction label="Delete" icon={Trash2} onClick={onDelete} />
              </div>
            </Block>
            <Section title="Depth">
              <DepthControl
                value={selected[0]!.magnification}
                onChange={(magnification, coalesce) =>
                  editSelected(() => ({ magnification }), coalesce)
                }
              />
            </Section>
          </Inspector>
        )}
      </TabsContent>
      <TabsContent value="global">
        <Inspector id="zoom-global">
          {!selected.length && (
            <Block>
              <p className="text-xs text-muted-foreground">
                Select a zoom on the timeline to edit it.
              </p>
            </Block>
          )}
          <Section title="Default depth">
            <DepthControl
              label="Default zoom depth"
              value={project.autoZoom.depth}
              onChange={(depth, coalesce) =>
                update((p) => ({ ...p, autoZoom: { ...p.autoZoom, depth } }), coalesce)
              }
            />
            <Button
              variant="outline"
              onClick={() =>
                update((p) => ({
                  ...p,
                  zooms: p.zooms.map((z) => ({ ...z, magnification: p.autoZoom.depth })),
                }))
              }
            >
              Apply to all zooms
            </Button>
          </Section>
          <Section title="Cursor offset">
            <OffsetPad
              onCancel={cancelPreview}
              label="Default cursor position in zoomed views"
              aspect={(recording.width * crop.width) / (recording.height * crop.height)}
              value={project.autoZoom.offset}
              onChange={(offset, done) => {
                const change = (p: Project) => ({ ...p, autoZoom: { ...p.autoZoom, offset } });
                if (done) update(change);
                else preview(change);
              }}
            />
            <Button
              variant="outline"
              onClick={() =>
                update((p) => {
                  const offset = p.autoZoom.offset,
                    centered = !offset.x && !offset.y;
                  return {
                    ...p,
                    zooms: p.zooms.map((z) =>
                      z.focus.mode === 'follow-pointer'
                        ? {
                            ...z,
                            focus: centered
                              ? { mode: 'follow-pointer' }
                              : { mode: 'follow-pointer', offset: { ...offset } },
                          }
                        : z,
                    ),
                  };
                })
              }
            >
              Apply to all follow zooms
            </Button>
          </Section>
          <Section title="Automatic zoom">
            <SwitchRow
              label="Zoom while typing"
              checked={project.autoZoom.typing}
              onChange={(typing) => update((p) => ({ ...p, autoZoom: { ...p.autoZoom, typing } }))}
            />
            <Button variant="secondary" onClick={onRegenerate}>
              <RefreshCw /> Regenerate auto zoom
            </Button>
            <p className="text-xs text-muted-foreground">
              Regenerating keeps edited zooms. Single clicks don’t trigger a zoom.
            </p>
            {recording.pointerTracked === false && (
              <p role="alert" className="text-xs text-muted-foreground">
                {recording.source === 'file'
                  ? 'Imported videos have no click or typing data. Add fixed zooms manually.'
                  : 'No cursor data for automatic zooms. Add fixed zooms manually.'}
              </p>
            )}
            {recording.source !== 'tab' &&
              recording.source !== 'file' &&
              recording.pointerTracked !== false && (
                <p className="text-xs text-muted-foreground">
                  Automatic zoom works only on Chrome web pages.
                </p>
              )}
          </Section>
          <Section title="Default camera move">
            <MoveControl
              label="Default camera move"
              value={project.stage.defaultMove}
              threeD={project.stage.mode === '3d'}
              onChange={(defaultMove, coalesce) =>
                update((p) => ({ ...p, stage: { ...p.stage, defaultMove } }), coalesce)
              }
            />
            <Button
              variant="outline"
              onClick={() =>
                update((p) => ({
                  ...p,
                  zooms: p.zooms.map((z) => ({ ...z, move: { ...p.stage.defaultMove } })),
                }))
              }
            >
              Apply move to all zooms
            </Button>
          </Section>
          <Block>
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              At {seconds(time).toFixed(2)} s
            </p>
          </Block>
        </Inspector>
      </TabsContent>
    </Tabs>
  );
}
