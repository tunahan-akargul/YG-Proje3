<template>
  <section class="page-stack">
    <div class="page-header">
      <div>
        <h1 class="page-title">AI Öneriler</h1>
        <p class="page-subtitle">
          Hedef ve akademik geçmişinize göre gerekçeli ders önerileri (Hafta 3'te AI servisi ile
          bağlanacaktır).
        </p>
      </div>
    </div>

    <div class="alert alert-warn" role="status">
      <strong>AI tavsiyesidir — resmî akademik danışmanlık kararı yerine geçmez.</strong>
      Önerilen her ders deterministik kural motoru tarafından denetlenir; kural ihlali olan dersler
      plana eklenemez.
    </div>

    <div class="card">
      <h2>Öneri Akışı</h2>
      <p>
        Bu ekran üzerinden üretilen önerileri <strong>tümüyle kabul edebilir</strong>,
        <strong>öğe bazlı düzenleyebilir</strong> veya <strong>tümüyle reddedebilirsiniz</strong>.
        Yapay zekâ servisi kapalıyken de Dönem Planı ekranından manuel planlamaya devam
        edebilirsiniz.
      </p>
    </div>
  </section>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

h2 {
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}

p {
  margin: 0;
  color: var(--text-secondary);
}
</style>
