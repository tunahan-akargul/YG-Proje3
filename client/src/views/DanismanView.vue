<template>
  <section class="page-stack">
    <div class="page-header">
      <div>
        <h1 class="page-title">Danışman Görünümü</h1>
        <p class="page-subtitle">
          Atanmış öğrencilerin akademik geçmişini, dönem planını ve AI öneri geçmişini salt-okunur
          olarak izleme ekranı.
        </p>
      </div>
      <span class="badge badge-info">Salt-Okunur Mod</span>
    </div>

    <div class="card">
      <h2>Atanmış Öğrenciler</h2>
      <p>
        Bu ekran Hafta 3'te kimlik doğrulama ve rol tabanlı erişim (`FR-10`, `FR-11`) ile
        danışman oturumuna bağlanacaktır. Danışman oturumunda düzenleme düğmeleri yer almaz.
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
