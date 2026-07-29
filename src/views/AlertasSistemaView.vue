<script setup>
import { ref, reactive, onMounted } from 'vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import { apiAlertas } from '@/api/recursos';
import { useAuthStore } from '@/stores/auth';
import { useNotificaciones } from '@/stores/notificaciones';
import { fechaHora } from '@/api/formato';

const auth = useAuthStore();
const notificaciones = useNotificaciones();

const alertas = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const resumen = ref(null);
const barriendo = ref(false);

const filtros = reactive({ estado: '', severidad: '', tipo_alerta: '' });

const modalConfig = ref(false);
const configuracion = ref([]);
const guardandoConfig = ref(false);

const SEVERIDAD = {
  CRITICA: { etiqueta: 'Crítica', chip: 'chip-rojo' },
  ADVERTENCIA: { etiqueta: 'Advertencia', chip: 'chip-ambar' },
  INFO: { etiqueta: 'Informativa', chip: 'chip-azul' },
};

const TIPOS = {
  VENCIMIENTO: 'Por vencer',
  VENCIDO: 'Vencido',
  STOCK_BAJO: 'Existencia baja',
  SIN_STOCK: 'Sin existencia',
  CUENTA_POR_COBRAR: 'Cuenta por cobrar',
  CUENTA_POR_PAGAR: 'Cuenta por pagar',
  CAJA_ABIERTA: 'Caja abierta',
};

