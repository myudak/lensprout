import { useEffect, useRef } from 'react';
import { AppWindow, Laptop, Monitor, Smartphone, Square, Tablet } from '@/src/components/app/icons';
import {
  BACKGROUND_MOTIONS,
  CURSOR_PACKS,
  TILT_LIMIT,
  type BackgroundMotion,
  type CameraMove,
  type CursorPack,
  type DeviceKind,
  type Project,
  type Stage,
} from '../domain/model';
import { needsStage } from '../engine/stage';
import { paintCursor } from '../engine/cursor';
import { FieldRow, SliderRow, Segmented, Choice, TileGroup } from '@/src/components/app/app';

type Update = (change: (p: Project) => Project, coalesce?: string) => void;

const DEVICE_OPTIONS: { id: DeviceKind; label: string; icon: typeof Laptop }[] = [
  { id: 'none', label: 'No frame', icon: Square },
  { id: 'browser', label: 'Browser', icon: AppWindow },
  { id: 'laptop', label: 'Laptop', icon: Laptop },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'phone', label: 'Phone', icon: Smartphone },
  { id: 'monitor', label: 'Monitor', icon: Monitor },
];
/** Resting poses; positive yaw faces left, negative pitch leans the top away. */
const TILTS = [
  { id: 'straight', label: 'Straight', tilt: { yaw: 0, pitch: 0 } },
  { id: 'left', label: 'Left', tilt: { yaw: 14, pitch: -6 } },
  { id: 'right', label: 'Right', tilt: { yaw: -14, pitch: -6 } },
  { id: 'top', label: 'Top', tilt: { yaw: 0, pitch: -14 } },
] as const;

/** Style → Stage: flat or 3D, device frame, resting tilt and perspective. */
export function StageControls({
  project,
  update,
  webglMissing,
}: {
  project: Project;
  update: Update;
  webglMissing: boolean;
}) {
  const st = project.stage;
  const set = (patch: Partial<Stage>, coalesce?: string) =>
    update((p) => ({ ...p, stage: { ...p.stage, ...patch } }), coalesce);
  const preset = TILTS.find((t) => t.tilt.yaw === st.tilt.yaw && t.tilt.pitch === st.tilt.pitch);
  const three = st.mode === '3d';
  return (
    <>
      <FieldRow label="Mode">
        <Segmented
          label="Stage"
          value={st.mode}
          options={[
            { id: 'flat', label: 'Flat' },
            { id: '3d', label: '3D' },
          ]}
          onChange={(mode) => set({ mode })}
        />
      </FieldRow>
      <Segmented
        label="Device frame"
        value={st.device}
        options={DEVICE_OPTIONS.map((d) => ({
          id: d.id,
          title: d.label,
          label: <d.icon />,
        }))}
        onChange={(device) => set({ device })}
      />
      {st.device !== 'none' && (
        <FieldRow label="Finish">
          <Segmented
            label="Device finish"
            value={st.deviceTheme}
            options={[
              { id: 'dark', label: 'Space gray' },
              { id: 'light', label: 'Silver' },
            ]}
            onChange={(deviceTheme) => set({ deviceTheme })}
          />
        </FieldRow>
      )}
      {three && (
        <>
          <Segmented
            label="Resting tilt"
            value={preset?.id ?? 'custom'}
            options={TILTS.map((t) => ({ id: t.id, label: t.label }))}
            onChange={(id) => set({ tilt: { ...TILTS.find((t) => t.id === id)!.tilt } })}
          />
          <SliderRow
            label="Turn"
            thumbLabel="Resting turn"
            min={-TILT_LIMIT}
            max={TILT_LIMIT}
            step={1}
            value={st.tilt.yaw}
            onChange={(v) => set({ tilt: { ...st.tilt, yaw: v } }, 'tilt-yaw')}
            format={(n) => `${n}°`}
          />
          <SliderRow
            label="Lean"
            thumbLabel="Resting lean"
            min={-TILT_LIMIT}
            max={TILT_LIMIT}
            step={1}
            value={st.tilt.pitch}
            onChange={(v) => set({ tilt: { ...st.tilt, pitch: v } }, 'tilt-pitch')}
            format={(n) => `${n}°`}
          />
          <SliderRow
            label="Perspective"
            thumbLabel="Perspective"
            min={0}
            max={1}
            step={0.05}
            value={st.perspective}
            onChange={(v) => set({ perspective: v }, 'perspective')}
            format={(n) => `${Math.round(n * 100)}%`}
          />
        </>
      )}
      {webglMissing && needsStage(project) && (
        <p role="alert" className="text-xs text-muted-foreground">
          3D, device frames and animated backgrounds need WebGL2. Preview and export will be flat.
        </p>
      )}
    </>
  );
}

