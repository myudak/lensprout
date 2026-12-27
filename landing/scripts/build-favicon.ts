// Generate the unframed logo from the same geometry as the header.
import { writeFileSync } from 'node:fs';
import { MASCOT_VIEWBOX, mascotShapes, shapesToMarkup } from '../src/brand/mascot-shapes.ts';

const logo = shapesToMarkup(mascotShapes());
writeFileSync(
  new URL('../public/favicon.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MASCOT_VIEWBOX}">${logo}</svg>\n`,
);
