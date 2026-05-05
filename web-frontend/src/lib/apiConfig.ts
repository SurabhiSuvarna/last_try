const DEFAULT_API_HOST = "http://localhost:4001";
const API_SUFFIX_SEGMENT = "/api";
const API_SUFFIX_PATTERN = /\/api(\/|$)/;

function dropTrailingSlashes(url: string): string {
  return url.replace(/\/+$/g, "");
}

function normalize(rawUrl?: string): string {
  const base = dropTrailingSlashes(rawUrl || DEFAULT_API_HOST);
  if (API_SUFFIX_PATTERN.test(base)) {
    return base;
  }
  return `${base}${API_SUFFIX_SEGMENT}`;
}

export const API_BASE_URL = normalize(import.meta.env.VITE_API_URL);