const MOVE_LABELS: Record<CameraMove['kind'], string> = {
  none: 'None',
  tilt: 'Tilt',
  orbit: 'Orbit',
  dolly: 'Dolly',
  swing: 'Swing',
};
const MOVE_HELP: Record<CameraMove['kind'], string> = {
  none: 'The stage keeps its resting tilt.',
  tilt: 'Turns the screen to one side while zoomed.',
  orbit: 'Sweeps slowly around the screen across the zoom.',
  dolly: 'Pushes the camera in for extra depth.',
  swing: 'Turns toward the cursor and clicks. Strong settings can feel busy.',
};

/** Camera move editor for one zoom (or the default for automatic zooms). */
export function MoveControl({
  label,
  value,
  onChange,
  threeD,
}: {
  label: string;
  value: CameraMove;
  onChange: (move: CameraMove, coalesce?: string) => void;
  threeD: boolean;
}) {
  return (
    <>
      <Segmented
        label={label}
        value={value.kind}
        options={(Object.keys(MOVE_LABELS) as CameraMove['kind'][]).map((id) => ({
          id,
          label: MOVE_LABELS[id],
          title: MOVE_HELP[id],
        }))}
        onChange={(kind) => onChange({ ...value, kind })}
      />
      {(value.kind === 'tilt' || value.kind === 'orbit') && (
        <FieldRow label="Direction">
          <Segmented
            label={`${label} direction`}
            value={value.direction}
            options={[
              { id: 'left', label: 'Left' },
              { id: 'right', label: 'Right' },
            ]}
            onChange={(direction) => onChange({ ...value, direction })}
          />
        </FieldRow>
      )}
      {value.kind !== 'none' && (
        <SliderRow
          label="Strength"
          thumbLabel={`${label} strength`}
          min={0.2}
          max={1}
          step={0.05}
          value={value.strength}
          onChange={(v) => onChange({ ...value, strength: v }, 'move-strength')}
          format={(n) => `${Math.round(n * 100)}%`}
        />
      )}
      {!threeD && (
        <p className="text-xs text-muted-foreground">
          Enable 3D in Style → Stage to see camera moves.
        </p>
      )}
    </>
  );
}

const MOTION_LABELS: Record<BackgroundMotion['kind'], string> = {
  none: 'Still',
  drift: 'Drift',
  aurora: 'Aurora',
  waves: 'Waves',
};
/** Style → Background motion. */
export function BackgroundMotionControls({
  project,
  update,
  webglMissing,
}: {
  project: Project;
  update: Update;
  webglMissing: boolean;
}) {
  const m = project.composition.backgroundMotion;
  const set = (patch: Partial<BackgroundMotion>, coalesce?: string) =>
    update(
      (p) => ({
        ...p,
        composition: {
          ...p.composition,
          backgroundMotion: { ...p.composition.backgroundMotion, ...patch },
        },
      }),
      coalesce,
    );
  return (
    <>
      <FieldRow label="Motion">
        <Choice
          label="Background motion"
          value={m.kind}
          options={BACKGROUND_MOTIONS.map((k) => ({ id: k, label: MOTION_LABELS[k] }))}
          onChange={(kind) => set({ kind })}
        />
      </FieldRow>
      {webglMissing && m.kind !== 'none' && (
        <p role="alert" className="text-xs text-muted-foreground">
          Background motion needs WebGL2. The background will stay still.
        </p>
      )}
      {m.kind !== 'none' && (
        <SliderRow
          label="Speed"
          thumbLabel="Background motion speed"
          min={0.25}
          max={2}
          step={0.05}
          value={m.speed}
          onChange={(v) => set({ speed: v }, 'motion-speed')}
          format={(n) => `${n.toFixed(2)}×`}
        />
      )}
    </>
  );
}

const PACK_LABELS: Record<CursorPack, string> = {
  classic: 'Classic',
  glass: 'Glass',
  pop: 'Pop',
  ink: 'Ink',
  sprout: 'Sprout',
};
function PackSwatch({ pack, color }: { pack: CursorPack; color: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext('2d')!;
    // A neutral backing keeps both white and black cursors legible in either theme.
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 0, c.width, c.height);
    paintCursor(ctx, pack, 'arrow', 14, 8, 30, color, true);
    paintCursor(ctx, pack, 'pointer', 46, 10, 28, color, true);
  }, [pack, color]);
  return (
    <canvas
      ref={canvas}
      width={72}
      height={48}
      className="w-full max-w-14 rounded-sm"
      aria-hidden
    />
  );
}
/** Style → Cursor pack picker (swatches draw the real shapes). */
export function CursorPackPicker({
  value,
  color,
  onChange,
}: {
  value: CursorPack;
  color: string;
  onChange: (pack: CursorPack) => void;
}) {
  return (
    <TileGroup
      label="Cursor pack"
      className="grid-cols-5 gap-1"
      itemClassName="min-h-0 p-0.5"
      value={value}
      options={CURSOR_PACKS.map((pack) => ({
        id: pack,
        label: PACK_LABELS[pack],
        content: <PackSwatch pack={pack} color={color} />,
      }))}
      onChange={onChange}
    />
  );
}
