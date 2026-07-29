<script setup>
import { ref, onMounted } from 'vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import ConfirmacionDialogo from '@/components/ui/ConfirmacionDialogo.vue';
import { apiVentas } from '@/api/recursos';
import { useAuthStore } from '@/stores/auth';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fechaHora, hoyISO } from '@/api/formato';

const auth = useAuthStore();
const notificaciones = useNotificaciones();

const ventas = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const desde = ref('');
const hasta = ref('');
const porAnular = ref(null);

const puedeAnular = auth.esRol('ADMINISTRADOR', 'FARMACEUTICO');

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiVentas.listar({
      pagina: pagina.value,
      limite: 15,
      desde: desde.value || undefined,
      hasta: hasta.value || undefined,
    });
    ventas.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function filtrar() {
  pagina.value = 1;
  cargar();
}

function limpiar() {
  desde.value = '';
  hasta.value = '';
  filtrar();
}

function hoy() {
  desde.value = hoyISO();
  hasta.value = hoyISO();
  filtrar();
}

async function anular() {
  const venta = porAnular.value;
  porAnular.value = null;
  try {
    await apiVentas.anular(venta.id_venta);
    notificaciones.exito('Venta anulada y stock devuelto');
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

onMounted(cargar);
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado filtros">
      <div class="campo mb-0">
        <label for="desde">Desde</label>
        <input id="desde" v-model="desde" class="input" type="date" />
      </div>
      <div class="campo mb-0">
        <label for="hasta">Hasta</label>
        <input id="hasta" v-model="hasta" class="input" type="date" />
      </div>
      <button class="btn btn-primario" type="button" @click="filtrar">Filtrar</button>
      <button class="btn btn-secundario" type="button" @click="hoy">Solo hoy</button>
      <button class="btn-texto" type="button" @click="limpiar">Limpiar</button>
    </header>

    <p v-if="cargando" class="cargando">Cargando ventas…</p>

    <EstadoVacio
      v-else-if="!ventas.length"
      titulo="Sin ventas en este periodo"
      mensaje="Ajuste el rango de fechas o registre una venta desde el punto de venta."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th class="num">Venta</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Atendió</th>
            <th>Documento</th>
            <th class="num">Total</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="v in ventas" :key="v.id_venta">
            <td class="num mono">#{{ v.id_venta }}</td>
            <td>{{ fechaHora(v.fecha_venta) }}</td>
            <td>{{ v.cliente?.nombre_cliente }}</td>
            <td class="pequeno tenue">
              {{ v.usuario?.empleado?.nombre_empleado }} {{ v.usuario?.empleado?.apellido_empleado }}
            </td>
            <td>
              <span class="chip" :class="v.tipo_documento === 'FACTURA' ? 'chip-azul' : 'chip-gris'">
                {{ v.tipo_documento === 'FACTURA' ? `${v.serie_factura}-${v.numero_factura}` : 'Tique' }}
              </span>
            </td>
            <td class="num mono">{{ quetzales(v.total) }}</td>
            <td>
              <div class="acciones">
                <RouterLink :to="{ name: 'venta-detalle', params: { id: v.id_venta } }" class="btn-texto">
                  Ver
                </RouterLink>
                <button
                  v-if="puedeAnular"
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="porAnular = v"
                >
                  Anular
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PaginacionBarra
      v-if="meta"
      :meta="meta"
      @cambiar="
        (n) => {
          pagina = n;
          cargar();
        }
      "
    />
  </section>

  <ConfirmacionDialogo
    v-if="porAnular"
    titulo="Anular venta"
    :mensaje="`Se devolverá el stock de la venta #${porAnular.id_venta} al inventario. Solo es posible mientras la caja siga abierta.`"
    texto-confirmar="Anular venta"
    peligro
    @confirmar="anular"
    @cancelar="porAnular = null"
  />
</template>

<style scoped>
.filtros {
  flex-wrap: wrap;
  justify-content: flex-start;
}
.filtros .campo { max-width: 165px; }
</style>
