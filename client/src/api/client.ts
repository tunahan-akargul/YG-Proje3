// Backend'e yapılan tüm istekler bu yardımcı üzerinden geçer.
export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`)
  if (!res.ok) {
    throw new Error(`API hatası: ${res.status}`)
  }
  return (await res.json()) as T
}

export interface HealthResponse {
  status: 'ok' | 'degraded'
  database: 'up' | 'down'
}
