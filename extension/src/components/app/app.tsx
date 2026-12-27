import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  ChevronRight,
  RefreshCw,
  TriangleAlert,
  type LucideIcon,
} from '@/src/components/app/icons';
import { Logo, Mascot } from '@/src/components/brand/brand';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/src/components/ui/popover';
import { Input } from '@/src/components/ui/input';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from '@/src/components/ui/breadcrumb';
import { Field, FieldLabel, FieldDescription, FieldTitle } from '@/src/components/ui/field';
import { Slider } from '@/src/components/ui/slider';
import { Button } from '@/src/components/ui/button';
import { AnimatedThemeToggler } from '@/src/components/ui/animated-theme-toggler';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { Toaster } from '@/src/components/ui/sonner';
import { Kbd } from '@/src/components/ui/kbd';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/src/components/ui/alert';
import { Switch } from '@/src/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/src/components/ui/toggle-group';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/src/components/ui/input-group';
import { cn } from '@/src/lib/utils';
import { IS_EXTENSION } from '@/src/platform';
import { staleInstall } from '@/src/lib/format';
import { ThemeProvider, useTheme } from '@/src/ui/theme';

export const libraryHref = IS_EXTENSION ? '/editor.html' : import.meta.env.BASE_URL;

/** Theme, tooltips and toasts for every extension page. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider delay={350}>
        {children}
        <Toaster position="bottom-right" closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href={libraryHref}
      title="Lensprout library"
      aria-label="Lensprout library"
      className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {compact ? <Mascot className="size-7" /> : <Logo />}
    </a>
  );
}

/**
 * Light/dark toggle with Magic UI's circular reveal (View Transitions). "System" stays available
 * under View → Theme in the editor menubar.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <AnimatedThemeToggler
            theme={resolvedTheme}
            onThemeChange={setTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          />
        }
      />
      <TooltipContent>{resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}</TooltipContent>
    </Tooltip>
  );
}

/** Shown when Chrome still runs an older manifest than the rebuilt pages (see staleInstall). */
export function UpdateNotice({ className }: { className?: string }) {
  const [stale] = useState(staleInstall);
  if (!stale) return null;
  return (
    <Alert className={cn('shrink-0 rounded-none border-x-0 border-t-0 px-4', className)}>
      <TriangleAlert />
      <AlertTitle>Reload needed</AlertTitle>
      <AlertDescription>
        Chrome is still running Lensprout {chrome.runtime.getManifest().version}. Reload to finish
        updating. Chrome may ask for screen capture permission.
      </AlertDescription>
      <AlertAction>
        <Button size="sm" onClick={() => chrome.runtime.reload()}>
          <RefreshCw /> Reload extension
        </Button>
      </AlertAction>
    </Alert>
  );
}

export function AppHeader({
  crumb,
  menubar,
  children,
  className,
}: {
  crumb?: ReactNode;
  /** Editor menubar, shown after the breadcrumb on wide screens. */
  menubar?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-4',
          className,
        )}
      >
        <Brand compact={!!crumb} />
        {crumb && (
          <Breadcrumb aria-label="Breadcrumb" className="min-w-0">
            <BreadcrumbList className="flex-nowrap gap-1">
              <BreadcrumbItem className="hidden shrink-0 sm:flex">
                <BreadcrumbLink href={libraryHref}>Library</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block">
                <ChevronRight />
              </BreadcrumbSeparator>
              <BreadcrumbItem aria-current="page" className="min-w-0 text-foreground">
                {crumb}
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
        {menubar && <div className="ml-2 hidden shrink-0 lg:block">{menubar}</div>}
        <span className="flex-1" />
        {children}
        <ThemeToggle />
      </header>
      <UpdateNotice />
    </>
  );
}

/** Labelled rail tab (icon over a short label), as in the Lensprout editor concept. */
export function RailButton({
  icon: Icon,
  label,
  active,
  onClick,
  title,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <Button variant="ghost" size="rail" aria-pressed={active} title={title} onClick={onClick}>
      <Icon />
      {label}
    </Button>
  );
}

