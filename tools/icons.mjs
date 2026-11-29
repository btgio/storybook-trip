// Exports PNG icons from the icon SVG. iPadOS does not use SVG touch icons,
// and icons must be opaque, so the SVG carries its own full background.

import sharp from 'sharp';
import path from 'node:path';

export const ICON_SIZES = [152, 167, 180, 192, 512];

export async function exportIcons(svgPath, outDir) {
  await Promise.all(
    ICON_SIZES.map((size) =>
      sharp(svgPath, { density: 384 })
        .resize(size, size)
        .flatten({ background: '#f6ead3' })
        .png()
        .toFile(path.join(outDir, `icon-${size}.png`)),
    ),
  );
}
