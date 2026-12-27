import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from '@/src/components/app/icons';
import {
  ASPECTS,
  type Background,
  type Blur,
  type ClickStyle,
  type CursorSettings,
  type Force,
  type Project,
  type Recording,
} from '../../domain/model';
import { needsStage } from '../../engine/stage';
import { GRADIENTS, WALLPAPERS, paintBackground } from '../../engine/backgrounds';
import {
  loadWallpaperIndex,
  wallpaperThumbUrl,
  type PackWallpaper,
} from '../../engine/wallpaper-pack';
import {
  FieldRow,
  SliderRow,
  Segmented,
  SwitchRow,
  Choice,
  TileGroup,
  ColorPicker,
} from '@/src/components/app/app';
import { Button } from '@/src/components/ui/button';
import { PresetControls } from '../presets-panel';
import { BackgroundMotionControls, CursorPackPicker, StageControls } from '../stage-panel';
import { Inspector, Section, type Update } from './inspector';

/** Background preview painted at thumbnail size. */
function SwatchCanvas({
  background,
  image,
}: {
  background: Background;
  image?: ImageBitmap | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(background);
  useEffect(() => {
    const c = canvas.current!,
      ctx = c.getContext('2d')!;
    const painted = paintBackground(background, c.width, c.height, image);
    ctx.clearRect(0, 0, c.width, c.height);
    if (painted) ctx.drawImage(painted, 0, 0);
    // Keyed by the serialized background; the object itself is recreated on every render.
  }, [key, image]);
  return (
    <canvas
      ref={canvas}
      width={112}
      height={70}
      aria-hidden
      className="block aspect-[16/10] w-full rounded-sm"
    />
  );
}

const BLURS: { id: Blur; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'light', label: 'Light' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'strong', label: 'Strong' },
];
const COLORS = [
  '#ffffff',
  '#f1f5f9',
  '#e2e8f0',
  '#0f172a',
  '#14532d',
  '#1e3a8a',
  '#7c2d12',
  '#fde68a',
];

/** Color field: a swatch popover with hex entry (see ColorPicker). */
function ColorInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return <ColorPicker {...props} />;
}

const HIGHLIGHTS: { id: CursorSettings['highlight']['style']; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'ring', label: 'Ring' },
  { id: 'halo', label: 'Halo' },
  { id: 'spotlight', label: 'Spotlight' },
];

/** Overlay cursor and highlight. The captured cursor stays in the frames underneath. */
function CursorControls({ project, update }: { project: Project; update: Update }) {
  const { overlay: o, highlight: h } = project.cursor;
  const setOverlay = (patch: Partial<CursorSettings['overlay']>, coalesce?: string) =>
    update(
      (p) => ({ ...p, cursor: { ...p.cursor, overlay: { ...p.cursor.overlay, ...patch } } }),
      coalesce,
    );
  const setHighlight = (patch: Partial<CursorSettings['highlight']>, coalesce?: string) =>
    update(
      (p) => ({ ...p, cursor: { ...p.cursor, highlight: { ...p.cursor.highlight, ...patch } } }),
      coalesce,
    );
  return (
    <>
      <SwitchRow
        label="Overlay cursor"
        checked={o.enabled}
        onChange={(enabled) => setOverlay({ enabled })}
      />
      {o.enabled && (
        <>
          <CursorPackPicker
            value={o.pack}
            color={o.color}
            onChange={(pack) => setOverlay({ pack })}
          />
          <SliderRow
            label="Size"
            thumbLabel="Cursor size"
            min={1}
            max={4}
            step={0.1}
            value={o.size}
            onChange={(v) => setOverlay({ size: v }, 'cursor-size')}
            format={(n) => `${n.toFixed(1)}×`}
          />
          <Segmented
            label="Cursor shape"
            value={o.style}
            options={[
              { id: 'auto', label: 'Match page', title: 'Arrow, hand or text cursor as recorded' },
              { id: 'arrow', label: 'Always arrow' },
            ]}
            onChange={(style) => setOverlay({ style })}
          />
          <FieldRow label="Color">
            <ColorInput
              label="Cursor color"
              value={o.color}
              onChange={(color) => setOverlay({ color }, 'cursor-color')}
            />
          </FieldRow>
          <SwitchRow
            label="Cursor shadow"
            checked={o.shadow}
            onChange={(shadow) => setOverlay({ shadow })}
          />
        </>
      )}
      <FieldRow label="Highlight">
        <Choice
          label="Cursor highlight"
          value={h.style}
          options={HIGHLIGHTS}
          onChange={(style) => setHighlight({ style })}
        />
      </FieldRow>
      {h.style !== 'none' && (
        <>
          {h.style !== 'spotlight' && (
            <FieldRow label="Highlight color">
              <ColorInput
                label="Highlight color"
                value={h.color}
                onChange={(color) => setHighlight({ color }, 'highlight-color')}
              />
            </FieldRow>
          )}
          <SliderRow
            label="Highlight size"
            thumbLabel="Highlight size"
            min={0.5}
            max={3}
            step={0.05}
            value={h.size}
            onChange={(v) => setHighlight({ size: v }, 'highlight-size')}
            format={(n) => `${n.toFixed(2)}×`}
          />
          <SliderRow
            label={h.style === 'spotlight' ? 'Dimming' : 'Opacity'}
            thumbLabel={h.style === 'spotlight' ? 'Spotlight dimming' : 'Highlight opacity'}
            min={0.05}
            max={1}
            step={0.05}
            value={h.opacity}
            onChange={(v) => setHighlight({ opacity: v }, 'highlight-opacity')}
            format={(n) => `${Math.round(n * 1000) / 10}%`}
          />
        </>
      )}
      <p className="text-xs text-muted-foreground">
        The recorded cursor is permanent. Tracking covers Chrome web pages only.
      </p>
    </>
  );
}

