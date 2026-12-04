/** Remove caracteres com significado especial nos filtros do PostgREST. */
export function sanitizeSearch(q: string | string[] | undefined | null): string {
  const v = Array.isArray(q) ? q[0] : q;
  return (v ?? "").replace(/[,()*%\:."']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export function pageParam(p: string | string[] | undefined, max = 1000): number {
  const n = Number(Array.isArray(p) ? p[0] : p);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : 1;
}

export function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
