export interface ViewerRequest {
  method: string;
  url: string;
  headers: Record<string, string | undefined>;
}

export interface ViewerSecurityContext {
  port: number;
}

export type ViewerRequestGate =
  | { ok: true; route: 'static' }
  | { ok: false; status: 403 | 404 | 405; code: 'VIEWER_HOST' | 'VIEWER_ORIGIN' | 'VIEWER_NOT_FOUND' | 'VIEWER_METHOD' };

function pathnameOf(url: string): string | null {
  try {
    return new URL(url, 'http://127.0.0.1').pathname;
  } catch {
    return null;
  }
}

function isSafePathname(pathname: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded.includes('\\') || decoded.includes('\0')) return false;
  return !decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

function isKnownPath(pathname: string): boolean {
  return pathname === '/'
    || pathname.startsWith('/assets/')
    || /^\/vendor\/(?:protocol|pixel|runtime|render-canvas2d)\//.test(pathname);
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
  if (pathname === null || !isSafePathname(pathname) || !isKnownPath(pathname)) {
    return { ok: false, status: 404, code: 'VIEWER_NOT_FOUND' };
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return { ok: false, status: 405, code: 'VIEWER_METHOD' };
  }

  return { ok: true, route: 'static' };
}
