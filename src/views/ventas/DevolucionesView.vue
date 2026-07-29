<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import ModalBase from '@/components/ui/ModalBase.vue';
import ConfirmacionDialogo from '@/components/ui/ConfirmacionDialogo.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiDevoluciones } from '@/api/recursos';
import { useAuthStore } from '@/stores/auth';
import { useCajaStore } from '@/stores/caja';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fechaHora } from '@/api/formato';

const route = useRoute();
const auth = useAuthStore();
const caja = useCajaStore();
const notificaciones = useNotificaciones();

const devoluciones = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);

const modalNueva = ref(false);
const buscandoVenta = ref(false);
const ventaCargada = ref(null);
const detalle = ref(null);
const porAnular = ref(null);
const guardando = ref(false);

const numeroVenta = ref('');
const formulario = reactive({
  motivo: '',
  metodo_devolucion: 'EFECTIVO',
  lineas: [],
});

const totalDevolver = computed(() =>
  Math.round(
    formulario.lineas
      .filter((l) => l.seleccionada && Number(l.cantidad) > 0)
      .reduce((suma, l) => suma + Number(l.cantidad) * l.precio_neto_unitario, 0) * 100
  ) / 100
);

const hayLineas = computed(() =>
  formulario.lineas.some((l) => l.seleccionada && Number(l.cantidad) > 0)
);

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiDevoluciones.listar({ pagina: pagina.value, limite: 12 });
    devoluciones.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

async function buscarVenta() {
  if (!numeroVenta.value) {
    notificaciones.error('Escriba el número de venta');
    return;
  }

  buscandoVenta.value = true;
  try {
    const resultado = await apiDevoluciones.devolvibles(numeroVenta.value);
    ventaCargada.value = resultado;

    formulario.lineas = resultado.lineas.map((l) => ({
      detalle_venta_id: l.id_detalle_venta,
      nombre: l.medicamento?.nombre_comercial,
      detalleTexto: `${l.medicamento?.nombre_generico} · ${l.medicamento?.concentracion}`,
      codigo_lote: l.lote?.codigo_lote,
      vendidas: l.cantidad,
      ya_devueltas: l.cantidad_devuelta,
      disponible: l.cantidad_disponible,
      precio_neto_unitario: l.precio_neto_unitario,
      seleccionada: false,
      cantidad: l.cantidad_disponible,
      reingresa_inventario: true,
    }));

    if (resultado.totalmente_devuelta) {
      notificaciones.aviso('Esa venta ya fue devuelta por completo');
    }
  } catch (error) {
    notificaciones.error(error.message);
    ventaCargada.value = null;
  } finally {
    buscandoVenta.value = false;
  }
}

function abrirNueva() {
  numeroVenta.value = route.query.venta || '';
  ventaCargada.value = null;
  Object.assign(formulario, { motivo: '', metodo_devolucion: 'EFECTIVO', lineas: [] });
  modalNueva.value = true;
  if (numeroVenta.value) buscarVenta();
}

async function guardar() {
  if (!formulario.motivo.trim()) {
    notificaciones.error('Escriba el motivo de la devolución');
    return;
  }
  if (!hayLineas.value) {
    notificaciones.error('Seleccione al menos un producto a devolver');
    return;
  }

  guardando.value = true;
  try {
    await apiDevoluciones.registrar({
      venta_id: Number(ventaCargada.value.venta.id_venta),
      motivo: formulario.motivo.trim(),
      metodo_devolucion: formulario.metodo_devolucion,
      items: formulario.lineas
        .filter((l) => l.seleccionada && Number(l.cantidad) > 0)
        .map((l) => ({
          detalle_venta_id: l.detalle_venta_id,
          cantidad: Number(l.cantidad),
          reingresa_inventario: l.reingresa_inventario,
        })),
    });

    notificaciones.exito('Devolución registrada');
    modalNueva.value = false;
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardando.value = false;
  }
}

