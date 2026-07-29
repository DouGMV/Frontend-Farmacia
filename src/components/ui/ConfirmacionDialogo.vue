<script setup>
import ModalBase from './ModalBase.vue';

defineProps({
  titulo: { type: String, default: 'Confirmar' },
  mensaje: { type: String, required: true },
  textoConfirmar: { type: String, default: 'Confirmar' },
  peligro: { type: Boolean, default: false },
});

const emit = defineEmits(['confirmar', 'cancelar']);
</script>

<template>
  <ModalBase :titulo="titulo" ancho="420px" @cerrar="emit('cancelar')">
    <p style="margin: 0">{{ mensaje }}</p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="emit('cancelar')">Cancelar</button>
      <button
        class="btn"
        :class="peligro ? 'btn-peligro' : 'btn-primario'"
        type="button"
        @click="emit('confirmar')"
      >
        {{ textoConfirmar }}
      </button>
    </template>
  </ModalBase>
</template>
