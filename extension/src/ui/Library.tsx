import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AppWindow,
  EllipsisVertical,
  ExternalLink,
  Monitor,
  PanelsTopLeft,
  Menu,
  TriangleAlert,
  Pencil,
  Plus,
  Video,
  Search,
  Trash2,
} from '@/src/components/app/icons';
import { toast } from 'sonner';
import type { Recording } from '../domain/model';
import { IS_EXTENSION, activeSessionId, settings } from '../platform';
import { IMPORT_ACCEPT, importVideo } from '../capture/import-file';
import {
  deleteRecording,
  listRecordings,
  clearTemporaryExports,
  mediaFile,
  renameProject,
} from '../storage/store';
import { formatTime, errorText } from '@/src/lib/format';
import { AppHeader, Choice, IconAction, Segmented } from '@/src/components/app/app';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui/table';
import { Progress } from '@/src/components/ui/progress';
import { Input } from '@/src/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/src/components/ui/input-group';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Kbd } from '@/src/components/ui/kbd';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/src/components/ui/empty';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/src/components/ui/alert-dialog';
import { Alert, AlertAction, AlertTitle, AlertDescription } from '@/src/components/ui/alert';
import { posterUrl } from './thumbs';

function Poster({ recording }: { recording: Recording }) {
  const container = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>();
  useEffect(() => {
    if (!container.current || recording.status !== 'ready') return;
    let disposed = false,
      created: string | null = null;
    // A large library shouldn't open every video decoder when the page mounts.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || disposed) return;
        observer.disconnect();
        void mediaFile(recording.mediaRef)
          .then((file) => (disposed ? null : posterUrl(file, recording)))
          .then((u) => {
            created = u;
            if (!disposed) setUrl(u);
            else if (u) URL.revokeObjectURL(u);
          })
          .catch(() => {
            if (!disposed) setUrl(null);
          });
      },
      { rootMargin: '200px' },
    );
    observer.observe(container.current);
    return () => {
      disposed = true;
      observer.disconnect();
      if (created) URL.revokeObjectURL(created);
    };
  }, [recording.id, recording.status, recording.mediaRef]);
  const SourceIcon =
    recording.source === 'tab' ? AppWindow : recording.source === 'file' ? Video : Monitor;
  return (
    <div
      ref={container}
      className="relative grid aspect-video place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground"
    >
      {url ? (
        <img src={url} alt="" className="absolute inset-0 size-full object-cover object-top" />
      ) : url === undefined && recording.status === 'ready' ? (
        <Skeleton className="size-full" />
      ) : (
        <SourceIcon />
      )}
    </div>
  );
}

type Sort = 'newest' | 'oldest' | 'name' | 'length';
type View = 'grid' | 'list';
const gridLayout =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.5rem),1fr))] items-start gap-4';

function ProjectItem({
  recording,
  active,
  view,
  onRename,
  onDelete,
}: {
  recording: Recording;
  active: boolean;
  view: View;
  onRename: (name: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(recording.name);
  const ready = recording.status === 'ready';
  const href = `?project=${encodeURIComponent(recording.id)}`;
  const finish = async (save: boolean) => {
    setEditing(false);
    if (save && draft.trim() && draft !== recording.name) await onRename(draft);
    else setDraft(recording.name);
  };
  const created = (
    <time dateTime={recording.createdAt} className="text-xs text-muted-foreground tabular-nums">
      {new Date(recording.createdAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })}
    </time>
  );
  const duration = (
    <span className="font-mono tabular-nums">{formatTime(recording.durationUs).slice(0, 5)}</span>
  );
  const title = editing ? (
    <Input
      autoFocus
      aria-label="Project name"
      value={draft}
      maxLength={200}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => void finish(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void finish(true);
        if (e.key === 'Escape') void finish(false);
      }}
    />
  ) : (
    <h2 className="truncate text-control font-medium" title={recording.name}>
      {ready ? (
        <a
          href={href}
          className="outline-none after:absolute after:inset-0 after:rounded-md hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {recording.name}
        </a>
      ) : (
        recording.name
      )}
    </h2>
  );
  const actions = (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <IconAction
            icon={EllipsisVertical}
            size="icon-sm"
            label={`Actions for ${recording.name}`}
            className="relative"
          />
        }
      />
      <DropdownMenuContent regionLabel="Recording actions" align="end" className="w-40">
        {ready && (
          <>
            <DropdownMenuItem render={<a href={href} />}>
              <ExternalLink /> Open
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setDraft(recording.name);
                setEditing(true);
              }}
            >
              <Pencil /> Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem
          variant="destructive"
          disabled={active}
          onClick={onDelete}
          aria-label={`Delete ${recording.name}`}
        >
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const warning = !ready && (
    <div className="flex items-start gap-2 text-xs whitespace-normal text-muted-foreground">
      {active ? (
        <span className="mt-1 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
      ) : (
        <TriangleAlert className="shrink-0" />
      )}
      <span>
        {active
          ? 'Recording in progress. Finish in the pinned recorder tab.'
          : 'Interrupted recording. Capture ended before saving finished.'}
      </span>
    </div>
  );
  if (view === 'list') {
    return (
      <TableRow className="relative">
        <TableCell>
          <div className="flex items-center gap-3">
            <div className="hidden w-16 shrink-0 sm:block">
              <Poster recording={recording} />
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-1">
              {title}
              {warning}
              <div className="sm:hidden">{created}</div>
            </div>
          </div>
        </TableCell>
        <TableCell className="hidden sm:table-cell">{created}</TableCell>
        <TableCell>{ready ? duration : '—'}</TableCell>
        <TableCell>{actions}</TableCell>
      </TableRow>
    );
  }
  return (
    <article className="relative grid min-w-0 grid-cols-1 gap-2">
      <div className="relative">
        {ready ? (
          <>
            <Poster recording={recording} />
            <Badge className="absolute bottom-2 left-2">{duration}</Badge>
          </>
        ) : (
          <div className="grid aspect-video items-center rounded-md bg-muted px-4">{warning}</div>
        )}
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1">
          {title}
          {created}
        </div>
        {actions}
      </div>
    </article>
  );
}

