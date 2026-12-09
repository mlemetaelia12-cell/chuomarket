import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

let sourceIcon: Promise<Buffer> | undefined;

function loadSourceIcon() {
  sourceIcon ??= readFile(
    path.join(process.cwd(), 'public', 'icons', 'chuobasket-pwa-20261209.png'),
  );
  return sourceIcon;
}

export async function createPwaIcon(size: number, maskable = false): Promise<Buffer> {
  const source = await loadSourceIcon();

  if (!maskable) {
    return sharp(source)
      .resize(size, size, { fit: 'cover' })
      .png()
      .toBuffer();
  }

  const safeSize = Math.round(size * 0.8);
  const safeIcon = await sharp(source)
    .resize(safeSize, safeSize, { fit: 'contain' })
    .png()
    .toBuffer();
  const inset = Math.floor((size - safeSize) / 2);

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: '#07172F',
    },
  })
    .composite([{ input: safeIcon, left: inset, top: inset }])
    .png()
    .toBuffer();
}
