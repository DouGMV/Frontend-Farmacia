<script setup>
import { onMounted, onUnmounted } from 'vue';

const props = defineProps({
  titulo: { type: String, required: true },
  subtitulo: { type: String, default: '' },
  ancho: { type: String, default: '560px' },
});

const emit = defineEmits(['cerrar']);

const alPresionarTecla = (evento) => {
  if (evento.key === 'Escape') emit('cerrar');
};

onMounted(() => {
  document.addEventListener('keydown', alPresionarTecla);
  document.body.style.overflow = 'hidden';
});

onUnmounted(() => {
  document.removeEventListener('keydown', alPresionarTecla);
  document.body.style.overflow = '';
});
</script>

<template>
  <div class="fondo" @click.self="emit('cerrar')">
    <div class="modal" :style="{ maxWidth: ancho }" role="dialog" aria-modal="true">
      <header class="modal-encabezado">
        <div>
          <h2>{{ titulo }}</h2>
          <p v-if="subtitulo" class="tenue pequeno mb-0">{{ subtitulo }}</p>
        </div>
        <button class="cerrar" type="button" aria-label="Cerrar" @click="emit('cerrar')">×</button>
      </header>

      <div class="modal-cuerpo">
        <slot />
      </div>

      <footer v-if="$slots.pie" class="modal-pie">
        <slot name="pie" />
      </footer>
    </div>
  </div>
</template>

<style scoped>
.fondo {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 40px 16px;
  overflow-y: auto;
  background: rgba(16, 38, 31, 0.4);
}

.modal {
  width: 100%;
  background: var(--superficie);
  border-radius: var(--radio);
  box-shadow: var(--sombra-modal);
}

.modal-encabezado {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--borde);
}

.modal-cuerpo { padding: 20px; }

.modal-pie {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 20px;
  border-top: 1px solid var(--borde);
  background: var(--lienzo);
  border-radius: 0 0 var(--radio) var(--radio);
}

.cerrar {
  border: none;
  background: none;
  color: var(--tinta-tenue);
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
}
.cerrar:hover { color: var(--tinta); }
</style>
