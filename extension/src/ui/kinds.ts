import {
  Crop,
  EyeOff,
  Gauge,
  Scissors,
  Type,
  Video,
  Volume2,
  ZoomIn,
  type LucideIcon,
} from '@/src/components/app/icons';
import type { ItemKind } from '../domain/segments';

/** Display name and icon for each timeline item type (and the project-wide crop). */
export const KIND_INFO: Record<ItemKind | 'crop', { label: string; icon: LucideIcon }> = {
  zoom: { label: 'Zoom', icon: ZoomIn },
  cut: { label: 'Trim', icon: Scissors },
  crop: { label: 'Crop', icon: Crop },
  speed: { label: 'Speed', icon: Gauge },
  audio: { label: 'Audio', icon: Volume2 },
  text: { label: 'Text', icon: Type },
  blur: { label: 'Blur', icon: EyeOff },
  camera: { label: 'Camera', icon: Video },
};

const kinds = Object.keys(KIND_INFO) as (keyof typeof KIND_INFO)[];

/** Keep the timeline, Insert menu and command palette in sync with the recording. */
export function addableKinds(hasCamera: boolean) {
  return hasCamera ? kinds : kinds.filter((kind) => kind !== 'camera');
}
