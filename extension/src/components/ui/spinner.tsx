import { cn } from '@/src/lib/utils';
import { HugeiconsIcon, Loading03Icon } from '@/src/components/app/icons';

function Spinner({ className, ...props }: React.ComponentProps<'svg'>) {
  return (
    <HugeiconsIcon
      icon={Loading03Icon}
      size={16}
      strokeWidth={1.75}
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      className={cn('size-4 animate-spin', className)}
      {...(props as Record<string, unknown>)}
    />
  );
}

export { Spinner };
