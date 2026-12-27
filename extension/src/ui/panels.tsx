import { seconds, us, type Project, type Recording } from '../domain/model';
import { NumberField } from '@/src/components/app/app';
import { Kbd } from '@/src/components/ui/kbd';
import { Inspector, Section, type Update } from './panels/inspector';

export { StylePanel } from './panels/style';
export { ZoomPanel } from './panels/zoom';

export function ClipPanel({
  project,
  recording,
  update,
}: {
  project: Project;
  recording: Recording;
  update: Update;
}) {
  const t = project.trim;
  const source =
    recording.source === 'tab'
      ? 'Browser tab'
      : recording.source === 'window'
        ? 'Window'
        : recording.source === 'file'
          ? 'Imported video'
          : 'Entire screen';
  return (
    <Inspector id="clip">
      <Section title="Trim">
        <div className="grid grid-cols-1 gap-2">
          <NumberField
            label="Trim start (s)"
            displayLabel="Start"
            min={0}
            max={seconds(t.endUs)}
            value={seconds(t.startUs)}
            suffix="s"
            onValue={(n) =>
              update((p) => ({ ...p, trim: { ...p.trim, startUs: us(Math.max(0, n)) } }))
            }
          />
          <NumberField
            label="Trim end (s)"
            displayLabel="End"
            min={seconds(t.startUs)}
            max={seconds(recording.durationUs)}
            value={seconds(t.endUs)}
            suffix="s"
            onValue={(n) => update((p) => ({ ...p, trim: { ...p.trim, endUs: us(n) } }))}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Trimming leaves the source recording intact.
        </p>
      </Section>
      <Section title="Source">
        <dl className="grid gap-2 text-control">
          {[
            ['Captured', source],
            ['Size', `${recording.width} × ${recording.height}`],
            ['Length', `${seconds(recording.durationUs).toFixed(2)} s`],
            ['Audio', recording.hasAudio ? 'Yes' : 'No'],
          ].map(([k, v]) => (
            <div key={k} className="flex min-h-8 items-center justify-between gap-2">
              <dt className="text-muted-foreground">{k}</dt>
              <dd
                className={
                  k === 'Size' || k === 'Length' ? 'font-mono text-xs tabular-nums' : undefined
                }
              >
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </Inspector>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Ctrl K', 'Command palette'],
  ['Space', 'Play / pause'],
  ['← / →', 'Previous / next frame'],
  ['⇧ ← / →', 'Back / forward 1 s'],
  ['Home / End', 'Jump to trim start / end'],
  ['A', 'Add zoom at playhead'],
  ['S', 'Split selected segment'],
  ['Delete', 'Delete selected segments'],
  ['Ctrl Z / Ctrl ⇧ Z', 'Undo / redo'],
  ['Ctrl + / − / 0', 'Zoom timeline in / out / fit'],
  ['E', 'Export video'],
  ['Esc', 'Clear selection'],
];

export function HelpPanel() {
  return (
    <Inspector id="help">
      <Section title="Keyboard shortcuts">
        <dl className="grid gap-2 text-control">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="flex min-h-8 items-center justify-between gap-2">
              <dt className="text-muted-foreground">{v}</dt>
              <dd>
                <Kbd>{k}</Kbd>
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="About this project">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Recordings and exports stay in this browser profile. Edits autosave separately from the
          source. Right-click a timeline segment for more actions.
        </p>
      </Section>
    </Inspector>
  );
}
