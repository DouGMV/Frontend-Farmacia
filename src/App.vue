<script setup>
import { onMounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import NotificacionHost from '@/components/ui/NotificacionHost.vue';

const auth = useAuthStore();

onMounted(() => {
  if (auth.autenticado) auth.refrescarPerfil();
});
</script>

<template>
  <RouterView />
  <NotificacionHost />
</template>
