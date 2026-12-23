import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import AkademikGecmisView from '@/views/AkademikGecmisView.vue'
import DonemPlaniView from '@/views/DonemPlaniView.vue'
import AiOnerilerView from '@/views/AiOnerilerView.vue'
import DanismanView from '@/views/DanismanView.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'pano', component: HomeView },
  { path: '/akademik-gecmis', name: 'akademik-gecmis', component: AkademikGecmisView },
  { path: '/donem-plani', name: 'donem-plani', component: DonemPlaniView },
  { path: '/ai-oneriler', name: 'ai-oneriler', component: AiOnerilerView },
  { path: '/danisman', name: 'danisman', component: DanismanView },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
