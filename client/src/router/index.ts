import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import ProfilView from '@/views/ProfilView.vue'
import AkademikGecmisView from '@/views/AkademikGecmisView.vue'
import DonemPlaniView from '@/views/DonemPlaniView.vue'
import AiOnerilerView from '@/views/AiOnerilerView.vue'
import DanismanView from '@/views/DanismanView.vue'
import GirisView from '@/views/GirisView.vue'
import CevrimdisiView from '@/views/CevrimdisiView.vue'
import { cevrimdisi } from '@/stores/baglanti'
import { kullanici, oturumuYukle, rolUygunMu, type Rol } from '@/stores/oturum'

declare module 'vue-router' {
  interface RouteMeta {
    /** Sayfayı görebilecek roller; boşsa giriş yapan herkes. */
    roller?: Rol[]
    /** Oturum istemeyen ve menüsüz gösterilen sayfa. */
    herkeseAcik?: boolean
  }
}

const ogrenci = { roller: ['OGRENCI' as const] }

export const routes: RouteRecordRaw[] = [
  { path: '/giris', name: 'giris', component: GirisView, meta: { herkeseAcik: true } },
  {
    path: '/cevrimdisi',
    name: 'cevrimdisi',
    component: CevrimdisiView,
    meta: { herkeseAcik: true },
  },
  { path: '/', name: 'pano', component: HomeView },
  { path: '/profil', name: 'profil', component: ProfilView, meta: ogrenci },
  {
    path: '/akademik-gecmis',
    name: 'akademik-gecmis',
    component: AkademikGecmisView,
    meta: ogrenci,
  },
  { path: '/donem-plani', name: 'donem-plani', component: DonemPlaniView, meta: ogrenci },
  { path: '/ai-oneriler', name: 'ai-oneriler', component: AiOnerilerView, meta: ogrenci },
  { path: '/danisman', name: 'danisman', component: DanismanView, meta: { roller: ['DANISMAN'] } },
]

// Yalnızca kullanım kolaylığı içindir; asıl erişim denetimi sunucudadır (FR-11).
export function korumaEkle(router: Router): void {
  router.beforeEach(async (to) => {
    if (to.name === 'cevrimdisi') return true
    await oturumuYukle()
    // Sayfalar verisini sunucudan alır; bağlantı yokken yalnızca son plan gösterilebilir.
    if (cevrimdisi.value) return { name: 'cevrimdisi', query: { sonra: to.fullPath } }
    if (to.meta.herkeseAcik) return kullanici.value ? { name: 'pano' } : true
    if (!kullanici.value) return { name: 'giris', query: { sonra: to.fullPath } }
    return rolUygunMu(to.meta.roller) ? true : { name: 'pano' }
  })
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})
korumaEkle(router)

export default router
