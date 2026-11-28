let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setUnauthorizedHandler(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = await res.json();
      const nextToken = json?.data?.accessToken || null;
      inMemoryAccessToken = nextToken;
      return nextToken;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export class ApiError extends Error {
  status: number;
  data?: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers: customHeaders, ...rest } = options;

  const buildHeaders = (token: string | null): HeadersInit => {
    const h: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
      ...(customHeaders as Record<string, string>),
    };
    if (!(rest.body instanceof FormData) && !h['Content-Type']) {
      h['Content-Type'] = 'application/json';
    }
    if (token) {
      h['Authorization'] = `Bearer ${token}`;
    }
    return h;
  };

  let res = await fetch(endpoint, {
    ...rest,
    credentials: 'include',
    headers: buildHeaders(inMemoryAccessToken),
  });

  if (res.status === 401 && !skipAuthRefresh && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/refresh')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await fetch(endpoint, {
        ...rest,
        credentials: 'include',
        headers: buildHeaders(newToken),
      });
    } else if (onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
  }

  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    throw new ApiError(json?.message || 'Request failed.', res.status, json);
  }

  return json as T;
}
