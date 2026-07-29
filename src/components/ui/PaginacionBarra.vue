<script setup>
defineProps({
  meta: { type: Object, required: true },
});
const emit = defineEmits(['cambiar']);
</script>

<template>
  <div v-if="meta && meta.paginas > 1" class="paginacion">
    <span class="tenue pequeno">
      Página {{ meta.pagina }} de {{ meta.paginas }} · {{ meta.total }} registros
    </span>
    <div class="fila">
      <button
        class="btn btn-secundario btn-sm"
        type="button"
        :disabled="meta.pagina <= 1"
        @click="emit('cambiar', meta.pagina - 1)"
      >
        Anterior
      </button>
      <button
        class="btn btn-secundario btn-sm"
        type="button"
        :disabled="meta.pagina >= meta.paginas"
        @click="emit('cambiar', meta.pagina + 1)"
      >
        Siguiente
      </button>
    </div>
  </div>
</template>

<style scoped>
.paginacion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-top: 1px solid var(--borde);
}
</style>
