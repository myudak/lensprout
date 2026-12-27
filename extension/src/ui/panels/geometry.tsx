import type { KeyboardEvent } from 'react';
import type { Point, Rect } from '../../domain/model';

/** Keep editor shortcuts from seeking the timeline while nudging a point or frame. */
export function nudge(event: KeyboardEvent, step = 0.01): Point | undefined {
  const distance = event.shiftKey ? step * 5 : step;
  const delta = {
    ArrowLeft: { x: -distance, y: 0 },
    ArrowRight: { x: distance, y: 0 },
    ArrowUp: { x: 0, y: -distance },
    ArrowDown: { x: 0, y: distance },
  }[event.key];
  if (delta) {
    event.preventDefault();
    event.stopPropagation();
  }
  return delta;
}

export const frameStyle =
  'relative w-full touch-none rounded-md bg-black select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground';

/** Dim the pixels outside the selected area without clipping handles along the edges. */
export function FrameMask({ rect }: { rect: Rect }) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full rounded-md"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
    >
      <path
        fill="black"
        fillOpacity=".45"
        fillRule="evenodd"
        d={`M0 0H1V1H0Z M${rect.x} ${rect.y}h${rect.width}v${rect.height}h${-rect.width}Z`}
      />
    </svg>
  );
}
