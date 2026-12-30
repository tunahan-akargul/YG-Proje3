import { ref } from 'vue'

/** Sunucuya ulaşılamıyorsa true. AI ve kaydetme düğmeleri buna bakarak kapanır. */
export const cevrimdisi = ref(!navigator.onLine)

window.addEventListener('offline', () => (cevrimdisi.value = true))
window.addEventListener('online', () => void baglantiyiDene())

/** Tüm API istekleri bundan geçer; yanıt gelmemesi (HTTP hatası değil) çevrim dışı sayılır. */
export async function istekAt(yol: string, secenekler?: RequestInit): Promise<Response> {
  try {
    const res = await (secenekler ? fetch(yol, secenekler) : fetch(yol))
    cevrimdisi.value = false
    return res
  } catch {
    cevrimdisi.value = true
    // Tarayıcının İngilizce "Failed to fetch" metni kullanıcıya gösterilmez (NFR-15).
    throw new Error('Sunucuya ulaşılamıyor.')
  }
}

export async function baglantiyiDene(): Promise<boolean> {
  await istekAt('/api/health').catch(() => null)
  return !cevrimdisi.value
}
