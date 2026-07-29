<script setup>
import { ref } from 'vue';
import { apiExportar } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';

const props = defineProps({
  reporte: { type: String, required: true },
  params: { type: Object, default: () => ({}) },
});

const notificaciones = useNotificaciones();
const abierto = ref(false);
const descargando = ref(null);

const FORMATOS = [
  { clave: 'pdf', etiqueta: 'PDF', nota: 'para imprimir' },
  { clave: 'excel', etiqueta: 'Excel', nota: 'editable' },
  { clave: 'csv', etiqueta: 'CSV', nota: 'datos crudos' },
];

async function descargar(formato) {
  descargando.value = formato;
  try {
    const nombre = await apiExportar.descargar(props.reporte, formato, props.params);
    notificaciones.exito(`Descargado: ${nombre}`);
    abierto.value = false;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    descargando.value = null;
  }
}
</script>

<template>
  <div class="exportar">
    <button class="btn btn-secundario" type="button" @click="abierto = !abierto">
      Exportar
      <span class="flecha" :class="{ girada: abierto }">▾</span>
    </button>

    <div v-if="abierto" class="menu">
      <button
        v-for="f in FORMATOS"
        :key="f.clave"
        class="opcion"
        type="button"
        :disabled="descargando"
        @click="descargar(f.clave)"
      >
        <strong>{{ f.etiqueta }}</strong>
        <span class="tenue pequeno">
          {{ descargando === f.clave ? 'generando…' : f.nota }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.exportar { position: relative; }

.flecha {
  font-size: 10px;
  transition: transform 0.15s ease;
}
.flecha.girada { transform: rotate(180deg); }

.menu {
  position: absolute;
  right: 0;
  top: calc(100% + 5px);
  z-index: 30;
  min-width: 165px;
  padding: 4px;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra-modal);
}

.opcion {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-radius: var(--radio-sm);
  background: none;
  font-family: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  color: var(--tinta);
}
.opcion:hover:not(:disabled) { background: var(--verde-suave); }
.opcion:disabled { opacity: 0.6; cursor: wait; }
</style>