/** Icon-only button with a tooltip (and optional shortcut); the label is its accessible name. */
export function IconAction({
  icon: Icon,
  label,
  shortcut,
  active,
  className,
  variant = 'ghost',
  size = 'icon',
  side = 'top',
  ...rest
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  variant?: 'ghost' | 'outline' | 'secondary' | 'default';
  size?: 'icon' | 'icon-sm' | 'icon-lg';
  side?: 'top' | 'bottom' | 'left' | 'right';
} & Omit<React.ComponentProps<typeof Button>, 'size' | 'variant'>) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={variant}
            size={size}
            aria-label={label}
            aria-pressed={active}
            className={className}
            {...rest}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side={side} className="flex items-center gap-2">
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

/** Single-choice segmented control (ToggleGroup). Items are buttons with aria-pressed. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { id: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(values) => {
        const next = values[0] as T | undefined;
        if (next !== undefined && next !== value) onChange(next);
      }}
      variant="segmented"
      spacing={1}
      className={cn('w-full', className)}
    >
      {options.map((o) => {
        const hint = o.title ?? (typeof o.label === 'string' ? o.label : undefined);
        const item = (
          <ToggleGroupItem
            key={o.id}
            value={o.id}
            className="basis-auto"
            aria-label={typeof o.label === 'string' ? undefined : o.title}
          >
            <span className="truncate">{o.label}</span>
          </ToggleGroupItem>
        );
        return hint ? (
          <Tooltip key={o.id}>
            <TooltipTrigger render={item} />
            <TooltipContent>{hint}</TooltipContent>
          </Tooltip>
        ) : (
          item
        );
      })}
    </ToggleGroup>
  );
}

export function SwitchRow({
  label,
  checked,
  onChange,
  disabled,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  description?: string;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal" data-disabled={disabled} className="min-h-8">
      <div className="min-w-0 flex-1">
        <FieldLabel htmlFor={id} className="w-full cursor-pointer font-normal">
          {label}
        </FieldLabel>
        {description && (
          <FieldDescription id={id + '-description'} className="mt-1 text-xs">
            {description}
          </FieldDescription>
        )}
      </div>
      <Switch
        id={id}
        aria-label={label}
        aria-describedby={description ? id + '-description' : undefined}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </Field>
  );
}

/** Label on the left, control on the right (reference inspector style). */
const propertyRow = 'grid min-h-8 grid-cols-[minmax(0,3fr)_minmax(0,5fr)] items-center gap-2';

export function FieldRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Field orientation="horizontal" className={cn(propertyRow, className)}>
      <FieldTitle className="min-w-0 font-normal">{label}</FieldTitle>
      <div className="flex min-w-0 items-center justify-end gap-2">{children}</div>
    </Field>
  );
}

/** Keep the output column aligned even as the value changes. */
export function SliderRow({
  label,
  thumbLabel = label,
  value,
  min,
  max,
  step,
  onChange,
  onCommit,
  disabled,
  format = String,
  className,
}: {
  label: string;
  thumbLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  disabled?: boolean;
  format?: (value: number) => string;
  className?: string;
}) {
  return (
    <FieldRow label={label} className={cn(disabled && 'opacity-50', className)}>
      <Slider
        thumbLabel={thumbLabel}
        className="min-w-0 flex-1"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onValueChange={(n) => onChange(n as number)}
        onValueCommitted={(n) => onCommit?.(n as number)}
      />
      <output className="w-12 shrink-0 text-right font-mono text-xs tabular-nums">
        {format(value)}
      </output>
    </FieldRow>
  );
}

