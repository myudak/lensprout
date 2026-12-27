import { CircleCheck, Download, TriangleAlert, X } from '@/src/components/app/icons';
import { QUALITIES, type OutputSettings, type Project, type Recording } from '../domain/model';
import { outputSize } from '../engine/render';
import { createEditMap } from '../domain/edit-map';
import { FieldRow, IconAction, Segmented, SwitchRow } from '@/src/components/app/app';
import { formatTime } from '@/src/lib/format';
import { Button, buttonVariants } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Progress } from '@/src/components/ui/progress';
import { Alert, AlertDescription } from '@/src/components/ui/alert';
import { Spinner } from '@/src/components/ui/spinner';
import type { GifOptions } from '../export/protocol';
import { Separator } from '@/src/components/ui/separator';

export type ExportFormat = 'mp4' | 'gif';
export type ExportState = {
  status: 'idle' | 'running' | 'cancelling' | 'done';
  progress: number;
  url?: string;
  /** Format of the finished file (the choice may change afterwards). */
  format?: ExportFormat;
};
const LABELS: Record<OutputSettings['quality'], string> = {
  720: '720p',
  1080: '1080p',
  1440: '1440p',
  2160: '4K',
};

export function ExportDialog({
  open,
  project,
  recording,
  state,
  error,
  fileName,
  format,
  gif,
  onFormat,
  onGif,
  onOutput,
  onStart,
  onCancel,
  onClose,
}: {
  format: ExportFormat;
  gif: GifOptions;
  onFormat: (format: ExportFormat) => void;
  onGif: (gif: GifOptions) => void;
  open: boolean;
  project: Project;
  recording: Recording;
  state: ExportState;
  error: string;
  fileName: string;
  onOutput: (output: OutputSettings) => void;
  onStart: () => void;
  onCancel: () => void;
  onClose: () => void;
}) {
  const busy = state.status === 'running' || state.status === 'cancelling';
  const size = outputSize(project, recording);
  const length = createEditMap(project).durationUs;
  const gifWidth = Math.min(gif.width, size.width),
    gifHeight = Math.round((gifWidth * size.height) / size.width / 2) * 2,
    gifFrames = Math.ceil((length / 1_000_000) * gif.fps);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>Export video</DialogTitle>
          <DialogDescription>
            Keep this tab open while your device renders the file.
          </DialogDescription>
        </DialogHeader>
        <IconAction
          icon={X}
          label="Close export"
          size="icon-sm"
          className="absolute top-2 right-2"
          disabled={busy}
          onClick={onClose}
        />
        {!busy && (
          <div className="grid gap-2">
            <FieldRow label="Format">
              <Segmented
                className="w-72"
                label="Export format"
                value={format}
                options={[
                  { id: 'mp4', label: 'MP4 video' },
                  { id: 'gif', label: 'GIF' },
                ]}
                onChange={onFormat}
              />
            </FieldRow>
            {format === 'gif' ? (
              <>
                <FieldRow label="Width">
                  <Segmented
                    className="w-72"
                    label="GIF width"
                    value={String(gif.width)}
                    options={[480, 720, 960].map((w) => ({ id: String(w), label: `${w} px` }))}
                    onChange={(w) => onGif({ ...gif, width: Number(w) as GifOptions['width'] })}
                  />
                </FieldRow>
                <FieldRow label="Frame rate">
                  <Segmented
                    className="w-72"
                    label="GIF frame rate"
                    value={String(gif.fps)}
                    options={[10, 15, 20].map((f) => ({ id: String(f), label: `${f} fps` }))}
                    onChange={(f) => onGif({ ...gif, fps: Number(f) as GifOptions['fps'] })}
                  />
                </FieldRow>
                <SwitchRow
                  label="Loop forever"
                  checked={gif.loop}
                  disabled={busy}
                  onChange={(loop) => onGif({ ...gif, loop })}
                />
              </>
            ) : (
              <>
                <FieldRow label="Resolution">
                  <Segmented
                    className="w-72"
                    label="Resolution"
                    value={String(project.output.quality)}
                    options={QUALITIES.map((q) => ({ id: String(q), label: LABELS[q] }))}
                    onChange={(q) =>
                      onOutput({
                        ...project.output,
                        quality: Number(q) as OutputSettings['quality'],
                      })
                    }
                  />
                </FieldRow>
                <FieldRow label="Frame rate">
                  <Segmented
                    className="w-72"
                    label="Frame rate"
                    value={String(project.output.fps)}
                    options={[
                      { id: '30', label: '30 fps' },
                      { id: '60', label: '60 fps' },
                    ]}
                    onChange={(f) => onOutput({ ...project.output, fps: Number(f) as 30 | 60 })}
                  />
                </FieldRow>
              </>
            )}
          </div>
        )}
        <Separator />
        <div className="grid gap-3">
          <p className="export-summary text-control text-muted-foreground">
            <span className="font-mono text-foreground tabular-nums">
              {format === 'gif' ? gifWidth : size.width} ×{' '}
              {format === 'gif' ? gifHeight : size.height}
            </span>{' '}
            ·{' '}
            {format === 'gif' ? (
              <>
                {gif.fps} fps · GIF · {gifFrames} frames
              </>
            ) : (
              <>
                {project.output.fps} fps · MP4 (H.264{recording.hasAudio ? ' + AAC audio' : ''})
                {recording.camera ? ' + webcam' : ''}
                {project.stage.mode === '3d' ? ' · 3D' : ''}
                {project.stage.device !== 'none' ? ` · ${project.stage.device} frame` : ''}
              </>
            )}{' '}
            · <span className="font-mono tabular-nums">{formatTime(length)}</span>
          </p>
          {format === 'gif' && length > 30_000_000 && (
            <p className="text-xs text-muted-foreground">
              GIFs over 30 seconds can be large and slow to load. Consider MP4.
            </p>
          )}
          {error && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {busy && (
            <div className="grid gap-2" role="status">
              <span className="flex items-center gap-2 text-control font-medium tabular-nums">
                <Spinner />
                {state.status === 'cancelling'
                  ? 'Cancelling…'
                  : `Rendering ${Math.round(state.progress * 100)}%`}
              </span>
              <Progress value={Math.round(state.progress * 100)} aria-label="Export progress" />
            </div>
          )}
          {state.status === 'done' && state.url && (
            <p role="status" className="flex items-center gap-2 text-control font-medium">
              <CircleCheck /> {state.format === 'gif' ? 'GIF' : 'Video'} ready
            </p>
          )}
        </div>
        <DialogFooter>
          {busy ? (
            <Button variant="outline" disabled={state.status === 'cancelling'} onClick={onCancel}>
              Cancel export
            </Button>
          ) : (
            <>
              <Button variant={state.status === 'done' ? 'outline' : 'default'} onClick={onStart}>
                {state.status === 'done' ? 'Export again' : 'Start export'}
              </Button>
              {state.status === 'done' && state.url && (
                <a
                  className={buttonVariants()}
                  href={state.url}
                  download={fileName.replace(/\.mp4$/, state.format === 'gif' ? '.gif' : '.mp4')}
                >
                  <Download /> {state.format === 'gif' ? 'Download GIF' : 'Download MP4'}
                </a>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
