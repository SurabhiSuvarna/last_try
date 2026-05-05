import { API_BASE_URL } from "@/lib/apiConfig";
import { getAuthTokenFromStorage } from "@/services/sessionStorage";

type RequestOptions = RequestInit & {
  includeAuth?: boolean;
  timeoutMs?: number;
};

function withTimeout(timeoutMs: number) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    clear: () => window.clearTimeout(timeout),
  };
}

function buildHeaders(
  includeAuth: boolean,
  existing: HeadersInit | undefined,
  hasBody: boolean,
) {
  const headers = new Headers(existing);

  if (hasBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (includeAuth) {
    const token = getAuthTokenFromStorage();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  console.log("AUTH HEADER:", headers.get("Authorization")); // ✅ correct place

  return headers;
}

async function parseError(response: Response): Promise<never> {
  const payload = await response.json().catch(() => null);
  const message =
    (payload && typeof payload.message === "string" && payload.message) ||
    response.statusText ||
    "Request failed";
  throw new Error(message);
}

export async function requestJson<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { includeAuth = true, timeoutMs = 20_000, ...init } = options;
  const timeout = withTimeout(timeoutMs);
  const hasBody = Boolean(init.body) && !(init.body instanceof FormData);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...init,
      headers: buildHeaders(includeAuth, init.headers, hasBody),
      signal: timeout.signal,
    });

    if (!response.ok) {
      return parseError(response);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request timed out. Please check your connection and try again.");
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes("fetch")) {
      throw new Error("Unable to reach the server. Please try again in a moment.");
    }
    throw err;
  } finally {
    timeout.clear();
  }
}

export async function requestBuffer(
  endpoint: string,
  options: RequestOptions = {},
): Promise<ArrayBuffer> {
  const { includeAuth = true, timeoutMs = 45_000, ...init } = options;
  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...init,
      headers: buildHeaders(includeAuth, init.headers, false),
      signal: timeout.signal,
    });

    if (!response.ok) {
      return parseError(response);
    }

    return response.arrayBuffer();
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request timed out. Please check your connection and try again.");
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes("fetch")) {
      throw new Error("Unable to reach the server. Please try again in a moment.");
    }
    throw err;
  } finally {
    timeout.clear();
  }
}

export async function requestForm<T>(
  endpoint: string,
  formData: FormData,
  options: RequestOptions = {},
): Promise<T> {
  const { includeAuth = true, timeoutMs = 60_000, ...init } = options;
  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...init,
      method: init.method || "POST",
      body: formData,
      headers: buildHeaders(includeAuth, init.headers, false),
      signal: timeout.signal,
    });

    if (!response.ok) {
      return parseError(response);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request timed out. Please check your connection and try again.");
    }
    if (err instanceof TypeError && err.message.toLowerCase().includes("fetch")) {
      throw new Error("Unable to reach the server. Please try again in a moment.");
    }
    throw err;
  } finally {
    timeout.clear();
  }
}