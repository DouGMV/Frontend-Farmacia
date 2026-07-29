<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const username = ref('');
const password = ref('');
const error = ref('');

async function entrar() {
  error.value = '';
  if (!username.value || !password.value) {
    error.value = 'Escriba su usuario y contraseña.';
    return;
  }

  try {
    await auth.iniciarSesion({ username: username.value, password: password.value });
    router.push(route.query.redirigir || { name: 'tablero' });
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <div class="pantalla">
    <div class="panel">
      <div class="marca">
        <span class="cruz" aria-hidden="true"></span>
        <div>
          <strong>Farmacia</strong>
          <span class="pequeno tenue">Sistema de gestión</span>
        </div>
      </div>

      <h1>Iniciar sesión</h1>
      <p class="tenue pequeno">Use las credenciales que le asignó el administrador.</p>

      <form @submit.prevent="entrar">
        <div class="campo">
          <label for="usuario">Usuario</label>
          <input
            id="usuario"
            v-model="username"
            class="input"
            type="text"
            autocomplete="username"
            autofocus
          />
        </div>

        <div class="campo">
          <label for="clave">Contraseña</label>
          <input
            id="clave"
            v-model="password"
            class="input"
            type="password"
            autocomplete="current-password"
          />
        </div>

        <p v-if="error" class="aviso-error">{{ error }}</p>

        <button class="btn btn-primario btn-bloque" type="submit" :disabled="auth.cargando">
          {{ auth.cargando ? 'Verificando…' : 'Entrar' }}
        </button>
      </form>

      <p class="olvido">
        <RouterLink to="/recuperar" class="btn-texto">Olvidé mi contraseña</RouterLink>
      </p>

      <p class="prueba">
        Datos de prueba · <code>admin</code> / <code>Admin123*</code>
      </p>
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

.panel {
  width: 100%;
  max-width: 380px;
  padding: 32px;
  background: var(--superficie);
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  box-shadow: var(--sombra);
}

.marca {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 28px;
}
.marca div { display: flex; flex-direction: column; line-height: 1.25; }
.marca strong { font-size: 16px; }
.marca span { font-size: 11px; }

.cruz {
  position: relative;
  width: 24px;
  height: 24px;
}
.cruz::before,
.cruz::after {
  content: '';
  position: absolute;
  background: var(--verde);
  border-radius: 1.5px;
}
.cruz::before { inset: 0 40%; }
.cruz::after { inset: 40% 0; }

h1 { margin-bottom: 4px; }

form { margin-top: 22px; }

.aviso-error {
  margin: 0 0 14px;
  padding: 9px 12px;
  border-left: 3px solid var(--rojo);
  border-radius: var(--radio-sm);
  background: var(--rojo-suave);
  color: var(--rojo);
  font-size: 13px;
}

.prueba {
  margin: 20px 0 0;
  padding-top: 16px;
  border-top: 1px dashed var(--borde);
  color: var(--tinta-tenue);
  font-size: 12px;
  text-align: center;
}
.prueba code {
  font-family: var(--mono);
  color: var(--tinta-suave);
}

.olvido {
  margin: 14px 0 0;
  text-align: center;
}
</style>