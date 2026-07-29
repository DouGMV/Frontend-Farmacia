<script setup>
import { useNotificaciones } from '@/stores/notificaciones';

const notificaciones = useNotificaciones();
</script>

<template>
  <div class="host" role="status" aria-live="polite">
    <TransitionGroup name="aviso">
      <div
        v-for="n in notificaciones.lista"
        :key="n.id"
        class="aviso"
        :class="`aviso-${n.tipo}`"
        @click="notificaciones.cerrar(n.id)"
      >
        {{ n.mensaje }}
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.host {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 200;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 380px;
}

.aviso {
  padding: 11px 15px;
  border-left: 3px solid var(--verde);
  border-radius: var(--radio-sm);
  background: var(--superficie);
  box-shadow: var(--sombra-modal);
  font-size: 13.5px;
  cursor: pointer;
}
.aviso-error { border-left-color: var(--rojo); }
.aviso-aviso { border-left-color: var(--ambar); }

.aviso-enter-active,
.aviso-leave-active { transition: all 0.2s ease; }
.aviso-enter-from,
.aviso-leave-to { opacity: 0; transform: translateX(20px); }
</style>
