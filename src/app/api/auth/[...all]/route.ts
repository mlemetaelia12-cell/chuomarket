import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

const handlers = toNextJsHandler(auth);

// The admin plugin's HTTP endpoints are switched off; see /api/admin instead.
function blocked(request: Request) {
  return decodeURIComponent(new URL(request.url).pathname).toLowerCase().includes('/api/auth/admin');
}

const notFound = () => new Response(null, { status: 404 });

export const GET = (request: Request) => (blocked(request) ? notFound() : handlers.GET(request));
export const POST = (request: Request) => (blocked(request) ? notFound() : handlers.POST(request));
