import { createHash, timingSafeEqual } from 'node:crypto';

export interface ViewerRequest {
  method: string;
  url: string;
  headers: Record<string, string | undefined>;
}

export interface ViewerSecurityContext {
  port: number;
  token: string;
}

export type ViewerRequestGate =
  | { ok: true; route: 'static' | 'api' }
  | { ok: false; status: 401 | 403 | 404 | 405; code: 'VIEWER_TOKEN' | 'VIEWER_HOST' | 'VIEWER_ORIGIN' | 'VIEWER_NOT_FOUND' | 'VIEWER_METHOD' };

function pathnameOf(url: string): string | null {
  try {
    return new URL(url, 'http://127.0.0.1').pathname;
  } catch {
    return null;
  }
}

function isKnownPath(pathname: string): boolean {
  return pathname === '/'
    || pathname.startsWith('/assets/')
    || pathname.startsWith('/vendor/')
    || pathname === '/api/state'
    || pathname === '/api/events';
}

function equalToken(actual: string, expected: string): boolean {
  return timingSafeEqual(
    createHash('sha256').update(actual).digest(),
    createHash('sha256').update(expected).digest(),
  );
}

export function isAllowedRequest(request: ViewerRequest, context: ViewerSecurityContext): ViewerRequestGate {
  const host = request.headers.host;
  if (host !== `127.0.0.1:${context.port}` && host !== `localhost:${context.port}`) {
    return { ok: false, status: 403, code: 'VIEWER_HOST' };
  }

  const fetchSite = request.headers['sec-fetch-site']?.toLowerCase();
  const origin = request.headers.origin;
  if (fetchSite === 'cross-site' || (origin !== undefined && origin !== `http://127.0.0.1:${context.port}` && origin !== `http://localhost:${context.port}`)) {
    return { ok: false, status: 403, code: 'VIEWER_ORIGIN' };
  }

  const pathname = pathnameOf(request.url);
  if (pathname === null || !isKnownPath(pathname)) {
    return { ok: false, status: 404, code: 'VIEWER_NOT_FOUND' };
  }

  const route = pathname === '/api/state' || pathname === '/api/events' ? 'api' : 'static';
  if (request.method !== 'GET' && !(request.method === 'HEAD' && route === 'static')) {
    return { ok: false, status: 405, code: 'VIEWER_METHOD' };
  }

  if (route === 'api') {
    const authorization = request.headers.authorization;
    if (authorization === undefined || !equalToken(authorization, `Bearer ${context.token}`)) {
      return { ok: false, status: 401, code: 'VIEWER_TOKEN' };
    }
  }

  return { ok: true, route };
}
