<script setup>
defineProps({
  titulo: { type: String, default: 'Sin registros' },
  mensaje: { type: String, default: '' },
});
</script>

<template>
  <div class="vacio">
    <h3>{{ titulo }}</h3>
    <p v-if="mensaje" class="pequeno">{{ mensaje }}</p>
    <slot />
  </div>
</template>
