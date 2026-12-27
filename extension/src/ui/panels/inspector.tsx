import { Children, isValidElement, useState, type ReactNode } from 'react';
import type { Project } from '../../domain/model';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/src/components/ui/accordion';
import { cn } from '@/src/lib/utils';

export type Update = (change: (p: Project) => Project, coalesce?: string) => void;

/**
 * Collapsible inspector sections. Open sections are remembered per panel in localStorage, so the
 * inspector keeps the layout the user chose.
 */
export function Inspector({
  id,
  children,
  defaultClosed = [],
}: {
  id: string;
  children: ReactNode;
  defaultClosed?: string[];
}) {
  const key = `inspector:${id}`;
  const [closed, setClosed] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored === null) return defaultClosed;
      const value: unknown = JSON.parse(stored);
      return Array.isArray(value) ? value : defaultClosed;
    } catch {
      return defaultClosed;
    }
  });
  const names = sectionNames(children);
  return (
    <Accordion
      multiple
      onKeyDown={(event) => {
        // Keep handled navigation keys from seeking the timeline.
        if (event.defaultPrevented) event.stopPropagation();
      }}
      value={[...names].filter((s) => !closed.includes(s))}
      onValueChange={(open) => {
        const next = [
          ...closed.filter((s) => !names.has(s)),
          ...[...names].filter((s) => !open.includes(s)),
        ];
        setClosed(next);
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* Storage can be unavailable; the layout then simply resets. */
        }
      }}
      className="min-w-0 text-control"
    >
      {children}
    </Accordion>
  );
}
function sectionNames(children: ReactNode) {
  const names = new Set<string>();
  Children.forEach(children, (child) => {
    if (isValidElement<{ title?: string }>(child) && typeof child.props.title === 'string')
      names.add(child.props.title);
  });
  return names;
}

export function Section({
  title,
  badge,
  triggerRef,
  children,
}: {
  title: string;
  badge?: ReactNode;
  triggerRef?: React.Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={title}>
      <AccordionTrigger ref={triggerRef}>
        <span className="flex items-center gap-2">
          {title}
          {badge}
        </span>
      </AccordionTrigger>
      <AccordionContent>{children}</AccordionContent>
    </AccordionItem>
  );
}

/** Non-collapsible block for content that should always be visible. */
export function Block({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'grid min-w-0 grid-cols-1 gap-2 px-4 py-3 text-control not-last:border-b',
        className,
      )}
    >
      {children}
    </div>
  );
}
