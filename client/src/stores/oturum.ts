import { computed, ref } from 'vue'
import { ApiError, apiGet, apiSend } from '@/api/client'
import { sonPlaniSil } from '@/stores/sonPlan'

export type Rol = 'OGRENCI' | 'DANISMAN' | 'YONETICI'

export interface OturumKullanicisi {
  id: number
  kullanici_adi: string
  rol: Rol
  ogrenci_id: number | null
  danisman_id: number | null
}

export const kullanici = ref<OturumKullanicisi | null>(null)
export const rol = computed(() => kullanici.value?.rol ?? null)

let soruldu = false

/** Sayfa ilk açıldığında çerezdeki oturumu bir kez sunucuya sorar. */
export async function oturumuYukle(): Promise<void> {
  if (soruldu) return
  try {
    kullanici.value = await apiGet<OturumKullanicisi>('/auth/ben')
  } catch (err) {
    // 401 "giriş yapılmamış" demektir. Diğer hatalarda sonraki sayfa geçişinde yeniden denenir.
    if (!(err instanceof ApiError && err.status === 401)) return
  }
  soruldu = true
}

export async function girisYap(kullanici_adi: string, parola: string): Promise<void> {
  kullanici.value = await apiSend<OturumKullanicisi>('/auth/giris', 'POST', {
    kullanici_adi,
    parola,
  })
  sonPlaniSil() // cihazda önceki kullanıcının planı kalmış olabilir
  soruldu = true
}

export async function cikisYap(): Promise<void> {
  await apiSend('/auth/cikis', 'POST')
  sonPlaniSil()
  kullanici.value = null
}

/** meta.roller tanımlı değilse sayfa her role açıktır; yönetici her sayfayı görür. */
export function rolUygunMu(roller: Rol[] | undefined): boolean {
  return !roller || rol.value === 'YONETICI' || (rol.value !== null && roller.includes(rol.value))
}
