<script setup>
import { ref } from 'vue';
import { apiAuth } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';

const notificaciones = useNotificaciones();

const correo = ref('');
const enviando = ref(false);
const resultado = ref(null);

async function solicitar() {
  if (!correo.value.trim()) {
    notificaciones.error('Escriba su correo');
    return;
  }

  enviando.value = true;
  try {
    resultado.value = await apiAuth.solicitarRecuperacion(correo.value.trim());
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    enviando.value = false;
  }
}

function enlaceDe(token) {
  return `${window.location.origin}/restablecer/${token}`;
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    notificaciones.exito('Enlace copiado');
  } catch {
    notificaciones.error('No se pudo copiar. Selecciónelo a mano.');
  }
}
</script>

<template>
  <div class="pantalla">
    <div class="tarjeta panel">
      <header>
        <p class="eyebrow">Sistema de Farmacia</p>
        <h1>Recuperar contraseña</h1>
        <p class="tenue pequeno">
          Escriba el correo registrado en su ficha de empleado y se generará un enlace para
          restablecer la contraseña.
        </p>
      </header>

      <template v-if="!resultado">
        <div class="campo">
          <label for="correo">Correo electrónico</label>
          <input
            id="correo"
            v-model="correo"
            class="input"
            type="email"
            autocomplete="email"
            placeholder="nombre@farmacia.com"
            @keyup.enter="solicitar"
          />
        </div>

        <button
          class="btn btn-primario ancho-total"
          type="button"
          :disabled="enviando"
          @click="solicitar"
        >
          {{ enviando ? 'Generando…' : 'Generar enlace' }}
        </button>
      </template>

      <template v-else>
        <div class="mensaje">{{ resultado.mensaje }}</div>

        <!-- Sin SMTP configurado el backend devuelve el token para entrega manual -->
        <div v-if="resultado.token" class="entrega-manual">
          <p class="eyebrow">Enlace de recuperación</p>
          <p class="pequeno tenue">{{ resultado.nota }}</p>

          <div class="enlace">
            <code>{{ enlaceDe(resultado.token) }}</code>
            <button class="btn btn-secundario btn-sm" type="button" @click="copiar(enlaceDe(resultado.token))">
              Copiar
            </button>
          </div>

          <RouterLink :to="`/restablecer/${resultado.token}`" class="btn btn-primario ancho-total">
            Continuar y cambiar la contraseña
          </RouterLink>
        </div>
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

.panel {
  width: 100%;
  max-width: 430px;
  padding: 30px 32px;
}

.panel h1 { margin: 4px 0 8px; font-size: 22px; font-weight: 600; }
.panel header { margin-bottom: 22px; }

.mensaje {
  padding: 12px 14px;
  margin-bottom: 18px;
  border-left: 3px solid var(--verde);
  border-radius: var(--radio-sm);
  background: var(--verde-suave);
  color: var(--verde-oscuro);
  font-size: 13.5px;
  line-height: 1.55;
}

.entrega-manual {
  padding: 14px;
  border: 1px dashed var(--borde-fuerte);
  border-radius: var(--radio);
  background: var(--lienzo);
}
.entrega-manual .eyebrow { margin: 0 0 4px; }
.entrega-manual > p { margin-bottom: 10px; }

.enlace {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.enlace code {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--borde);
  border-radius: var(--radio-sm);
  background: var(--superficie);
  font-family: var(--mono);
  font-size: 11px;
  overflow-x: auto;
  white-space: nowrap;
}

footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--borde);
  text-align: center;
}
</style>
