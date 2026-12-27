import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps } from 'react';

export {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  ChromeIcon,
  Moon02Icon,
  Sun01Icon,
} from '@hugeicons/core-free-icons';

export function Icon(props: ComponentProps<typeof HugeiconsIcon>) {
  return <HugeiconsIcon aria-hidden="true" size={16} strokeWidth={1.75} {...props} />;
}
