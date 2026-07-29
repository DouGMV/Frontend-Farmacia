<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { apiAuth } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';

const route = useRoute();
const router = useRouter();
const notificaciones = useNotificaciones();

const verificando = ref(true);
const valido = ref(false);
const username = ref('');
const errorToken = ref('');

const password = ref('');
const confirmacion = ref('');
const guardando = ref(false);

/** Reglas mínimas, mostradas en vivo para no hacer adivinar al usuario. */
const reglas = computed(() => [
  { texto: 'Al menos 8 caracteres', cumple: password.value.length >= 8 },
  { texto: 'Una letra mayúscula', cumple: /[A-ZÁÉÍÓÚÑ]/.test(password.value) },
  { texto: 'Un número', cumple: /\d/.test(password.value) },
  { texto: 'Las dos contraseñas coinciden', cumple: Boolean(password.value) && password.value === confirmacion.value },
]);

const puedeGuardar = computed(() => reglas.value.every((r) => r.cumple));

async function guardar() {
  if (!puedeGuardar.value) {
    notificaciones.error('La contraseña no cumple los requisitos');
    return;
  }

  guardando.value = true;
  try {
    await apiAuth.restablecer({
      token: route.params.token,
      password_nuevo: password.value,
    });
    notificaciones.exito('Contraseña actualizada. Ya puede iniciar sesión.');
    router.push('/login');
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardando.value = false;
  }
}

onMounted(async () => {
  try {
    const respuesta = await apiAuth.verificarToken(route.params.token);
    valido.value = true;
    username.value = respuesta.username;
  } catch (error) {
    errorToken.value = error.message;
  } finally {
    verificando.value = false;
  }
});
</script>

<template>
  <div class="pantalla">
    <div class="tarjeta panel">
      <header>
        <p class="eyebrow">Sistema de Farmacia</p>
        <h1>Nueva contraseña</h1>
      </header>

      <p v-if="verificando" class="cargando">Verificando el enlace…</p>

      <template v-else-if="!valido">
        <div class="mensaje-error">{{ errorToken }}</div>
        <RouterLink to="/recuperar" class="btn btn-primario ancho-total">
          Solicitar un enlace nuevo
        </RouterLink>
      </template>

      <template v-else>
        <p class="tenue pequeno">
          Restableciendo la contraseña de <strong class="mono">{{ username }}</strong>.
        </p>

        <div class="campo">
          <label for="password">Contraseña nueva</label>
          <input
            id="password"
            v-model="password"
            class="input"
            type="password"
            autocomplete="new-password"
          />
        </div>

        <div class="campo">
          <label for="confirmacion">Repita la contraseña</label>
          <input
            id="confirmacion"
            v-model="confirmacion"
            class="input"
            type="password"
            autocomplete="new-password"
            @keyup.enter="guardar"
          />
        </div>

        <ul class="reglas">
          <li v-for="(r, i) in reglas" :key="i" :class="{ cumple: r.cumple }">
            <span class="marca">{{ r.cumple ? '✓' : '·' }}</span>
            {{ r.texto }}
          </li>
        </ul>

        <button
          class="btn btn-primario ancho-total"
          type="button"
          :disabled="guardando || !puedeGuardar"
          @click="guardar"
        >
          {{ guardando ? 'Guardando…' : 'Cambiar contraseña' }}
        </button>
      </template>

      <footer>
        <RouterLink to="/login" class="btn-texto">Volver al inicio de sesión</RouterLink>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.pantalla {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 24px;
  background: var(--lienzo);
}

.panel { width: 100%; max-width: 430px; padding: 30px 32px; }
.panel h1 { margin: 4px 0 6px; font-size: 22px; font-weight: 600; }
.panel header { margin-bottom: 18px; }

.mensaje-error {
  padding: 12px 14px;
  margin-bottom: 18px;
  border-left: 3px solid var(--rojo);
  border-radius: var(--radio-sm);
  background: var(--rojo-suave);
  color: var(--rojo);
  font-size: 13.5px;
  line-height: 1.55;
}

.reglas {
  list-style: none;
  margin: 0 0 20px;
  padding: 12px 14px;
  border-radius: var(--radio);
  background: var(--lienzo);
  font-size: 12.5px;
}
.reglas li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
  color: var(--tinta-suave);
}
.reglas li.cumple { color: var(--verde-oscuro); }
.marca {
  display: inline-grid;
  place-items: center;
  width: 15px;
  font-weight: 700;
}

footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--borde);
  text-align: center;
}
</style>