export function Library() {
  const [recordings, setRecordings] = useState<Recording[]>([]),
    [loaded, setLoaded] = useState(false),
    [activeId, setActiveId] = useState<string>(),
    [loadError, setLoadError] = useState(''),
    [view, setView] = useState<View>('grid'),
    [usage, setUsage] = useState(''),
    [query, setQuery] = useState(''),
    [sort, setSort] = useState<Sort>('newest'),
    [pendingDelete, setPendingDelete] = useState<Recording | null>(null),
    [confirmClear, setConfirmClear] = useState(false),
    [importing, setImporting] = useState(false),
    [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  async function importFile(file: File | undefined) {
    if (!file || importing) return;
    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name)) {
      toast.error('Choose a video file (MP4, WebM or MOV).');
      return;
    }
    setImporting(true);
    const pending = toast.loading(`Importing “${file.name}”…`);
    try {
      const id = await importVideo(file);
      toast.success('Imported', { id: pending });
      location.search = `?project=${encodeURIComponent(id)}`;
    } catch (e) {
      toast.error(errorText(e), { id: pending });
      setImporting(false);
    }
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void importFile(e.dataTransfer.files[0]);
  };
  async function refresh() {
    try {
      const [records, sessionId, estimate] = await Promise.all([
        listRecordings(),
        activeSessionId(),
        navigator.storage.estimate().catch(() => undefined),
      ]);
      setLoadError('');
      setRecordings(records);
      setActiveId(sessionId);
      setUsage(
        estimate ? `${((estimate.usage ?? 0) / 1024 / 1024).toFixed(1)} MB on this device` : '',
      );
    } catch (e) {
      setLoadError(errorText(e));
    } finally {
      setLoaded(true);
    }
  }
  useEffect(() => {
    void refresh();
    void settings
      .get(['libraryView'])
      .then(({ libraryView }) => {
        if (libraryView === 'list') setView('list');
      })
      .catch(() => {});
  }, []);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recordings.filter((r) => !q || r.name.toLowerCase().includes(q));
    const by: Record<Sort, (a: Recording, b: Recording) => number> = {
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
      oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
      name: (a, b) => a.name.localeCompare(b.name),
      length: (a, b) => b.durationUs - a.durationUs,
    };
    return [...list].sort(by[sort]);
  }, [recordings, query, sort]);
  const items = visible.map((r) => (
    <ProjectItem
      key={r.id}
      recording={r}
      active={r.id === activeId}
      view={view}
      onRename={async (name) => {
        try {
          await renameProject(r.id, name);
          toast.success('Renamed');
          await refresh();
        } catch (e) {
          toast.error(errorText(e));
        }
      }}
      onDelete={() => setPendingDelete(r)}
    />
  ));
  const importButton = (
    <Button disabled={importing} onClick={() => picker.current?.click()}>
      <Plus /> Import video
    </Button>
  );
  return (
    <div
      className="flex min-h-screen flex-col"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        if (!importing) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
          setDragging(false);
      }}
      onDrop={onDrop}
    >
      <input
        ref={picker}
        type="file"
        accept={IMPORT_ACCEPT}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <AppHeader>
        {IS_EXTENSION && recordings.length > 0 && (
          <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
            Record with the toolbar button or <Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd> <Kbd>Y</Kbd>
          </span>
        )}
      </AppHeader>
      <main className="flex flex-1 flex-col gap-4 p-4">
        {dragging && (
          <div
            className="pointer-events-none fixed inset-0 z-50 flex bg-background/95"
            role="status"
          >
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Drop a video to import it</EmptyTitle>
                <EmptyDescription>MP4, WebM or MOV</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto flex items-baseline gap-2 text-xl font-semibold">
            Your recordings
            {loaded && !loadError && recordings.length > 0 && (
              <span className="text-control font-normal text-muted-foreground tabular-nums">
                {query.trim() ? `${visible.length} of ${recordings.length}` : recordings.length}
              </span>
            )}
          </h1>
          {recordings.length > 0 && (
            <div className="order-last flex w-full flex-wrap items-center gap-2 min-[820px]:order-none min-[820px]:w-auto">
              <InputGroup className="max-[480px]:basis-full min-[481px]:flex-1 min-[820px]:w-60 min-[820px]:flex-none">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  aria-label="Search recordings"
                  placeholder="Search recordings"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </InputGroup>
              <Choice<Sort>
                label="Sort recordings"
                className="w-36 max-[480px]:flex-1"
                value={sort}
                options={[
                  { id: 'newest', label: 'Newest first' },
                  { id: 'oldest', label: 'Oldest first' },
                  { id: 'name', label: 'Name' },
                  { id: 'length', label: 'Longest first' },
                ]}
                onChange={setSort}
              />
              <Segmented<View>
                className="w-18"
                label="Library view"
                value={view}
                options={[
                  { id: 'grid', label: <PanelsTopLeft />, title: 'Grid view' },
                  { id: 'list', label: <Menu />, title: 'List view' },
                ]}
                onChange={(next) => {
                  setView(next);
                  void settings.set({ libraryView: next }).catch(() => {});
                }}
              />
            </div>
          )}
          {(recordings.length > 0 || loadError) && importButton}
        </div>
        {importing && <Progress aria-label="Importing video" value={null} />}
        {loadError && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Couldn’t load recordings</AlertTitle>
            <AlertDescription>{loadError}</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={refresh}>
                Try again
              </Button>
            </AlertAction>
          </Alert>
        )}
        {!loaded ? (
          <div className={gridLayout} aria-busy>
            {Array.from({ length: 6 }, (_, i) => (
              <div className="grid gap-2" key={i}>
                <Skeleton className="aspect-video" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : !recordings.length ? (
          !loadError && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No recordings yet</EmptyTitle>
                <EmptyDescription>
                  {IS_EXTENSION ? (
                    <>
                      Click Lensprout in the toolbar or press <Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd>{' '}
                      <Kbd>Y</Kbd> to record a screen or window. You can also drop a video here.
                    </>
                  ) : (
                    <>
                      Drop an MP4, WebM or MOV here to edit it in this browser. Automatic zooms from
                      clicks require the Chrome extension.
                    </>
                  )}
                </EmptyDescription>
              </EmptyHeader>
              {importButton}
            </Empty>
          )
        ) : !visible.length ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No matches</EmptyTitle>
              <EmptyDescription>
                No recording matches “<span className="wrap-anywhere">{query}</span>”.
              </EmptyDescription>
            </EmptyHeader>
            <Button variant="outline" onClick={() => setQuery('')}>
              Clear search
            </Button>
          </Empty>
        ) : view === 'list' ? (
          <Table aria-label="Recordings" className="table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden w-52 sm:table-cell">Created</TableHead>
                <TableHead className="w-24">Duration</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{items}</TableBody>
          </Table>
        ) : (
          <div className={gridLayout}>{items}</div>
        )}
      </main>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-2 text-xs text-muted-foreground">
        <p className="mr-auto basis-full lg:flex-1">
          {IS_EXTENSION
            ? 'Uninstalling Lensprout or clearing extension storage removes recordings and edits. Download finished videos to keep a copy.'
            : 'Videos and edits stay in this browser. Clearing site data removes them. Download finished videos to keep a copy.'}
        </p>
        <span className="tabular-nums">{usage}</span>
        <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
          Clear temporary exports
        </Button>
      </footer>
      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The source recording and its edits are removed from this device. Exported videos you
              already downloaded are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                const target = pendingDelete;
                setPendingDelete(null);
                if (!target) return;
                try {
                  await deleteRecording(target.id);
                  toast.success(`Deleted “${target.name}”`);
                  await refresh();
                } catch (e) {
                  toast.error(errorText(e));
                }
              }}
            >
              Delete recording
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear temporary exports?</AlertDialogTitle>
            <AlertDialogDescription>
              Removes leftover MP4 exports and unused background images from this profile. Download
              any finished video first. Recordings and projects are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                setConfirmClear(false);
                try {
                  const result = await clearTemporaryExports();
                  toast.success(
                    `${result.removed} temporary exports removed${result.skipped ? `; ${result.skipped} busy files retained` : ''}.`,
                  );
                  await refresh();
                } catch (e) {
                  toast.error(errorText(e));
                }
              }}
            >
              Clear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