async function verDetalle(devolucion) {
  try {
    detalle.value = await apiDevoluciones.obtener(devolucion.id_devolucion);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function anular() {
  const d = porAnular.value;
  porAnular.value = null;
  try {
    await apiDevoluciones.anular(d.id_devolucion);
    notificaciones.exito('Devolución anulada');
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

onMounted(() => {
  cargar();
  if (route.query.venta) abrirNueva();
});
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <div>
        <h2>Devoluciones</h2>
        <p class="pequeno tenue mb-0">
          Una devolución es un documento propio: deja rastro y permite devolver solo parte de la venta.
        </p>
      </div>
      <button class="btn btn-primario" type="button" :disabled="!caja.abierta" @click="abrirNueva">
        Nueva devolución
      </button>
    </header>

    <p v-if="!caja.abierta" class="aviso-caja">
      Abra su caja para poder registrar devoluciones: el reembolso sale de la gaveta.
    </p>

    <p v-if="cargando" class="cargando">Cargando devoluciones…</p>

    <EstadoVacio
      v-else-if="!devoluciones.length"
      titulo="Sin devoluciones registradas"
      mensaje="Las devoluciones aparecerán aquí con su motivo y el monto reembolsado."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th class="num">Devolución</th>
            <th class="num">Venta</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Motivo</th>
            <th>Tipo</th>
            <th class="num">Monto</th>
            <th>Estado</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in devoluciones" :key="d.id_devolucion" :class="{ anulado: d.estado === 'ANULADA' }">
            <td class="num mono">#{{ d.id_devolucion }}</td>
            <td class="num mono">#{{ d.venta_id }}</td>
            <td class="pequeno">{{ fechaHora(d.fecha_devolucion) }}</td>
            <td>{{ d.cliente?.nombre_cliente }}</td>
            <td class="pequeno">{{ d.motivo }}</td>
            <td>
              <span class="chip" :class="d.tipo_devolucion === 'TOTAL' ? 'chip-rojo' : 'chip-ambar'">
                {{ d.tipo_devolucion === 'TOTAL' ? 'Total' : 'Parcial' }}
              </span>
            </td>
            <td class="num mono">{{ quetzales(d.monto_devuelto) }}</td>
            <td>
              <span class="chip" :class="d.estado === 'APLICADA' ? 'chip-verde' : 'chip-gris'">
                {{ d.estado === 'APLICADA' ? 'Aplicada' : 'Anulada' }}
              </span>
            </td>
            <td>
              <div class="acciones">
                <button class="btn-texto" type="button" @click="verDetalle(d)">Ver</button>
                <button
                  v-if="d.estado === 'APLICADA' && auth.esRol('ADMINISTRADOR', 'FARMACEUTICO')"
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="porAnular = d"
                >
                  Anular
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PaginacionBarra v-if="meta" :meta="meta" @cambiar="(n) => { pagina = n; cargar(); }" />
  </section>

  <!-- Nueva devolución -->
  <ModalBase
    v-if="modalNueva"
    titulo="Nueva devolución"
    ancho="820px"
    @cerrar="modalNueva = false"
  >
    <div class="buscador">
      <div class="campo mb-0 crecer">
        <label for="venta">Número de venta</label>
        <input
          id="venta"
          v-model="numeroVenta"
          class="input"
          type="number"
          placeholder="Ej. 145"
          @keyup.enter="buscarVenta"
        />
      </div>
      <button class="btn btn-secundario" type="button" :disabled="buscandoVenta" @click="buscarVenta">
        {{ buscandoVenta ? 'Buscando…' : 'Buscar' }}
      </button>
    </div>

    <template v-if="ventaCargada">
      <div class="resumen-venta">
        <span>
          Venta <strong class="mono">#{{ ventaCargada.venta.id_venta }}</strong> ·
          {{ ventaCargada.venta.cliente?.nombre_cliente }}
        </span>
        <span class="mono">{{ quetzales(ventaCargada.venta.total) }}</span>
      </div>

      <div class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr>
              <th style="width: 34px"></th>
              <th>Producto</th>
              <th class="num">Vendidas</th>
              <th class="num">Devueltas</th>
              <th class="num">Disponibles</th>
              <th class="num" style="width: 100px">Devolver</th>
              <th style="width: 110px">Reingresa</th>
              <th class="num">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="linea in formulario.lineas"
              :key="linea.detalle_venta_id"
              :class="{ deshabilitada: linea.disponible === 0 }"
            >
              <td>
                <input
                  v-model="linea.seleccionada"
                  type="checkbox"
                  :disabled="linea.disponible === 0"
                  class="casilla"
                />
              </td>
              <td>
                {{ linea.nombre }}
                <span class="tenue pequeno">
                  {{ linea.detalleTexto }} · lote {{ linea.codigo_lote }}
                </span>
              </td>
              <td class="num mono">{{ linea.vendidas }}</td>
              <td class="num mono">{{ linea.ya_devueltas || '—' }}</td>
              <td class="num mono">{{ linea.disponible }}</td>
              <td>
                <input
                  v-model="linea.cantidad"
                  class="input"
                  type="number"
                  min="1"
                  :max="linea.disponible"
                  :disabled="!linea.seleccionada || linea.disponible === 0"
                />
              </td>
              <td>
                <label class="reingresa">
                  <input
                    v-model="linea.reingresa_inventario"
                    type="checkbox"
                    :disabled="!linea.seleccionada"
                  />
                  <span class="pequeno">Al stock</span>
                </label>
              </td>
              <td class="num mono">
                {{
                  linea.seleccionada
                    ? quetzales(Number(linea.cantidad || 0) * linea.precio_neto_unitario)
                    : '—'
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="nota-reingreso pequeno">
        Desmarque «Al stock» cuando el producto vuelve dañado o vencido: se le reembolsa al cliente
        pero no regresa a la estantería.
      </p>

      <div class="rejilla-form" style="margin-top: 14px">
        <div class="campo">
          <label for="motivo">Motivo <span style="color: var(--rojo)">*</span></label>
          <input
            id="motivo"
            v-model="formulario.motivo"
            class="input"
            type="text"
            placeholder="Producto en mal estado"
          />
        </div>
        <div class="campo">
          <label for="metodo">Forma de reembolso</label>
          <select id="metodo" v-model="formulario.metodo_devolucion" class="select">
            <option value="EFECTIVO">Efectivo</option>
            <option value="NOTA_CREDITO">Nota de crédito</option>
          </select>
        </div>
      </div>

      <div class="total-devolver">
        <span>Total a devolver</span>
        <strong class="mono">{{ quetzales(totalDevolver) }}</strong>
      </div>
    </template>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalNueva = false">Cancelar</button>
      <button
        class="btn btn-primario"
        type="button"
        :disabled="guardando || !hayLineas"
        @click="guardar"
      >
        {{ guardando ? 'Registrando…' : 'Registrar devolución' }}
      </button>
    </template>
  </ModalBase>

  <!-- Detalle -->
  <ModalBase
    v-if="detalle"
    :titulo="`Devolución #${detalle.id_devolucion}`"
    :subtitulo="`Venta #${detalle.venta_id} · ${fechaHora(detalle.fecha_devolucion)}`"
    ancho="700px"
    @cerrar="detalle = null"
  >
    <p class="motivo-detalle">{{ detalle.motivo }}</p>

    <table class="tabla">
      <thead>
        <tr>
          <th>Producto</th>
          <th>Lote</th>
          <th class="num">Cantidad</th>
          <th class="num">Precio</th>
          <th>Reingresó</th>
          <th class="num">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id_detalle_devolucion">
          <td>{{ d.medicamento?.nombre_comercial }}</td>
          <td class="mono pequeno">{{ d.lote?.codigo_lote }}</td>
          <td class="num mono">{{ d.cantidad }}</td>
          <td class="num mono">{{ quetzales(d.precio_unitario) }}</td>
          <td>
            <span class="chip" :class="d.reingresa_inventario ? 'chip-verde' : 'chip-gris'">
              {{ d.reingresa_inventario ? 'Sí' : 'No' }}
            </span>
          </td>
          <td class="num mono">{{ quetzales(d.subtotal) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th colspan="5">
            Reembolsado en {{ detalle.metodo_devolucion === 'EFECTIVO' ? 'efectivo' : 'nota de crédito' }}
          </th>
          <th class="num mono">{{ quetzales(detalle.monto_devuelto) }}</th>
        </tr>
      </tfoot>
    </table>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>

  <ConfirmacionDialogo
    v-if="porAnular"
    titulo="Anular devolución"
    :mensaje="`Se sacará del inventario lo que la devolución #${porAnular.id_devolucion} había reingresado. Solo es posible mientras la caja siga abierta.`"
    texto-confirmar="Anular"
    peligro
    @confirmar="anular"
    @cancelar="porAnular = null"
  />
</template>

<style scoped>
.buscador {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-bottom: 16px;
}

.resumen-venta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px;
  margin-bottom: 12px;
  border-radius: var(--radio);
  background: var(--lienzo);
  font-size: 13.5px;
}

.casilla { width: 16px; height: 16px; accent-color: var(--verde); }

.reingresa {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  cursor: pointer;
}
.reingresa input { width: 14px; height: 14px; accent-color: var(--verde); }

.tabla td span { display: block; }
.tabla .input { padding: 5px 8px; font-size: 13px; }

tr.deshabilitada td { opacity: 0.45; }
tr.anulado td { opacity: 0.55; }

.total-devolver {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--borde-fuerte);
  font-size: 14px;
  font-weight: 600;
}
.total-devolver strong { font-size: 22px; }

.nota-reingreso {
  margin: 10px 0 0;
  padding: 9px 12px;
  border-left: 3px solid var(--borde-fuerte);
  border-radius: var(--radio-sm);
  background: var(--lienzo);
  color: var(--tinta-suave);
}

.motivo-detalle { margin: 0 0 14px; font-weight: 500; }

.aviso-caja {
  margin: 0;
  padding: 11px 18px;
  border-top: 1px solid var(--borde);
  background: var(--ambar-suave);
  color: var(--ambar);
  font-size: 13px;
}

.tabla tfoot th {
  background: var(--lienzo);
  border-top: 1px solid var(--borde-fuerte);
  border-bottom: none;
  font-size: 12.5px;
  text-transform: none;
  letter-spacing: 0;
  color: var(--tinta);
}
</style>
