// Derive the public files from the original Lensprout MP4, editor playback and 2x screenshots.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../..');
const raw = join(root, 'store/raw'),
  build = join(root, 'store/build');
const media = join(root, 'landing/public/media'),
  screens = join(root, 'landing/src/assets/screens');
mkdirSync(build, { recursive: true });
const step = process.argv[2];
const pipeline = [
  'record',
  'style',
  'export',
  'play',
  'video',
  'playback',
  'recorder',
  'library',
  'screens',
  'images',
  'gifs',
  'compose',
];
if (step === 'all' || step === 'from') {
  const start = step === 'all' ? 0 : pipeline.indexOf(process.argv[3]);
  if (start < 0) throw Error('Choose a stage: ' + pipeline.join(', '));
  for (const stage of pipeline.slice(start)) {
    const script =
      stage === 'compose'
        ? 'compose'
        : ['video', 'playback', 'images', 'gifs'].includes(stage)
          ? 'media'
          : 'capture';
    console.log('Running', stage);
    execFileSync(process.execPath, [join(import.meta.dirname, script + '.mjs'), stage], {
      stdio: 'inherit',
    });
  }
  process.exit(0);
}
const run = (...args) =>
  execFileSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-filter_threads', '2', '-threads', '2', ...args],
    { stdio: 'inherit' },
  );
const clip = (name) => join(media, name + '-demo.mp4');
const mp4 = [
  '-an',
  '-c:v',
  'libx264',
  '-threads',
  '3',
  '-pix_fmt',
  'yuv420p',
  '-preset',
  'medium',
  '-movflags',
  '+faststart',
];
const still = (input, output, t = '0') =>
  run(
    '-ss',
    t,
    '-i',
    input,
    '-frames:v',
    '1',
    ...(output.endsWith('.jpg') ? ['-q:v', '2', '-pix_fmt', 'yuvj444p'] : []),
    output,
  );
const samples = [
  ['Revenue ranges', '2.15', '4'],
  ['Camera layout', '6.36', '3.2'],
  ['New invoice', '15.9', '5'],
];
function video() {
  run(
    '-i',
    join(raw, 'lensprout.mp4'),
    '-vf',
    'scale=1280:706:force_original_aspect_ratio=increase:force_divisible_by=2:flags=lanczos,crop=1280:706,setsar=1',
    ...mp4,
    '-crf',
    '19',
    clip('auto-zoom'),
  );
  still(clip('auto-zoom'), join(media, 'auto-zoom-demo.jpg'), '0.8');
  for (const [title, start, length] of samples) {
    run(
      '-ss',
      start,
      '-i',
      clip('auto-zoom'),
      '-t',
      length,
      ...mp4,
      '-crf',
      '19',
      join(raw, title + '.mp4'),
    );
  }
  for (const [name, t] of [
    ['click', '3.8'],
    ['typing', '17.85'],
  ])
    still(join(raw, 'lensprout.mp4'), join(raw, name + '.png'), t);
}
function playback() {
  const { playback } = JSON.parse(readFileSync(join(raw, 'session.json'), 'utf8'));
  run(
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    join(raw, playback, 'frames.txt'),
    '-vf',
    'fps=30,scale=1600:884:flags=lanczos,setsar=1',
    ...mp4,
    '-crf',
    '19',
    clip('editor'),
  );
  still(clip('editor'), join(media, 'editor-demo.jpg'), '7.85');
}
function images() {
  for (const [name, size] of Object.entries({
    'editor-zoom': '1280:800',
    'editor-dark': '1280:800',
    'editor-3d': '1280:800',
    'editor-3d-webcam': '1875:1029',
    recorder: '1280:800',
    library: '1857:996',
  })) {
    const target = name === 'library' ? 'library-cards.webp' : name.replace('-zoom', '') + '.png';
    run(
      '-i',
      join(raw, name + '.png'),
      '-vf',
      'scale=' + size + ':flags=lanczos,format=rgb24',
      ...(name === 'library' ? ['-c:v', 'libwebp', '-quality', '95'] : []),
      join(screens, target),
    );
  }
}
function gif(name, width, height, limit) {
  const file = name === 'editor' ? 'editor-tour.gif' : 'auto-zoom.gif';
  const output = join(build, file);
  const palette = join(build, name + '-palette.png');
  for (const fps of [9, 8, 7, 6, 5, 4]) {
    const filter = `fps=${fps},scale=${width}:${height}:flags=lanczos,setsar=1`;
    // Two passes avoid buffering the entire movie in memory.
    run('-i', clip(name), '-vf', filter + ',palettegen=max_colors=96', palette);
    run(
      '-i',
      clip(name),
      '-i',
      palette,
      '-filter_complex_threads',
      '2',
      '-filter_complex',
      `[0:v]${filter}[v];[v][1:v]paletteuse=dither=none:diff_mode=rectangle`,
      '-loop',
      '0',
      output,
    );
    console.log(output, fps, statSync(output).size);
    if (statSync(output).size <= limit) {
      copyFileSync(output, join(root, 'docs/media', file));
      return;
    }
  }
  throw Error('GIF exceeds size budget: ' + name);
}
const stages = {
  video,
  playback,
  images,
  gifs: () => {
    gif('auto-zoom', 800, 441, 5127951);
    gif('editor', 960, 530, 2939169);
  },
};
if (!stages[step]) throw Error('Choose ' + Object.keys(stages).join(', '));
stages[step]();
