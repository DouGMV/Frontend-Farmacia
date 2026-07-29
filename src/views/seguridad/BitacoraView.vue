<script setup>
import { ref, reactive, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiBitacora } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { fechaHora, hoyISO } from '@/api/formato';

const notificaciones = useNotificaciones();

const eventos = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const catalogos = ref({ entidades: [], acciones: [] });
const detalle = ref(null);

const filtros = reactive({
  entidad: '',
  accion: '',
  buscar: '',
  desde: '',
  hasta: hoyISO(),
});

/** Color por familia de acción, para que el ojo distinga sin leer. */
const COLOR_ACCION = {
  CREAR: 'chip-verde',
  ACTUALIZAR: 'chip-azul',
  ELIMINAR: 'chip-rojo',
  ANULAR: 'chip-rojo',
  LOGIN: 'chip-gris',
  LOGIN_FALLIDO: 'chip-ambar',
  LOGOUT: 'chip-gris',
  CAMBIO_PASSWORD: 'chip-ambar',
  RECUPERAR_PASSWORD: 'chip-ambar',
  APERTURA_CAJA: 'chip-azul',
  CIERRE_CAJA: 'chip-azul',
  AJUSTE_INVENTARIO: 'chip-ambar',
  DEVOLUCION: 'chip-ambar',
  ABONO: 'chip-verde',
  EXPORTAR: 'chip-gris',
};

const legible = (accion) => accion.replace(/_/g, ' ').toLowerCase();

async function cargar() {
  cargando.value = true;
  try {
    const params = { pagina: pagina.value, limite: 20 };
    if (filtros.entidad) params.entidad = filtros.entidad;
    if (filtros.accion) params.accion = filtros.accion;
    if (filtros.buscar) params.buscar = filtros.buscar;
    if (filtros.desde && filtros.hasta) {
      params.desde = filtros.desde;
      params.hasta = filtros.hasta;
    }

    const respuesta = await apiBitacora.listar(params);
    eventos.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function aplicarFiltros() {
  pagina.value = 1;
  cargar();
}

function limpiar() {
  Object.assign(filtros, { entidad: '', accion: '', buscar: '', desde: '', hasta: hoyISO() });
  aplicarFiltros();
}

function tieneDatos(evento) {
  return Boolean(evento.datos_antes || evento.datos_despues);
}

onMounted(async () => {
  cargar();
  try {
    catalogos.value = await apiBitacora.catalogos();
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado bloque">
      <div>
        <h2>Bitácora de auditoría</h2>
        <p class="pequeno tenue mb-0">
          Registro de solo lectura. No hay forma de editarlo ni borrarlo desde el sistema.
        </p>
      </div>
    </header>

    <div class="filtros">
      <div class="campo mb-0">
        <label for="buscar">Buscar</label>
        <input
          id="buscar"
          v-model="filtros.buscar"
          class="input"
          type="search"
          placeholder="Texto de la descripción"
          @keyup.enter="aplicarFiltros"
        />
      </div>

      <div class="campo mb-0">
        <label for="entidad">Entidad</label>
        <select id="entidad" v-model="filtros.entidad" class="select">
          <option value="">Todas</option>
          <option v-for="e in catalogos.entidades" :key="e" :value="e">{{ e }}</option>
        </select>
      </div>

      <div class="campo mb-0">
        <label for="accion">Acción</label>
        <select id="accion" v-model="filtros.accion" class="select">
          <option value="">Todas</option>
          <option v-for="a in catalogos.acciones" :key="a" :value="a">{{ legible(a) }}</option>
        </select>
      </div>

      <div class="campo mb-0">
        <label for="desde">Desde</label>
        <input id="desde" v-model="filtros.desde" class="input" type="date" />
      </div>

      <div class="campo mb-0">
        <label for="hasta">Hasta</label>
        <input id="hasta" v-model="filtros.hasta" class="input" type="date" />
      </div>

      <div class="fila">
        <button class="btn btn-primario" type="button" @click="aplicarFiltros">Filtrar</button>
        <button class="btn btn-secundario" type="button" @click="limpiar">Limpiar</button>
      </div>
    </div>

    <p v-if="cargando" class="cargando">Cargando bitácora…</p>

    <EstadoVacio
      v-else-if="!eventos.length"
      titulo="Sin eventos"
      mensaje="No hay registros que coincidan con los filtros aplicados."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th style="width: 150px">Fecha</th>
            <th style="width: 130px">Usuario</th>
            <th style="width: 145px">Acción</th>
            <th style="width: 130px">Entidad</th>
            <th>Descripción</th>
            <th style="width: 110px">IP</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in eventos" :key="e.id_bitacora">
            <td class="pequeno mono">{{ fechaHora(e.fecha_evento) }}</td>
            <td class="pequeno">
              {{ e.username || '—' }}
            </td>
            <td>
              <span class="chip" :class="COLOR_ACCION[e.accion] || 'chip-gris'">
                {{ legible(e.accion) }}
              </span>
            </td>
            <td class="pequeno">
              {{ e.entidad }}
              <span v-if="e.entidad_id" class="tenue mono">#{{ e.entidad_id }}</span>
            </td>
            <td class="pequeno">{{ e.descripcion }}</td>
            <td class="pequeno mono tenue">{{ e.direccion_ip || '—' }}</td>
            <td>
              <button
                v-if="tieneDatos(e)"
                class="btn-texto"
                type="button"
                @click="detalle = e"
              >
                Datos
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PaginacionBarra v-if="meta" :meta="meta" @cambiar="(n) => { pagina = n; cargar(); }" />
  </section>

  <ModalBase
    v-if="detalle"
    :titulo="`Evento #${detalle.id_bitacora}`"
    :subtitulo="`${legible(detalle.accion)} · ${detalle.entidad} · ${fechaHora(detalle.fecha_evento)}`"
    ancho="700px"
    @cerrar="detalle = null"
  >
    <p class="descripcion">{{ detalle.descripcion }}</p>

    <div class="comparacion">
      <div v-if="detalle.datos_antes">
        <p class="eyebrow">Antes</p>
        <pre class="json">{{ JSON.stringify(detalle.datos_antes, null, 2) }}</pre>
      </div>
      <div v-if="detalle.datos_despues">
        <p class="eyebrow">Después</p>
        <pre class="json">{{ JSON.stringify(detalle.datos_despues, null, 2) }}</pre>
      </div>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>
</template>

<style scoped>
.tarjeta-encabezado.bloque { display: block; }

.filtros {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr 0.9fr 0.9fr auto;
  gap: 12px;
  align-items: end;
  padding: 14px 18px;
  border-bottom: 1px solid var(--borde);
  background: var(--lienzo);
}

.tabla td span { display: inline; }

.descripcion {
  margin: 0 0 16px;
  padding: 10px 13px;
  border-radius: var(--radio);
  background: var(--lienzo);
  font-size: 13.5px;
}

.comparacion {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.comparacion > div { min-width: 0; }

.json {
  margin: 0;
  padding: 11px 13px;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  background: var(--superficie);
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 340px;
  overflow: auto;
}

@media (max-width: 900px) {
  .filtros { grid-template-columns: 1fr 1fr; }
  .comparacion { grid-template-columns: 1fr; }
}
</style>
