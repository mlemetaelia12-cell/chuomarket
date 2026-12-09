import { createPwaIcon } from '@/lib/pwa-icons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const icon = await createPwaIcon(512, true);
    return new Response(new Uint8Array(icon), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(icon.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('ChuoBasket maskable PWA icon generation failed.', { error });
    return new Response('Icon unavailable', {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
