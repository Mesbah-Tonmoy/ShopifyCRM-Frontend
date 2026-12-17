export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'https://crm.zapioapps.com/backendapp';
const API_URL = `${BACKEND_URL}/api`;

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

/** Thrown for a non-2xx response. `errors` carries Laravel's per-field validation messages. */
export interface ApiError extends Error {
  status?: number;
  errors?: Record<string, string[]>;
  /** Machine-readable reason some endpoints add, e.g. `password_setup_required`. */
  code?: string;
  /** Seconds to wait, on a 429. */
  retryAfter?: number;
}

/** 403 codes meaning "finish setting up your account first", not "not allowed". */
export const ACCOUNT_SETUP_CODES = ['password_setup_required', 'two_factor_setup_required'] as const;
export type AccountSetupCode = (typeof ACCOUNT_SETUP_CODES)[number];

interface Handlers {
  /** The session ended (expired, or signed out elsewhere). */
  unauthorized?: (error: ApiError) => void;
  accountSetupRequired?: (code: AccountSetupCode) => void;
}

interface RequestOptions {
  body?: unknown;
  formData?: FormData;
  accept?: string;
}

/**
 * The CRM SPA talks to the API with a cookie session (Sanctum stateful mode):
 * every request carries the session cookie, and every write carries the
 * XSRF-TOKEN cookie's value back as the X-XSRF-TOKEN header. No token is kept
 * anywhere script can read it.
 */
class ApiService {
  private handlers: Handlers = {};
  private csrfRequest: Promise<void> | null = null;

  onUnauthorized(handler: Handlers['unauthorized']) {
    this.handlers.unauthorized = handler;
  }

  onAccountSetupRequired(handler: Handlers['accountSetupRequired']) {
    this.handlers.accountSetupRequired = handler;
  }

  private xsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]!) : null;
  }

  /** Make sure the CSRF cookie exists. Concurrent callers share one request. */
  async ensureCsrfCookie(force = false): Promise<void> {
    if (!force && this.xsrfToken()) return;

    this.csrfRequest ??= fetch(`${BACKEND_URL}/sanctum/csrf-cookie`, {
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    })
      .then(() => undefined)
      .finally(() => {
        this.csrfRequest = null;
      });

    return this.csrfRequest;
  }

  private async send(method: string, endpoint: string, options: RequestOptions = {}, retried = false): Promise<Response> {
    const isWrite = method !== 'GET';

    if (isWrite) {
      await this.ensureCsrfCookie();
    }

    const headers: Record<string, string> = {
      Accept: options.accept ?? 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const token = this.xsrfToken();
    if (isWrite && token) {
      headers['X-XSRF-TOKEN'] = token;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      credentials: 'include',
      body: options.formData ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });

    // 419: the CSRF token went stale (session rotated). Fetch a new one, retry once.
    if (response.status === 419 && !retried) {
      await this.ensureCsrfCookie(true);
      return this.send(method, endpoint, options, true);
    }

    return response;
  }

  private async toError(response: Response, fallback = 'An error occurred'): Promise<ApiError> {
    let data: { message?: string; errors?: Record<string, string[]>; code?: string } = {};
    try {
      data = await response.json();
    } catch {
      // Not JSON - keep the fallback message.
    }

    const error: ApiError = new Error(data.message || fallback);
    error.status = response.status;
    error.errors = data.errors;
    error.code = data.code;

    const retryAfter = Number(response.headers.get('Retry-After'));
    if (retryAfter > 0) error.retryAfter = retryAfter;

    if (response.status === 401) {
      this.handlers.unauthorized?.(error);
    } else if (response.status === 403 && ACCOUNT_SETUP_CODES.includes(error.code as AccountSetupCode)) {
      this.handlers.accountSetupRequired?.(error.code as AccountSetupCode);
    } else if (response.status === 429 && !data.message) {
      error.message = 'Too many attempts. Please wait a moment and try again.';
    }

    return error;
  }

  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    if (!response.ok) {
      throw await this.toError(response);
    }

    if (response.status === 204) {
      return { success: true, data: null as T };
    }

    return response.json();
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('GET', endpoint));
  }

  async post<T>(endpoint: string, body: unknown = {}): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('POST', endpoint, { body }));
  }

  async postForm<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('POST', endpoint, { formData }));
  }

  async put<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('PUT', endpoint, { body }));
  }

  async patch<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('PATCH', endpoint, { body }));
  }

  /**
   * `body` is optional because most deletes address the resource in the path.
   * Some need a payload instead - deleting a store's SES tenants is keyed by
   * shop domain, which does not belong in a URL path segment.
   */
  async delete<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.handleResponse<T>(await this.send('DELETE', endpoint, { body }));
  }

  /**
   * Fetch a file rather than JSON, and hand back the blob plus the name the
   * server gave it. (An explicit fetch, so failures come back as the API's
   * JSON message instead of a browser error page.)
   */
  async download(endpoint: string, fallbackFilename: string): Promise<{ blob: Blob; filename: string }> {
    const response = await this.send('GET', endpoint, { accept: 'text/csv, application/json' });

    if (!response.ok) {
      throw await this.toError(response, 'Download failed');
    }

    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = disposition.match(/filename="?([^";]+)"?/i);

    return {
      blob: await response.blob(),
      filename: match?.[1] ?? fallbackFilename,
    };
  }

  /** Headers for a raw fetch made outside this service (e.g. Echo channel auth). */
  async writeHeaders(): Promise<Record<string, string>> {
    await this.ensureCsrfCookie();
    const token = this.xsrfToken();

    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token ? { 'X-XSRF-TOKEN': token } : {}),
    };
  }
}

export const apiService = new ApiService();
