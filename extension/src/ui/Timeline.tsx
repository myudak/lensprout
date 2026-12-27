import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Box,
  Copy,
  Crosshair,
  MousePointer2,
  Pencil,
  Plus,
  Rows3,
  SquareSplitHorizontal,
  Trash2,
  Video,
  ZoomIn,
} from '@/src/components/app/icons';
import {
  CAMERA_LAYOUTS,
  CAMERA_MOVES,
  DEPTH_PRESETS,
  clamp,
  type CameraLayout,
  seconds,
  type InputEvent,
  type Project,
  type Recording,
  type Zoom,
} from '../domain/model';
import { moveItems, resizeItem, setTrim } from '../domain/commands';
import { items, type Item, type ItemKind } from '../domain/segments';
import { formatTime } from '@/src/lib/format';
import { cn } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/button';
import { Slider } from '@/src/components/ui/slider';
import { ButtonGroup } from '@/src/components/ui/button-group';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/src/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/src/components/ui/context-menu';
import { IconAction } from '@/src/components/app/app';
import { addableKinds, KIND_INFO } from './kinds';
import { filmstrip } from './thumbs';
import { INSET, pixelsPerSecond, rulerTicks } from './timeline-scale';

// The sticky labels sit beside the time canvas. Only the canvas scrolls past them.
const LABEL_WIDTH = 80;
const LANE = 40;
/** mm:ss, with tenths when ticks are closer than a second. */
const label = (t: number, step: number) => {
  const text = `${Math.floor(t / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(t % 60)
    .toString()
    .padStart(2, '0')}`;
  return step < 1 ? `${text}.${Math.round((t % 1) * 10) % 10}` : text;
};
export const LAYOUT_LABELS: Record<CameraLayout, string> = {
  hidden: 'Hidden',
  small: 'Small',
  large: 'Large',
  fullscreen: 'Full frame',
  pip: 'Picture in picture',
  'side-by-side': 'Side by side',
  stacked: 'Stacked',
};

function itemText(project: Project, item: Item, compact = false): string {
  if (item.kind === 'zoom') {
    const z = project.zooms.find((zoom) => zoom.id === item.id)!;
    return `${z.magnification.toFixed(1)}×`;
  }
  const s = project.segments.find((segment) => segment.id === item.id)!;
  switch (s.kind) {
    case 'cut':
      return 'Cut';
    case 'speed':
      return `${s.speed}×`;
    case 'audio':
      return s.volume === 0 ? 'Muted' : `${Math.round(s.volume * 100)}%`;
    case 'text':
      return s.text || 'Text';
    case 'blur':
      return 'Blur';
    case 'camera':
      if (compact) return s.layout === 'pip' ? 'Bubble' : LAYOUT_LABELS[s.layout];
      return `Camera ${LAYOUT_LABELS[s.layout].toLowerCase()}`;
  }
}
/** Accessible names; zooms keep the wording the tests and screen readers rely on. */
function itemName(project: Project, item: Item) {
  const at = seconds(item.startUs).toFixed(2);
  if (item.kind === 'zoom') {
    const z = project.zooms.find((zoom) => zoom.id === item.id)!;
    return `Zoom at ${at} seconds, ${z.magnification} times`;
  }
  return `${KIND_INFO[item.kind].label} segment at ${at} seconds: ${itemText(project, item)}`;
}

