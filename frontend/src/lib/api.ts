const TOKEN_KEY = "sita.accessToken";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export interface ApiResponse<T> {
  statusCode: number;
  message?: string;
  error?: string;
  data?: T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(sanitizeApiMessage(message));
    this.name = "ApiError";
  }
}

function sanitizeApiMessage(message: string): string {
  const normalized = message.trim();
  const technicalTerms = [
    "prisma",
    "database_url",
    "invocation",
    "environment variable",
    "stack trace",
    "node_modules",
    "src/modules",
  ];
  const lowerMessage = normalized.toLowerCase();
  if (technicalTerms.some((term) => lowerMessage.includes(term))) {
    return "Server tidak dapat memproses permintaan saat ini. Periksa koneksi backend dan database.";
  }
  return normalized || "Permintaan gagal.";
}

export function getAccessToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers);
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server. Pastikan backend berjalan dan konfigurasi API sudah benar.",
      0,
    );
  }

  let payload: ApiResponse<T>;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError("Server mengembalikan response yang tidak dapat dibaca.", response.status);
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearAccessToken();
      window.dispatchEvent(new Event("sita:unauthorized"));
    }
    throw new ApiError(
      payload.message || payload.error || `Permintaan gagal (${response.status}).`,
      response.status,
    );
  }

  return payload;
}

function parseDownloadFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(header);
  return quotedMatch?.[1] || fallback;
}

export async function apiDownload(path: string, fallbackFilename: string): Promise<string> {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers });
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server. Pastikan backend berjalan dan konfigurasi API sudah benar.",
      0,
    );
  }

  if (!response.ok) {
    let message = `Gagal mengunduh berkas (${response.status}).`;
    try {
      const payload = (await response.json()) as ApiResponse<unknown>;
      message = payload.message || payload.error || message;
    } catch {
      // Keep status-based fallback message when response body is not JSON.
    }
    if (response.status === 401 && token) {
      clearAccessToken();
      window.dispatchEvent(new Event("sita:unauthorized"));
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const filename = parseDownloadFilename(
    response.headers.get("Content-Disposition"),
    fallbackFilename,
  );
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return filename;
}

export function requireData<T>(response: ApiResponse<T>): T {
  if (response.data === undefined) {
    throw new ApiError("Response server tidak memuat data yang diharapkan.", response.statusCode);
  }
  return response.data;
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
