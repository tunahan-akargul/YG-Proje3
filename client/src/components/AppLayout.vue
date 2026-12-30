<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { cikisYap, kullanici, rolUygunMu } from '@/stores/oturum'

interface NavItem {
  to: string
  label: string
  shortDesc: string
}

const tumSayfalar: NavItem[] = [
  { to: '/', label: 'Pano', shortDesc: 'Genel özet' },
  { to: '/profil', label: 'Profil', shortDesc: 'Hedef ve ilgi alanları' },
  { to: '/akademik-gecmis', label: 'Akademik Geçmiş', shortDesc: 'Dersler ve AKTS' },
  { to: '/donem-plani', label: 'Dönem Planı', shortDesc: 'Ders seçimi ve kurallar' },
  { to: '/ai-oneriler', label: 'AI Öneriler', shortDesc: 'Tavsiye niteliğinde' },
  { to: '/danisman', label: 'Danışman', shortDesc: 'Salt-okunur görünüm' },
]

const route = useRoute()
const router = useRouter()

// Menü, rota tanımındaki rollerle süzülür; roller tek yerde (router/index.ts) tutulur.
const navItems = computed(() =>
  tumSayfalar.filter((s) => rolUygunMu(router.resolve(s.to).meta.roller)),
)

const ROL_ADI = { OGRENCI: 'Öğrenci', DANISMAN: 'Danışman', YONETICI: 'Yönetici' }
const cikisHatasi = ref(false)

async function cikis() {
  cikisHatasi.value = false
  try {
    await cikisYap()
    await router.push('/giris')
  } catch {
    cikisHatasi.value = true
  }
}

const mobileMenuOpen = ref(false)

function toggleMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value
}

function closeMenu() {
  mobileMenuOpen.value = false
}

watch(
  () => route.fullPath,
  () => {
    mobileMenuOpen.value = false
  },
)
</script>

<template>
  <div class="app-shell">
    <header class="mobile-header">
      <RouterLink to="/" class="brand-link" @click="closeMenu">
        <span class="brand-mark" aria-hidden="true">AP</span>
        <span class="brand-name">Akademik Planlayıcı</span>
      </RouterLink>
      <button
        type="button"
        class="menu-toggle"
        :aria-expanded="mobileMenuOpen"
        aria-controls="primary-navigation"
        aria-label="Menüyü aç veya kapat"
        @click="toggleMenu"
      >
        <span aria-hidden="true">{{ mobileMenuOpen ? '✕' : '☰' }}</span>
      </button>
    </header>

    <div
      v-if="mobileMenuOpen"
      class="menu-backdrop"
      aria-hidden="true"
      @click="closeMenu"
    />

    <aside
      id="primary-navigation"
      class="sidebar"
      :class="{ 'sidebar-open': mobileMenuOpen }"
      aria-label="Ana menü"
    >
      <div class="sidebar-header">
        <RouterLink to="/" class="brand-link" @click="closeMenu">
          <span class="brand-mark" aria-hidden="true">AP</span>
          <div>
            <div class="brand-name">Akademik Planlayıcı</div>
            <div class="brand-sub">AI Destekli Danışmanlık</div>
          </div>
        </RouterLink>
      </div>

      <nav class="nav-list">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          active-class="nav-item-active"
          :exact="item.to === '/'"
          @click="closeMenu"
        >
          <span class="nav-label">{{ item.label }}</span>
          <span class="nav-desc">{{ item.shortDesc }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <div v-if="kullanici" class="user-box">
          <div>
            <div class="user-name">{{ kullanici.kullanici_adi }}</div>
            <div class="nav-desc">{{ ROL_ADI[kullanici.rol] }}</div>
          </div>
          <button type="button" class="logout" @click="cikis">Çıkış yap</button>
        </div>
        <p v-if="cikisHatasi" class="logout-error" role="alert">
          Çıkış yapılamadı, tekrar deneyin.
        </p>
        <p class="disclaimer-note">
          AI önerileri yalnızca <strong>tavsiye</strong> niteliğindedir; ön koşul ve AKTS kuralları
          ayrıca denetlenir.
        </p>
      </div>
    </aside>

    <main class="main-content">
      <div class="content-inner">
        <slot />
      </div>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.mobile-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 1rem;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-subtle);
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 44px; /* dokunma hedefi (NFR-01) */
  text-decoration: none;
  color: var(--text-primary);
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--brand-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.9rem;
  flex-shrink: 0;
}

.brand-name {
  font-weight: 700;
  font-size: 1rem;
  line-height: 1.2;
}

.brand-sub {
  font-size: 0.75rem;
  color: var(--text-muted);
}

.menu-toggle {
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 1.25rem;
  cursor: pointer;
}

.menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 35;
  background: rgba(15, 23, 42, 0.45);
}

.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 40;
  width: 264px;
  max-width: 85vw;
  background: var(--bg-surface);
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  padding: 1.25rem 0.9rem;
  transform: translateX(-100%);
  transition: transform 0.2s ease;
}

.sidebar-open {
  transform: translateX(0);
}

.sidebar-header {
  padding: 0 0.35rem 1rem;
  border-bottom: 1px solid var(--border-subtle);
  margin-bottom: 0.85rem;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  flex: 1;
}

.nav-item {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 48px;
  padding: 0.55rem 0.8rem;
  border-radius: var(--radius-sm);
  text-decoration: none;
  color: var(--text-primary);
  transition: background-color 0.15s ease;
}

.nav-item:hover {
  background: var(--bg-muted);
}

.nav-item-active {
  background: var(--brand-primary);
  color: #ffffff;
}

.nav-item-active .nav-desc {
  color: #cbd5e1;
}

.nav-label {
  font-weight: 600;
  font-size: 0.94rem;
  line-height: 1.25;
}

.nav-desc {
  font-size: 0.76rem;
  color: var(--text-muted);
}

.sidebar-footer {
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--border-subtle);
}

.user-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.user-name {
  font-weight: 600;
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

.logout {
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 0.85rem;
  white-space: nowrap;
  cursor: pointer;
}

.logout-error {
  margin: 0 0 0.85rem;
  font-size: 0.82rem;
  color: var(--danger-text);
}

.disclaimer-note {
  margin: 0;
  font-size: 0.78rem;
  color: var(--text-secondary);
  line-height: 1.45;
}

.main-content {
  flex: 1;
  min-width: 0;
  padding: 1rem;
}

.content-inner {
  max-width: 1120px;
  margin: 0 auto;
}

.sidebar {
  overflow-y: auto;
}

@media (min-width: 1024px) {
  .app-shell {
    flex-direction: row;
  }

  .mobile-header,
  .menu-backdrop {
    display: none;
  }

  .sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
    transform: none;
    flex-shrink: 0;
  }

  .main-content {
    padding: 1.75rem 2rem;
  }
}
</style>