export function StylePanel({
  project,
  update,
  onPickImage,
  customImage,
  webglMissing = false,
  presetsTrigger,
  recording,
}: {
  project: Project;
  recording: Recording;
  update: Update;
  onPickImage: (file: File) => void;
  customImage: ImageBitmap | null;
  webglMissing?: boolean;
  presetsTrigger: React.Ref<HTMLButtonElement>;
}) {
  const c = project.composition,
    bg = c.background,
    tab = bg.type === 'custom' || bg.type === 'wallpaper' ? 'image' : bg.type,
    file = useRef<HTMLInputElement>(null);
  const [pack, setPack] = useState<PackWallpaper[]>([]);
  useEffect(() => {
    let live = true;
    void loadWallpaperIndex().then((list) => live && setPack(list));
    return () => {
      live = false;
    };
  }, []);
  const setBackground = (background: Background) =>
    update((p) => ({ ...p, composition: { ...p.composition, background } }));
  const blur =
    bg.type === 'image' || bg.type === 'custom' || bg.type === 'wallpaper' ? bg.blur : 'moderate';
  const fx = project.effects;
  const setClick = (patch: Partial<Project['effects']['click']>) =>
    update(
      (p) => ({ ...p, effects: { ...p.effects, click: { ...p.effects.click, ...patch } } }),
      'click',
    );
  const hidden = tab === 'hidden';
  const fill = c.fit === 'fill';
  const staged = needsStage(project) && !webglMissing;
  const deviceFrame = staged && project.stage.device !== 'none';
  return (
    <Inspector id="style" defaultClosed={['Click animation', 'Effects']}>
      <Section title="Canvas">
        <FieldRow label="Aspect ratio">
          <Choice
            label="Aspect ratio"
            value={c.aspect}
            options={ASPECTS}
            onChange={(aspect) =>
              update((p) => ({ ...p, composition: { ...p.composition, aspect } }))
            }
          />
        </FieldRow>
        {(c.aspect !== 'native' || fill) && (
          <>
            <Segmented
              label="Fit"
              value={c.fit}
              options={[
                { id: 'contain', label: 'Show whole screen' },
                { id: 'fill', label: 'Fill and follow' },
              ]}
              onChange={(fit) => update((p) => ({ ...p, composition: { ...p.composition, fit } }))}
            />
            {c.fit === 'fill' && (
              <p className="text-xs text-muted-foreground">
                {staged
                  ? 'Fill follows the cursor inside the stage frame.'
                  : 'Fill follows the cursor without padding, corners or shadow.'}
              </p>
            )}
          </>
        )}
      </Section>
      <Section title="Background">
        <Segmented
          label="Background type"
          value={tab}
          options={[
            { id: 'image', label: 'Image' },
            { id: 'hidden', label: 'Hidden' },
            { id: 'gradient', label: 'Gradient' },
            { id: 'color', label: 'Color' },
          ]}
          onChange={(t) => {
            if (t === 'hidden') setBackground({ type: 'hidden' });
            if (t === 'image')
              setBackground({ type: 'image', preset: WALLPAPERS[0]!.id, blur: 'moderate' });
            if (t === 'gradient') setBackground({ type: 'gradient', preset: GRADIENTS[0]!.id });
            if (t === 'color') setBackground({ type: 'color', color: '#e2e8f0' });
          }}
        />
        {tab === 'image' && (
          <>
            {pack.length > 0 && (
              <>
                <p className="text-control font-medium">Wallpapers</p>
                <TileGroup
                  label="Wallpaper pack"
                  className="grid-cols-6 gap-1"
                  itemClassName="min-h-0 p-0.5"
                  value={bg.type === 'wallpaper' ? bg.id : null}
                  options={pack.map((w) => ({
                    id: w.id,
                    label: `${w.name} wallpaper`,
                    content: (
                      <img
                        src={wallpaperThumbUrl(w.id)}
                        alt=""
                        loading="lazy"
                        className="block aspect-[16/10] w-full rounded-sm object-cover"
                      />
                    ),
                  }))}
                  onChange={(id) =>
                    setBackground({
                      type: 'wallpaper',
                      id,
                      blur: bg.type === 'wallpaper' ? bg.blur : 'none',
                    })
                  }
                />
                <p className="text-control font-medium">Lensprout</p>
              </>
            )}
            <TileGroup
              label="Wallpaper"
              className="grid-cols-6 gap-1"
              itemClassName="min-h-0 p-0.5"
              value={bg.type === 'image' ? bg.preset : null}
              options={WALLPAPERS.map((w) => ({
                id: w.id,
                label: `${w.name} wallpaper`,
                content: (
                  <SwatchCanvas background={{ type: 'image', preset: w.id, blur: 'light' }} />
                ),
              }))}
              onChange={(preset) => setBackground({ type: 'image', preset, blur })}
            />
            <Button variant="outline" onClick={() => file.current?.click()}>
              {bg.type === 'custom' && customImage ? (
                <span className="w-8">
                  <SwatchCanvas background={bg} image={customImage} />
                </span>
              ) : (
                <ImagePlus />
              )}
              {bg.type === 'custom' ? 'Replace custom image' : 'Select custom image'}
            </Button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              aria-label="Custom background image"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPickImage(f);
                e.target.value = '';
              }}
            />
            <FieldRow label="Image blur">
              <Choice
                label="Image blur"
                value={blur}
                options={BLURS}
                onChange={(value) => {
                  if (bg.type === 'image' || bg.type === 'custom' || bg.type === 'wallpaper')
                    setBackground({ ...bg, blur: value });
                }}
              />
            </FieldRow>
          </>
        )}
        {tab === 'gradient' && (
          <TileGroup
            label="Gradient"
            className="grid-cols-6 gap-1"
            itemClassName="min-h-0 p-0.5"
            value={bg.type === 'gradient' ? bg.preset : null}
            options={GRADIENTS.map((g) => ({
              id: g.id,
              label: `${g.name} gradient`,
              content: <SwatchCanvas background={{ type: 'gradient', preset: g.id }} />,
            }))}
            onChange={(preset) => setBackground({ type: 'gradient', preset })}
          />
        )}
        {tab === 'color' && (
          <>
            <TileGroup
              label="Background color"
              variant="swatch"
              className="grid-cols-8 gap-1"
              itemClassName="w-full"
              value={bg.type === 'color' ? bg.color : null}
              options={COLORS.map((color) => ({
                id: color,
                label: `Background ${color}`,
                content: <span className="sr-only">{color}</span>,
                style: { background: color },
              }))}
              onChange={(color) => setBackground({ type: 'color', color })}
            />
            <FieldRow label="Color">
              <ColorInput
                label="Background color"
                value={bg.type === 'color' ? bg.color : '#e2e8f0'}
                onChange={(color) => setBackground({ type: 'color', color })}
              />
            </FieldRow>
          </>
        )}
        {hidden && !staged && (
          <p className="text-xs text-muted-foreground">
            Hiding the background removes padding and the frame.
          </p>
        )}
        {!hidden && (
          <BackgroundMotionControls project={project} update={update} webglMissing={webglMissing} />
        )}
      </Section>
      {(staged || (!hidden && !fill)) && (
        <Section title="Frame">
          <SliderRow
            label="Padding"
            thumbLabel="Padding"
            min={0}
            max={0.2}
            step={0.005}
            value={c.padding}
            onChange={(v) =>
              update((p) => ({ ...p, composition: { ...p.composition, padding: v } }), 'padding')
            }
            format={(n) => `${Math.round(n * 100)}%`}
          />
          {deviceFrame ? (
            <p className="text-xs text-muted-foreground">The device sets the corners and shadow.</p>
          ) : (
            <>
              <SliderRow
                label="Corners"
                thumbLabel="Corner radius"
                min={0}
                max={48}
                step={1}
                value={c.radius}
                onChange={(v) =>
                  update((p) => ({ ...p, composition: { ...p.composition, radius: v } }), 'radius')
                }
              />
              <SwitchRow
                label="Drop shadow"
                checked={c.shadow}
                onChange={(shadow) =>
                  update((p) => ({ ...p, composition: { ...p.composition, shadow } }))
                }
              />
            </>
          )}
        </Section>
      )}
      <Section title="Stage">
        <StageControls project={project} update={update} webglMissing={webglMissing} />
      </Section>
      <Section title="Cursor">
        <CursorControls project={project} update={update} />
      </Section>
      <Section title="Click animation">
        <FieldRow label="Style">
          <Segmented
            label="Click style"
            value={fx.click.style}
            options={[
              { id: 'none', label: 'None' },
              { id: 'orb', label: 'Orb' },
              { id: 'ring', label: 'Ring' },
            ]}
            onChange={(style) => setClick({ style: style as ClickStyle })}
          />
        </FieldRow>
        {fx.click.style !== 'none' && (
          <>
            <FieldRow label="Force">
              <Choice
                label="Click force"
                value={fx.click.force}
                options={[
                  { id: 'weak', label: 'Weak' },
                  { id: 'moderate', label: 'Moderate' },
                  { id: 'strong', label: 'Strong' },
                ]}
                onChange={(force) => setClick({ force: force as Force })}
              />
            </FieldRow>
            <FieldRow label="Color">
              <ColorInput
                label="Click color"
                value={fx.click.color}
                onChange={(color) => setClick({ color })}
              />
            </FieldRow>
          </>
        )}
      </Section>
      <Section title="Effects">
        <SwitchRow
          label="Motion blur"
          checked={fx.motionBlur}
          onChange={(motionBlur) =>
            update((p) => ({ ...p, effects: { ...p.effects, motionBlur } }))
          }
        />
        <SwitchRow
          label="Keyboard shortcuts"
          checked={fx.keystrokes}
          onChange={(keystrokes) =>
            update((p) => ({ ...p, effects: { ...p.effects, keystrokes } }))
          }
        />
      </Section>
      <Section title="Sounds">
        <SwitchRow
          label="Click sounds"
          checked={fx.sounds.clicks}
          onChange={(clicks) =>
            update((p) => ({
              ...p,
              effects: { ...p.effects, sounds: { ...p.effects.sounds, clicks } },
            }))
          }
        />
        <SwitchRow
          label="Keyboard sounds"
          checked={fx.sounds.keys}
          onChange={(keys) =>
            update((p) => ({
              ...p,
              effects: { ...p.effects, sounds: { ...p.effects.sounds, keys } },
            }))
          }
        />
        {(fx.sounds.clicks || fx.sounds.keys) && (
          <SliderRow
            label="Sound volume"
            thumbLabel="Sound volume"
            min={0.05}
            max={1}
            step={0.05}
            value={fx.sounds.volume}
            onChange={(v) =>
              update(
                (p) => ({
                  ...p,
                  effects: { ...p.effects, sounds: { ...p.effects.sounds, volume: v } },
                }),
                'sound-volume',
              )
            }
            format={(n) => `${Math.round(n * 100)}%`}
          />
        )}
      </Section>
      <Section title="Presets" triggerRef={presetsTrigger}>
        <PresetControls project={project} recording={recording} update={update} />
      </Section>
    </Inspector>
  );
}