/** “Add to timeline” menu with every segment type, plus a quick-zoom button. */
export function AddMenu({
  onAdd,
  camera = false,
}: {
  onAdd: (kind: ItemKind | 'crop') => void;
  camera?: boolean;
}) {
  return (
    <ButtonGroup aria-label="Insert">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          <Plus /> Add segment
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          className="w-48"
          aria-label="Add to timeline"
          regionLabel="Timeline actions"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>Add to timeline</DropdownMenuLabel>
            {addableKinds(camera).map((kind) => {
              const Icon = KIND_INFO[kind].icon;
              return (
                <DropdownMenuItem key={kind} onClick={() => onAdd(kind)}>
                  <Icon /> {KIND_INFO[kind].label}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <IconAction
        icon={ZoomIn}
        label="Add zoom"
        shortcut="A"
        variant="outline"
        onClick={() => onAdd('zoom')}
      />
    </ButtonGroup>
  );
}

type Drag =
  | {
      kind: 'move';
      id: string;
      ids: string[];
      x: number;
      y: number;
      original: Project;
      moved: boolean;
      shift: boolean;
    }
  | { kind: 'start' | 'end'; id: string; x: number; original: Project; moved: boolean }
  | { kind: 'trim-start' | 'trim-end'; x: number; original: Project; moved: boolean }
  | { kind: 'scrub'; x: number; moved: boolean }
  | { kind: 'lane'; x: number; moved: boolean };

export type TimelineActions = {
  split: (id: string) => void;
  duplicate: (id: string) => void;
  remove: (ids: string[]) => void;
  edit: (id: string) => void;
  moveToTrack: (id: string, track: number) => void;
  zoomPatch: (id: string, patch: Partial<Zoom>) => void;
  addAt: (kind: ItemKind, atUs: number) => void;
};

export function Timeline({
  project,
  recording,
  events,
  file,
  time,
  playing,
  selected,
  toolbar,
  fitSignal = 0,
  actions,
  onSelect,
  onSeek,
  onPreview,
  onCommit,
  onCancel,
  onAddAt,
}: {
  project: Project;
  recording: Recording;
  events: InputEvent[];
  file: Blob;
  time: number;
  playing: boolean;
  selected: string[];
  toolbar: ReactNode;
  /** Changing this number resets the timeline zoom to fit. */
  fitSignal?: number;
  actions: TimelineActions;
  onSelect: (ids: string[]) => void;
  onSeek: (atUs: number) => void;
  onPreview: (next: Project) => void;
  onCommit: (next: Project) => void;
  onCancel: () => void;
  onAddAt: (atUs: number) => void;
}) {
  const duration = recording.durationUs,
    durationS = seconds(duration);
  const scroller = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null),
    drag = useRef<(Drag & { pointerId: number }) | null>(null),
    // Keep the pre-zoom offset. The browser may clamp scrollLeft as the canvas shrinks.
    offset = useRef(0),
    // Relative to the visible time canvas. Keyboard and slider zoom follow the playhead.
    anchor = useRef<number | null>(null);
  const [view, setView] = useState(800),
    [scrollLeft, setScrollLeft] = useState(0),
    [scale, setScale] = useState(0),
    [strip, setStrip] = useState<string>(),
    [menu, setMenu] = useState<{ id?: string; atUs: number; track: number }>({ atUs: 0, track: 0 });
  useEffect(() => setScale(0), [fitSignal]);
  useLayoutEffect(() => {
    const el = scroller.current!;
    const observer = new ResizeObserver(() => setView(el.clientWidth - LABEL_WIDTH));
    observer.observe(el);
    setView(el.clientWidth - LABEL_WIDTH);
    return () => observer.disconnect();
  }, []);
  const pps = pixelsPerSecond(view, durationS, scale),
    inner = durationS * pps,
    width = inner + INSET * 2;
  const x = (us: number) => INSET + seconds(us) * pps;
  const at = (clientX: number) => {
    const rect = content.current!.getBoundingClientRect();
    return Math.round(clamp(((clientX - rect.left - INSET) / pps) * 1_000_000, 0, duration));
  };
  const previousPps = useRef(pps);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && previousPps.current !== pps) {
      const screenX =
        anchor.current ?? INSET + seconds(time) * previousPps.current - offset.current;
      const anchoredTime = (offset.current + screenX - INSET) / previousPps.current;
      el.scrollLeft = Math.max(0, INSET + anchoredTime * pps - screenX);
      offset.current = el.scrollLeft;
      setScrollLeft(el.scrollLeft);
      previousPps.current = pps;
      anchor.current = null;
    }
  });
  // Ctrl/⌘ + wheel (and trackpad pinch) zooms the timeline around the pointer, not the page.
  useEffect(() => {
    const el = scroller.current!;
    const wheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0015;
      if ((scale === 0 && delta <= 0) || (scale === 1 && delta >= 0)) return;
      anchor.current = Math.max(0, e.clientX - el.getBoundingClientRect().left - LABEL_WIDTH);
      setScale((s) => clamp(s + delta));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [scale]);
  // Ctrl/⌘ + = / − / 0 zoom the timeline in, out, or back to fit instead of the browser page.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (
        (e.target as HTMLElement | null)?.closest(
          'input:not([type=range]),textarea,select,[contenteditable]',
        )
      )
        return;
      if (e.key === '=' || e.key === '+') setScale((s) => clamp(s + 0.12));
      else if (e.key === '-' || e.key === '_') setScale((s) => clamp(s - 0.12));
      else if (e.key === '0') setScale(0);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const px = x(time);
    if (px < el.scrollLeft + 40 || px > el.scrollLeft + view - 40)
      el.scrollLeft = Math.max(0, px - view * 0.25);
  });
  const thumbs = Math.min(160, Math.max(1, Math.ceil(inner / 72)));
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void filmstrip(file, recording, thumbs, 44, controller.signal).then((canvas) => {
        if (canvas && !controller.signal.aborted) setStrip(canvas.toDataURL('image/jpeg', 0.7));
      });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [file, recording, thumbs]);
  const { major, ticks } = useMemo(
    () => rulerTicks(durationS, pps, scrollLeft, view),
    [durationS, pps, scrollLeft, view],
  );
  const clicks = useMemo(() => events.filter((e) => e.kind === 'pointer-down'), [events]);
  const all = items(project);
  const lanes = Math.max(2, Math.max(0, ...all.map((i) => i.track)) + 2);

  function begin(e: React.PointerEvent, d: Drag) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (drag.current) return;
    // A moving segment can remount in another lane. Keep capture on the scroller.
    // Empty lanes retain their own capture so double-click still targets the lane.
    const target = d.kind === 'move' ? scroller.current! : e.currentTarget;
    target.setPointerCapture(e.pointerId);
    drag.current = { ...d, pointerId: e.pointerId };
    if (d.kind === 'scrub') onSeek(at(e.clientX));
  }
  const moved = (d: Extract<Drag, { kind: 'move' }>, e: React.PointerEvent) =>
    moveItems(
      d.original,
      d.ids,
      ((e.clientX - d.x) / pps) * 1_000_000,
      duration,
      Math.round((e.clientY - d.y) / LANE),
    );
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    if (
      Math.abs(e.clientX - d.x) > 3 ||
      (d.kind === 'move' && Math.abs(e.clientY - d.y) > LANE / 2)
    )
      d.moved = true;
    if (!d.moved) return;
    const t = at(e.clientX);
    switch (d.kind) {
      case 'scrub':
      case 'lane':
        return onSeek(t);
      case 'move':
        return onPreview(moved(d, e));
      case 'start':
      case 'end':
        return onPreview(resizeItem(d.original, d.id, d.kind, t, duration));
      case 'trim-start':
      case 'trim-end':
        return onPreview(
          setTrim(d.original, d.kind === 'trim-start' ? 'start' : 'end', t, duration),
        );
    }
  }
  function end(e: React.PointerEvent) {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    drag.current = null;
    const t = at(e.clientX);
    if (d.kind === 'move' && !d.moved) {
      onCancel();
      const item = all.find((i) => i.id === d.id);
      onSelect(
        d.shift
          ? selected.includes(d.id)
            ? selected.filter((id) => id !== d.id)
            : [...selected, d.id]
          : [d.id],
      );
      if (item && !d.shift && (time < item.startUs || time >= item.endUs)) onSeek(item.startUs);
      return;
    }
    if (d.kind === 'lane') {
      if (!d.moved) {
        onSelect([]);
        onSeek(t);
      }
      return;
    }
    if (d.kind === 'scrub') return;
    if (!d.moved) return onCancel();
    if (d.kind === 'move') onCommit(moved(d, e));
    else if (d.kind === 'start' || d.kind === 'end')
      onCommit(resizeItem(d.original, d.id, d.kind, t, duration));
    else onCommit(setTrim(d.original, d.kind === 'trim-start' ? 'start' : 'end', t, duration));
  }

  /** Right-click target: the segment under the pointer, or an empty spot on a lane. */
  function locateMenu(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    const id = target.closest<HTMLElement>('[data-item]')?.dataset.item;
    const lane = target.closest<HTMLElement>('[data-track]');
    setMenu({ id, atUs: at(e.clientX), track: lane ? Number(lane.dataset.track) : 0 });
    if (id && !selected.includes(id)) onSelect([id]);
  }
  const menuItem = menu.id ? all.find((i) => i.id === menu.id) : undefined;
  const menuSegment = menuItem ? project.segments.find((s) => s.id === menuItem.id) : undefined;
  const menuZoom =
    menuItem?.kind === 'zoom' ? project.zooms.find((z) => z.id === menuItem.id) : undefined;
  const trimStart = x(project.trim.startUs),
    trimEnd = x(project.trim.endUs);
  return (
    <section aria-label="Timeline" className="flex h-full min-h-0 flex-col overflow-hidden bg-card">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b px-3">
        {toolbar}
        <span className="flex-1" />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Zoom timeline out"
                onClick={() => setScale((s) => clamp(s - 0.15))}
              />
            }
          >
            −
          </TooltipTrigger>
          <TooltipContent>Zoom timeline out (Ctrl −)</TooltipContent>
        </Tooltip>
        <Slider
          thumbLabel="Timeline zoom"
          className="w-28"
          min={0}
          max={1}
          step={0.01}
          value={scale}
          onValueChange={(v) => setScale(v as number)}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Zoom timeline in"
                onClick={() => setScale((s) => clamp(s + 0.15))}
              />
            }
          >
            +
          </TooltipTrigger>
          <TooltipContent>Zoom timeline in (Ctrl +)</TooltipContent>
        </Tooltip>
      </div>
      <ContextMenu>
        <div
          ref={scroller}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={(e) => {
            if (drag.current?.pointerId !== e.pointerId) return;
            drag.current = null;
            onCancel();
          }}
          onScroll={(e) => {
            offset.current = e.currentTarget.scrollLeft;
            setScrollLeft(offset.current);
          }}
          className="timeline-scroll relative min-h-0 flex-1 overflow-auto scroll-pt-8"
          style={{ scrollPaddingLeft: LABEL_WIDTH }}
        >
          <div
            className="flex min-h-full min-w-full select-none"
            style={{ width: width + LABEL_WIDTH }}
          >
            <div
              className="sticky left-0 z-10 shrink-0 border-r bg-card text-xs text-muted-foreground"
              style={{ width: LABEL_WIDTH }}
            >
              <div className="sticky top-0 flex h-8 items-center border-b bg-card px-4 font-medium">
                Track
              </div>
              {Array.from({ length: lanes }, (_, track) => (
                <div
                  key={track}
                  className="flex items-center border-b px-4 font-mono tabular-nums"
                  style={{ height: LANE }}
                >
                  {String(track + 1).padStart(2, '0')}
                </div>
              ))}
              <div className="flex h-12 items-center border-b px-4">Clip</div>
            </div>
            <ContextMenuTrigger
              render={
                <div
                  ref={content}
                  className="relative min-w-0 flex-1"
                  onContextMenuCapture={locateMenu}
                />
              }
            >
              <div
                role="slider"
                tabIndex={-1}
                aria-label="Timeline ruler"
                aria-valuemin={0}
                aria-valuemax={duration}
                aria-valuenow={time}
                className="sticky top-0 z-[8] h-8 cursor-ew-resize touch-none overflow-hidden border-b bg-card"
                onPointerDown={(e) => begin(e, { kind: 'scrub', x: e.clientX, moved: true })}
              >
                {ticks.map((tick) => (
                  <span
                    key={tick.t.toFixed(3)}
                    className={cn(
                      'absolute bottom-0 w-px',
                      tick.major ? 'h-2.5 bg-muted-foreground' : 'h-1 bg-muted-foreground/50',
                    )}
                    style={{ left: INSET + tick.t * pps }}
                  >
                    {tick.major &&
                      INSET + tick.t * pps + label(tick.t, major).length * 8 + 12 <= width && (
                        <small className="absolute bottom-3 left-1 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {label(tick.t, major)}
                        </small>
                      )}
                  </span>
                ))}
                {clicks.map((c) => (
                  <span
                    key={c.id}
                    aria-hidden
                    className="pointer-events-none absolute bottom-0 -ml-0.5 size-1 rotate-45 bg-foreground"
                    style={{ left: x(c.atUs) }}
                  />
                ))}
                <span
                  aria-hidden
                  className="timeline-head pointer-events-none absolute bottom-0 -ml-px h-3 w-0.5 bg-brand"
                  style={{ left: x(time) }}
                />
              </div>
              <div>
                {Array.from({ length: lanes }, (_, track) => (
                  <div
                    key={track}
                    data-track={track}
                    className="lane relative touch-none border-b bg-background"
                    style={{ height: LANE }}
                    onPointerDown={(e) => begin(e, { kind: 'lane', x: e.clientX, moved: false })}
                    onDoubleClick={(e) => {
                      if (e.target === e.currentTarget) onAddAt(at(e.clientX));
                    }}
                  >
                    {all
                      .filter((i) => i.track === track)
                      .map((item) => {
                        const isSelected = selected.includes(item.id);
                        const zoom =
                          item.kind === 'zoom'
                            ? project.zooms.find((z) => z.id === item.id)
                            : undefined;
                        const Icon = KIND_INFO[item.kind].icon;
                        const itemWidth = Math.max(6, x(item.endUs) - x(item.startUs));
                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            data-item={item.id}
                            data-kind={item.kind}
                            data-provenance={zoom?.provenance}
                            aria-label={itemName(project, item)}
                            aria-pressed={isSelected}
                            className="segment absolute top-1 bottom-1 flex min-w-1.5 cursor-grab items-center justify-center text-xs font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                            style={{
                              left: x(item.startUs),
                              width: itemWidth,
                            }}
                            onPointerDown={(e) =>
                              begin(e, {
                                kind: 'move',
                                id: item.id,
                                ids: isSelected && selected.length > 1 ? selected : [item.id],
                                x: e.clientX,
                                y: e.clientY,
                                original: project,
                                moved: false,
                                shift: e.shiftKey,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                onSelect([item.id]);
                                onSeek(item.startUs);
                              }
                            }}
                          >
                            <span className="pointer-events-none flex min-w-0 items-center gap-1 overflow-hidden px-3 whitespace-nowrap">
                              {(item.kind !== 'camera' || itemWidth >= 120) && (
                                <Icon className="shrink-0" />
                              )}
                              <span className="max-w-56 truncate">
                                {itemText(project, item, true)}
                              </span>
                              {zoom?.focus.mode === 'fixed' && <Crosshair className="size-3" />}
                            </span>
                            {(['start', 'end'] as const).map((edge) => (
                              <span
                                key={edge}
                                // Pointer-only affordance inside a button; timing fields are the keyboard alternative.
                                aria-hidden
                                data-handle={edge}
                                className="handle absolute inset-y-0 w-2.5 max-w-1/3 cursor-ew-resize"
                                onPointerDown={(e) =>
                                  begin(e, {
                                    kind: edge,
                                    id: item.id,
                                    x: e.clientX,
                                    original: project,
                                    moved: false,
                                  })
                                }
                              />
                            ))}
                          </div>
                        );
                      })}
                  </div>
                ))}
                <div
                  className="relative h-12 touch-none border-b bg-background"
                  onPointerDown={(e) => begin(e, { kind: 'lane', x: e.clientX, moved: false })}
                >
                  <div
                    className="filmstrip pointer-events-none absolute inset-y-1 rounded-sm bg-muted bg-[length:100%_100%]"
                    style={{
                      left: INSET,
                      width: inner,
                      backgroundImage: strip ? `url(${strip})` : undefined,
                    }}
                  />
                  {project.segments
                    .filter((s) => s.kind === 'cut')
                    .map((s) => (
                      <div
                        key={s.id}
                        className="clip-cut pointer-events-none absolute inset-y-1"
                        style={{ left: x(s.startUs), width: x(s.endUs) - x(s.startUs) }}
                      />
                    ))}
                  <div
                    className="pointer-events-none absolute inset-y-1 bg-background/75"
                    style={{ left: INSET, width: Math.max(0, trimStart - INSET) }}
                  />
                  <div
                    className="pointer-events-none absolute inset-y-1 bg-background/75"
                    style={{ left: trimEnd, width: Math.max(0, INSET + inner - trimEnd) }}
                  />
                  <div
                    className="pointer-events-none absolute inset-y-1 border-y border-foreground/70"
                    style={{ left: trimStart, width: Math.max(0, trimEnd - trimStart) }}
                  >
                    {(['trim-start', 'trim-end'] as const).map((kind) => (
                      <span
                        key={kind}
                        role="slider"
                        tabIndex={-1}
                        aria-label={kind === 'trim-start' ? 'Drag trim start' : 'Drag trim end'}
                        aria-valuemin={0}
                        aria-valuemax={duration}
                        aria-valuenow={
                          kind === 'trim-start' ? project.trim.startUs : project.trim.endUs
                        }
                        className={cn(
                          'trim-handle pointer-events-auto absolute -inset-y-px z-[7] w-3 cursor-ew-resize bg-primary',
                          kind === 'trim-start'
                            ? '-left-1.5 rounded-l-sm'
                            : '-right-1.5 rounded-r-sm',
                        )}
                        onPointerDown={(e) =>
                          begin(e, { kind, x: e.clientX, original: project, moved: false })
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 z-[5] -ml-px w-0.5 bg-brand"
                style={{ left: x(time) }}
              />
            </ContextMenuTrigger>
          </div>
        </div>
        <ContextMenuContent className="w-56" regionLabel="Timeline actions">
          {menuItem ? (
            <>
              <ContextMenuGroup>
                <ContextMenuLabel className="truncate">
                  {KIND_INFO[menuItem.kind].label} · {itemText(project, menuItem)}
                </ContextMenuLabel>
              </ContextMenuGroup>
              <ContextMenuItem onClick={() => actions.edit(menuItem.id)}>
                <Pencil /> Edit…
              </ContextMenuItem>
              <ContextMenuItem
                disabled={!(time > menuItem.startUs + 100_000 && time < menuItem.endUs - 100_000)}
                onClick={() => actions.split(menuItem.id)}
              >
                <SquareSplitHorizontal /> Split at playhead{' '}
                <ContextMenuShortcut>S</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem onClick={() => actions.duplicate(menuItem.id)}>
                <Copy /> Duplicate
              </ContextMenuItem>
              {menuSegment?.kind === 'camera' && (
                <ContextMenuSub>
                  <ContextMenuSubTrigger>
                    <Video /> Camera layout
                  </ContextMenuSubTrigger>
                  <ContextMenuSubContent regionLabel="Camera layout options">
                    {CAMERA_LAYOUTS.map((layout) => (
                      <ContextMenuItem
                        key={layout}
                        disabled={menuSegment.layout === layout}
                        onClick={() =>
                          onCommit({
                            ...project,
                            segments: project.segments.map((s) =>
                              s.id === menuSegment.id && s.kind === 'camera' ? { ...s, layout } : s,
                            ),
                          })
                        }
                      >
                        {LAYOUT_LABELS[layout]}
                      </ContextMenuItem>
                    ))}
                  </ContextMenuSubContent>
                </ContextMenuSub>
              )}
              <ContextMenuSub>
                <ContextMenuSubTrigger>
                  <Rows3 /> Move to track
                </ContextMenuSubTrigger>
                <ContextMenuSubContent regionLabel="Move to track options">
                  {Array.from({ length: lanes }, (_, t) => (
                    <ContextMenuItem
                      key={t}
                      disabled={t === menuItem.track}
                      onClick={() => actions.moveToTrack(menuItem.id, t)}
                    >
                      Track {t + 1}
                    </ContextMenuItem>
                  ))}
                </ContextMenuSubContent>
              </ContextMenuSub>
              {menuZoom && (
                <>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    onClick={() =>
                      actions.zoomPatch(menuZoom.id, {
                        focus:
                          menuZoom.focus.mode === 'fixed'
                            ? { mode: 'follow-pointer' }
                            : { mode: 'fixed', point: { x: 0.5, y: 0.5 } },
                      })
                    }
                  >
                    {menuZoom.focus.mode === 'fixed' ? <MousePointer2 /> : <Crosshair />}
                    {menuZoom.focus.mode === 'fixed' ? 'Follow cursor' : 'Fixed focus'}
                  </ContextMenuItem>
                  <ContextMenuSub>
                    <ContextMenuSubTrigger>
                      <ZoomIn /> Depth
                    </ContextMenuSubTrigger>
                    <ContextMenuSubContent regionLabel="Depth options">
                      {DEPTH_PRESETS.map((d) => (
                        <ContextMenuItem
                          key={d.id}
                          onClick={() => actions.zoomPatch(menuZoom.id, { magnification: d.value })}
                        >
                          {d.label} <ContextMenuShortcut>{d.value}×</ContextMenuShortcut>
                        </ContextMenuItem>
                      ))}
                    </ContextMenuSubContent>
                  </ContextMenuSub>
                  <ContextMenuSub>
                    <ContextMenuSubTrigger>
                      <Box /> Camera move
                    </ContextMenuSubTrigger>
                    <ContextMenuSubContent regionLabel="Camera move options">
                      {CAMERA_MOVES.map((kind) => (
                        <ContextMenuItem
                          key={kind}
                          disabled={(menuZoom.move?.kind ?? 'none') === kind}
                          onClick={() =>
                            actions.zoomPatch(menuZoom.id, {
                              move: { ...(menuZoom.move ?? project.stage.defaultMove), kind },
                            })
                          }
                        >
                          {kind[0]!.toUpperCase() + kind.slice(1)}
                        </ContextMenuItem>
                      ))}
                    </ContextMenuSubContent>
                  </ContextMenuSub>
                </>
              )}
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                onClick={() =>
                  actions.remove(selected.includes(menuItem.id) ? selected : [menuItem.id])
                }
              >
                <Trash2 /> Delete <ContextMenuShortcut>Del</ContextMenuShortcut>
              </ContextMenuItem>
            </>
          ) : (
            <>
              <ContextMenuGroup>
                <ContextMenuLabel className="truncate">
                  Add at {formatTime(menu.atUs)}
                </ContextMenuLabel>
              </ContextMenuGroup>
              {addableKinds(!!recording.camera)
                .filter((k): k is ItemKind => k !== 'crop')
                .map((kind) => {
                  const Icon = KIND_INFO[kind].icon;
                  return (
                    <ContextMenuItem key={kind} onClick={() => actions.addAt(kind, menu.atUs)}>
                      <Icon /> {KIND_INFO[kind].label}
                    </ContextMenuItem>
                  );
                })}
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>
      <div className="flex h-7 shrink-0 items-center justify-between gap-3 border-t px-4 text-xs text-muted-foreground tabular-nums">
        <span>
          {lanes} tracks · {all.length} segment{all.length === 1 ? '' : 's'}
          {selected.length > 1 ? ` · ${selected.length} selected` : ''} · Trim{' '}
          <span className="font-mono">{formatTime(project.trim.endUs - project.trim.startUs)}</span>
        </span>
        <span className="hidden lg:block">
          Shift-click to select multiple · Right-click for actions · Ctrl + scroll to zoom
        </span>
      </div>
    </section>
  );
}
