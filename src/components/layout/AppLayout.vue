<script setup>
import { onMounted } from 'vue';
import BarraLateral from './BarraLateral.vue';
import BarraSuperior from './BarraSuperior.vue';
import { useCajaStore } from '@/stores/caja';

const caja = useCajaStore();

onMounted(() => caja.cargar());
</script>

<template>
  <div class="disposicion">
    <BarraLateral />
    <div class="principal">
      <BarraSuperior />
      <main class="contenido">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.disposicion { min-height: 100vh; }

.principal { margin-left: var(--lateral); }

.contenido {
  max-width: 1400px;
  padding: 22px 24px 48px;
}

@media (max-width: 900px) {
  .principal { margin-left: 0; }
  .contenido { padding: 16px; }
}
</style>
