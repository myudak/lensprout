import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Circle, LibraryBig, Pause, Play, Square, TriangleAlert } from '@/src/components/app/icons';
import { CancelledError, startRecording, request } from '../../src/capture/record';
import type { CaptureMode, Session, Message } from '../../src/domain/model';
import { formatTime, errorText } from '../../src/lib/format';
import { AppHeader, AppProviders, SwitchRow } from '../../src/components/app/app';
import { Button, buttonVariants } from '../../src/components/ui/button';
import { Skeleton } from '../../src/components/ui/skeleton';
import { Kbd } from '../../src/components/ui/kbd';
import { Spinner } from '../../src/components/ui/spinner';
import { Alert, AlertDescription, AlertTitle } from '../../src/components/ui/alert';
import {
  DevicePanel,
  DEFAULT_PREFS,
  deviceOptions,
  loadPrefs,
  savePrefs,
  type Prefs,
} from './devices';
import '../../src/ui/globals.css';
type Controller = Awaited<ReturnType<typeof startRecording>>;
type State =
  | 'loading'
  | 'ready'
  | 'preparing'
  | 'recording'
  | 'paused'
  | 'stopping'
  | 'finalizing'
  | 'saved'
  | 'failed';

function Recorder() {
  const [session, setSession] = useState<Session>();
  const [state, setState] = useState<State>('loading'),
    [error, setError] = useState(''),
    [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS),
    [prefsLoaded, setPrefsLoaded] = useState(false),
    [mode, setMode] = useState<CaptureMode>('screen'),
    [time, setTime] = useState(0);
  const controller = useRef<Controller | null>(null),
    video = useRef<HTMLVideoElement>(null),
    busy = useRef(false),
    stateRef = useRef(state);
  stateRef.current = state;
  const audio = prefs.audio;
  useEffect(() => {
    void loadPrefs().then((p) => {
      setPrefs(p);
      setPrefsLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (prefsLoaded) savePrefs(prefs);
  }, [prefs, prefsLoaded]);
  useEffect(() => {
    void (async () => {
      const id = new URLSearchParams(location.search).get('session');
      // The controller publishes the session just after creating this tab.
      for (let i = 0; i < 20; i++) {
        const s = (await chrome.storage.session.get('session')).session as Session | undefined;
        if (s?.id === id) {
          if (s.status !== 'ready' || s.mode) {
            await request({ type: 'end-session', sessionId: s.id });
            throw new Error(
              'The recording page was reloaded. The interrupted recording remains in the library; click Lensprout to start again.',
            );
          }
          setSession(s);
          // Screen or window only. Tab capture remains as internal plumbing for automated tests,
          // which cannot drive Chrome's screen picker (see DECISIONS D57).
          const dev = (await chrome.storage.local.get('devCaptureMode')) as {
            devCaptureMode?: string;
          };
          setMode(dev.devCaptureMode === 'tab' && s.sourceTabId !== undefined ? 'tab' : 'screen');
          setState('ready');
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new Error('Open this page by clicking the Lensprout toolbar button.');
    })().catch((e) => {
      setError(errorText(e));
      setState('failed');
    });
    const interval = setInterval(() => setTime(controller.current?.elapsed() ?? 0), 100);
    const listener = (m: Message) => {
      if (m.type !== 'control') return;
      if (m.command === 'stop' && controller.current) {
        controller.current.stop();
        setState('stopping');
      }
      if (m.command === 'resume' && stateRef.current === 'paused') void pause();
      if (m.command === 'pause' && stateRef.current === 'recording') void pause();
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      clearInterval(interval);
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, []);
  useEffect(() => {
    const prevent = (e: BeforeUnloadEvent) => {
      if (controller.current && !['saved', 'failed'].includes(state)) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [state]);
  async function start() {
    if (!session || busy.current) return;
    busy.current = true;
    setState('preparing');
    setError('');
    try {
      controller.current = await startRecording(
        session,
        { audio, mode, ...deviceOptions(prefs) },
        (id) => {
          controller.current = null;
          setState('saved');
          location.replace(`/editor.html?project=${id}`);
        },
        (message) => {
          setError(message);
          setState('failed');
        },
        () => setState('finalizing'),
      );
      setState('recording');
    } catch (e) {
      if (e instanceof CancelledError) {
        setState('ready');
        return;
      }
      await request({ type: 'end-session', sessionId: session.id }).catch(() => {});
      setError(`${errorText(e)} Click Lensprout in the toolbar to start a new session.`);
      setState('failed');
    } finally {
      busy.current = false;
    }
  }
  async function pause() {
    if (!controller.current || busy.current) return;
    busy.current = true;
    try {
      if (stateRef.current === 'paused') {
        await controller.current.resume();
        setState('recording');
      } else {
        await controller.current.pause();
        setTime(controller.current.elapsed());
        setState('paused');
      }
    } catch (e) {
      setError(errorText(e));
      controller.current.stop();
      setState('stopping');
    } finally {
      busy.current = false;
    }
  }
  const live = state === 'recording' || state === 'paused';
  useEffect(() => {
    const v = video.current;
    if (live && v && controller.current && !v.srcObject) {
      v.srcObject = controller.current.stream;
      void v.play().catch(() => {});
    }
  }, [live]);
  const setup = state === 'ready' || state === 'loading';
  const status = {
    loading: 'New recording',
    ready: 'New recording',
    preparing: prefs.countdown ? 'Counting down…' : 'Preparing capture…',
    recording: 'Recording',
    paused: 'Paused',
    stopping: 'Saving recording…',
    finalizing: 'Preparing your project…',
    saved: 'Recording saved',
    failed: 'Recording failed',
  }[state];
  return (
    <div className="min-h-screen">
      <AppHeader>
        <a href="/editor.html" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          <LibraryBig /> Library
        </a>
      </AppHeader>
      <main className="mx-auto grid w-full max-w-xl gap-3 px-4 py-4 sm:py-6">
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl font-semibold" aria-live="polite">
            {state === 'recording' && <span className="size-2 rounded-full bg-brand" aria-hidden />}
            {state === 'paused' && <Pause />}
            {['preparing', 'stopping', 'finalizing'].includes(state) && <Spinner />}
            {status}
          </h1>
          {!setup && (
            <span className="time font-mono text-xl font-medium tabular-nums">
              {formatTime(time).slice(0, 5)}
            </span>
          )}
        </div>
        {setup ? (
          <div className="divide-y rounded-lg border bg-card">
            <div className="grid grid-cols-1 gap-2 px-4 py-3">
              <SwitchRow
                label={
                  mode === 'tab'
                    ? 'Include tab audio'
                    : 'Include system audio when Chrome offers it'
                }
                checked={audio}
                onChange={(value) => setPrefs((p) => ({ ...p, audio: value }))}
              />
              {state === 'ready' && prefsLoaded ? (
                <DevicePanel prefs={prefs} onChange={setPrefs} />
              ) : (
                <Skeleton className="h-28" />
              )}
            </div>
            <div className="grid gap-3 p-4">
              <p className="text-control text-muted-foreground">
                {mode === 'tab' ? (
                  'Only your previous tab is captured. Clicks and typing on the page trigger automatic zooms.'
                ) : (
                  <>
                    Choose a screen or window, then click{' '}
                    <strong className="font-medium text-foreground">Hide</strong> on Chrome’s
                    sharing bar. Auto zoom follows clicks and typing on Chrome pages.
                  </>
                )}{' '}
                Stop from this pinned tab or the Lensprout toolbar button.
              </p>
              <Button
                variant="record"
                size="lg"
                disabled={state !== 'ready' || !prefsLoaded}
                onClick={start}
              >
                <Circle className="fill-current" /> Start recording
              </Button>
            </div>
          </div>
        ) : state === 'preparing' ? (
          <p className="text-control text-muted-foreground">
            You’ll return to your previous tab. Recording starts{' '}
            {prefs.countdown ? `after a ${prefs.countdown}-second countdown` : 'immediately'}.
          </p>
        ) : (
          state !== 'failed' && (
            <>
              <video
                ref={video}
                muted
                playsInline
                aria-label="Recording preview"
                className="aspect-video max-h-[50vh] w-full rounded-lg bg-stage object-contain"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="lg"
                  className="flex-1"
                  disabled={!live}
                  onClick={pause}
                >
                  {state === 'paused' ? <Play /> : <Pause />}
                  {state === 'paused' ? 'Resume recording' : 'Pause recording'}
                </Button>
                <Button
                  size="lg"
                  className="flex-1"
                  disabled={!live}
                  onClick={() => {
                    setState('stopping');
                    controller.current?.stop();
                  }}
                >
                  <Square className="fill-current" /> Stop & open editor
                </Button>
              </div>
              <p className="text-control text-muted-foreground">
                {live && (
                  <>
                    {state === 'paused' ? 'Resume' : 'Stop'} with the Lensprout toolbar button or{' '}
                    <Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd> <Kbd>Y</Kbd>.{' '}
                  </>
                )}
                Keep this pinned tab open until the editor opens.
              </p>
            </>
          )
        )}
        {error && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle>Recording problem</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <p className="text-xs text-muted-foreground">
          Up to 30 minutes per recording. Everything stays on this device.
        </p>
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <AppProviders>
    <Recorder />
  </AppProviders>,
);