async function cargar() {
  cargando.value = true;
  try {
    const params = { pagina: pagina.value, limite: 15 };
    if (filtros.estado) params.estado = filtros.estado;
    if (filtros.severidad) params.severidad = filtros.severidad;
    if (filtros.tipo_alerta) params.tipo_alerta = filtros.tipo_alerta;

    const [respuesta, res] = await Promise.all([apiAlertas.listar(params), apiAlertas.resumen()]);
    alertas.value = respuesta.datos;
    meta.value = respuesta.meta;
    resumen.value = res;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

async function cambiarEstado(alerta, estado) {
  try {
    await apiAlertas.cambiarEstado(alerta.id_alerta, estado);
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function ejecutarBarrido() {
  barriendo.value = true;
  try {
    const respuesta = await apiAlertas.barrido();
    notificaciones.exito(respuesta.mensaje);
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    barriendo.value = false;
  }
}

async function abrirConfiguracion() {
  try {
    configuracion.value = await apiAlertas.configuracion();
    modalConfig.value = true;
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function guardarConfiguracion() {
  guardandoConfig.value = true;
  try {
    for (const c of configuracion.value) {
      await apiAlertas.guardarConfiguracion(c.clave, c.valor);
    }
    notificaciones.exito('Configuración guardada. Se aplica en el próximo barrido.');
    modalConfig.value = false;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardandoConfig.value = false;
  }
}

onMounted(cargar);
</script>

<template>
  <div class="pila">
    <div v-if="resumen" class="indicadores">
      <article class="tarjeta indicador critico">
        <p class="eyebrow">Críticas</p>
        <strong>{{ resumen.criticas }}</strong>
        <span class="tenue pequeno">requieren acción hoy</span>
      </article>
      <article class="tarjeta indicador ambar">
        <p class="eyebrow">Advertencias</p>
        <strong>{{ resumen.advertencias }}</strong>
        <span class="tenue pequeno">conviene revisarlas</span>
      </article>
      <article class="tarjeta indicador azul">
        <p class="eyebrow">Sin revisar</p>
        <strong>{{ resumen.nuevas }}</strong>
        <span class="tenue pequeno">alertas nuevas</span>
      </article>
    </div>

    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <div class="fila">
          <select v-model="filtros.estado" class="select" style="width: 150px" @change="cargar">
            <option value="">Nuevas y vistas</option>
            <option value="NUEVA">Solo nuevas</option>
            <option value="RESUELTA">Resueltas</option>
            <option value="DESCARTADA">Descartadas</option>
          </select>
          <select v-model="filtros.severidad" class="select" style="width: 150px" @change="cargar">
            <option value="">Toda severidad</option>
            <option value="CRITICA">Críticas</option>
            <option value="ADVERTENCIA">Advertencias</option>
            <option value="INFO">Informativas</option>
          </select>
          <select v-model="filtros.tipo_alerta" class="select" style="width: 175px" @change="cargar">
            <option value="">Todos los tipos</option>
            <option v-for="(etiqueta, clave) in TIPOS" :key="clave" :value="clave">
              {{ etiqueta }}
            </option>
          </select>
        </div>
        <div class="fila">
          <button
            v-if="auth.esRol('ADMINISTRADOR')"
            class="btn btn-secundario"
            type="button"
            @click="abrirConfiguracion"
          >
            Configurar
          </button>
          <button class="btn btn-primario" type="button" :disabled="barriendo" @click="ejecutarBarrido">
            {{ barriendo ? 'Revisando…' : 'Revisar ahora' }}
          </button>
        </div>
      </header>

      <p v-if="cargando" class="cargando">Cargando alertas…</p>

      <EstadoVacio
        v-else-if="!alertas.length"
        titulo="Todo en orden"
        mensaje="No hay alertas pendientes con los filtros aplicados. El sistema revisa vencimientos y existencias cada 6 horas."
      />

      <ul v-else class="lista-alertas">
        <li v-for="a in alertas" :key="a.id_alerta" class="alerta" :class="a.severidad.toLowerCase()">
          <div class="alerta-cuerpo">
            <div class="alerta-cabecera">
              <span class="chip" :class="SEVERIDAD[a.severidad]?.chip">
                {{ SEVERIDAD[a.severidad]?.etiqueta }}
              </span>
              <span class="chip chip-gris">{{ TIPOS[a.tipo_alerta] || a.tipo_alerta }}</span>
              <span v-if="a.estado === 'NUEVA'" class="punto-nuevo" title="Sin revisar"></span>
              <span class="tenue pequeno crecer">{{ fechaHora(a.fecha_generacion) }}</span>
            </div>
            <h3>{{ a.titulo }}</h3>
            <p>{{ a.mensaje }}</p>
          </div>

          <div class="alerta-acciones">
            <button
              v-if="a.estado === 'NUEVA'"
              class="btn-texto"
              type="button"
              @click="cambiarEstado(a, 'VISTA')"
            >
              Marcar vista
            </button>
            <button class="btn-texto" type="button" @click="cambiarEstado(a, 'RESUELTA')">
              Resolver
            </button>
            <button
              class="btn-texto tenue"
              type="button"
              @click="cambiarEstado(a, 'DESCARTADA')"
            >
              Descartar
            </button>
          </div>
        </li>
      </ul>

      <PaginacionBarra v-if="meta" :meta="meta" @cambiar="(n) => { pagina = n; cargar(); }" />
    </section>
  </div>

  <ModalBase
    v-if="modalConfig"
    titulo="Configuración de alertas"
    subtitulo="Estos umbrales se aplican en el siguiente barrido."
    ancho="560px"
    @cerrar="modalConfig = false"
  >
    <div v-for="c in configuracion" :key="c.clave" class="campo">
      <label :for="c.clave">{{ c.descripcion || c.clave }}</label>
      <input :id="c.clave" v-model="c.valor" class="input" type="text" />
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalConfig = false">Cancelar</button>
      <button
        class="btn btn-primario"
        type="button"
        :disabled="guardandoConfig"
        @click="guardarConfiguracion"
      >
        {{ guardandoConfig ? 'Guardando…' : 'Guardar' }}
      </button>
    </template>
  </ModalBase>
</template>

<style scoped>
.indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}
.indicador {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 18px;
  border-left: 3px solid var(--verde);
}
.indicador strong { font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
.indicador.critico { border-left-color: var(--rojo); }
.indicador.ambar { border-left-color: var(--ambar); }
.indicador.azul { border-left-color: var(--azul); }

.lista-alertas { list-style: none; margin: 0; padding: 0; }

.alerta {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--borde);
  border-left: 3px solid transparent;
}
.alerta:last-child { border-bottom: none; }
.alerta.critica { border-left-color: var(--rojo); }
.alerta.advertencia { border-left-color: var(--ambar); }
.alerta.info { border-left-color: var(--azul); }

.alerta-cuerpo { min-width: 0; }
.alerta-cabecera {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 6px;
}
.alerta h3 { margin: 0 0 3px; font-size: 14.5px; font-weight: 600; }
.alerta p { margin: 0; font-size: 13px; color: var(--tinta-suave); line-height: 1.5; }

.punto-nuevo {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--verde);
}

.alerta-acciones {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  flex-shrink: 0;
}

@media (max-width: 700px) {
  .alerta { flex-direction: column; gap: 10px; }
  .alerta-acciones { flex-direction: row; align-items: center; }
}
</style>