/** Numeric input that commits on blur/Enter, so typing does not create one edit per keystroke. */
export function NumberField({
  label,
  displayLabel = label,
  value,
  onValue,
  min,
  max,
  step = 0.1,
  suffix,
}: {
  label: string;
  displayLabel?: string;
  value: number;
  onValue: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  const id = useId();
  const shown = String(Math.round(value * 1000) / 1000);
  const [draft, setDraft] = useState(shown);
  useEffect(() => setDraft(shown), [shown]);
  return (
    <Field orientation="horizontal" className={propertyRow}>
      <FieldLabel htmlFor={id} className="font-normal">
        {displayLabel}
      </FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={id}
          className="font-mono tabular-nums"
          type="number"
          aria-label={label}
          value={draft}
          min={min}
          max={max}
          step={step}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const n = Number(draft);
            if (draft !== '' && Number.isFinite(n)) onValue(n);
            setDraft(shown);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
        {suffix && (
          <InputGroupAddon align="inline-end">
            <InputGroupText aria-hidden>{suffix}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Field>
  );
}

/** A labelled single-choice dropdown (shadcn Select); the trigger is a combobox named `label`. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'default',
  className,
  disabled,
}: {
  label: string;
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (value: T) => void;
  size?: 'sm' | 'default';
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      items={options.map((o) => ({ value: o.id, label: o.label }))}
      value={value}
      onValueChange={(v) => v !== null && onChange(v as T)}
      disabled={disabled}
    >
      <SelectTrigger
        size={size}
        aria-label={label}
        className={cn('w-40 group-data-[orientation=horizontal]/field:w-full', className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const SWATCHES = [
  '#ffffff',
  '#111827',
  '#453d70',
  '#e86a47',
  '#b94025',
  '#fabd62',
  '#a6bfa0',
  '#3b82f6',
  '#facc15',
  '#ef4444',
  '#22c55e',
  '#ec4899',
];
/** Color choice: a swatch popover with a hex field and the system picker for anything else. */
export function ColorPicker({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            disabled={disabled}
            aria-label={`${label}: ${value}`}
            className="w-full justify-start"
          />
        }
      >
        <span
          aria-hidden
          className="size-4 rounded-sm border border-foreground/20"
          style={{ background: value }}
        />
        <span className="font-mono text-xs uppercase">{value}</span>
      </PopoverTrigger>
      <PopoverContent aria-label={label} className="grid w-60 gap-3 p-3" align="end">
        <ToggleGroup
          aria-label={label}
          value={[value.toLowerCase()]}
          onValueChange={(v) => v[0] && onChange(v[0] as string)}
          variant="swatch"
          spacing={2}
          className="grid w-full grid-cols-6"
        >
          {SWATCHES.map((c) => (
            <ToggleGroupItem key={c} value={c} aria-label={c} title={c} style={{ background: c }} />
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <Input
            aria-label={`${label} hex`}
            value={hex}
            maxLength={7}
            onChange={(e) => {
              setHex(e.target.value);
              if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
            }}
            onBlur={() => setHex(value)}
            className="font-mono tabular-nums"
          />
          <label className="relative grid size-8 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-input focus-within:ring-2 focus-within:ring-ring">
            <span className="sr-only">{label}: custom color</span>
            <span aria-hidden className="size-full" style={{ background: value }} />
            <input
              type="color"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Single-choice grid of tiles (shadcn ToggleGroup): device frames, cursor packs, wallpapers,
 * swatches. Each tile is a toggle button named by `label` (aria-pressed marks the choice).
 */
export function TileGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  itemClassName,
  variant = 'tile',
}: {
  label: string;
  value: T | null;
  options: { id: T; label: string; content?: ReactNode; style?: React.CSSProperties }[];
  onChange: (value: T) => void;
  className?: string;
  itemClassName?: string;
  variant?: 'tile' | 'swatch';
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={value === null ? [] : [value]}
      onValueChange={(values) => {
        const next = values[0] as T | undefined;
        if (next !== undefined && next !== value) onChange(next);
      }}
      variant={variant}
      className={cn('grid w-full grid-cols-3', className)}
    >
      {options.map((o) => (
        <Tooltip key={o.id}>
          <TooltipTrigger
            render={
              <ToggleGroupItem
                value={o.id}
                aria-label={o.label}
                style={o.style}
                className={itemClassName}
              />
            }
          >
            {o.content ?? o.label}
          </TooltipTrigger>
          <TooltipContent>{o.label}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
