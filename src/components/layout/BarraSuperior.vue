<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useCajaStore } from '@/stores/caja';
import { quetzales } from '@/api/formato';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const caja = useCajaStore();

const menuAbierto = ref(false);

function salir() {
  auth.cerrarSesion();
  caja.limpiar();
  router.push({ name: 'login' });
}
</script>

<template>
  <header class="barra">
    <h1>{{ route.meta.titulo || 'Sistema de Farmacia' }}</h1>

    <div class="fila">
      <RouterLink
        :to="{ name: 'caja' }"
        class="chip"
        :class="caja.abierta ? 'chip-verde' : 'chip-gris'"
        style="text-decoration: none"
      >
        <template v-if="caja.abierta">
          {{ caja.nombreCaja }} abierta · {{ quetzales(caja.sesion.monto_apertura) }}
        </template>
        <template v-else>Caja cerrada</template>
      </RouterLink>

      <div class="usuario">
        <button class="disparador" type="button" @click="menuAbierto = !menuAbierto">
          <span class="iniciales">{{ auth.iniciales }}</span>
          <span class="datos">
            <strong>{{ auth.nombre }}</strong>
            <span class="pequeno tenue">{{ auth.rol }}</span>
          </span>
        </button>

        <div v-if="menuAbierto" class="menu" @click="menuAbierto = false">
          <button class="menu-item" type="button" @click="salir">Cerrar sesión</button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.barra {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--barra);
  padding: 0 24px;
  border-bottom: 1px solid var(--borde);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(6px);
}

.usuario { position: relative; }

.disparador {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 6px 4px 4px;
  border: 1px solid transparent;
  border-radius: var(--radio);
  background: none;
  cursor: pointer;
  font-family: inherit;
}
.disparador:hover { border-color: var(--borde); }

.iniciales {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--verde);
  color: #fff;
  font-size: 11.5px;
  font-weight: 600;
}

.datos {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.25;
}
.datos strong { font-size: 13px; }
.datos span { font-size: 11px; }

.menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 170px;
  padding: 4px;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra-modal);
}

.menu-item {
  display: block;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-radius: var(--radio-sm);
  background: none;
  color: var(--tinta);
  font-family: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.menu-item:hover { background: var(--lienzo); }

@media (max-width: 720px) {
  .datos { display: none; }
}
</style>
