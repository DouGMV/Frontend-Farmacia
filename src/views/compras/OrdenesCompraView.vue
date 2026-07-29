<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import ModalBase from '@/components/ui/ModalBase.vue';
import ConfirmacionDialogo from '@/components/ui/ConfirmacionDialogo.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiOrdenesCompra, apiProveedores, apiMedicamentos } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, numero, fechaHora, hoyISO } from '@/api/formato';

const router = useRouter();
const notificaciones = useNotificaciones();

const ordenes = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const filtroEstado = ref('');

const proveedores = ref([]);
const medicamentos = ref([]);

const modalEditor = ref(false);
const editando = ref(null);
const guardando = ref(false);
const detalle = ref(null);
const porCancelar = ref(null);

const formulario = reactive({
  proveedor_id: '',
  fecha_pedido: hoyISO(),
  items: [],
});

const ESTADOS = {
  PENDIENTE: { etiqueta: 'Pendiente', chip: 'chip-ambar' },
  PARCIAL: { etiqueta: 'Parcial', chip: 'chip-azul' },
  RECIBIDA: { etiqueta: 'Recibida', chip: 'chip-verde' },
  CANCELADA: { etiqueta: 'Cancelada', chip: 'chip-rojo' },
};

const totalEstimado = computed(() =>
  Math.round(
    formulario.items.reduce(
      (suma, l) =>
        suma + (Number(l.cantidad_solicitada) || 0) * (Number(l.precio_costo_estimado) || 0),
      0
    ) * 100
  ) / 100
);

const unidadesTotales = computed(() =>
  formulario.items.reduce((suma, l) => suma + (Number(l.cantidad_solicitada) || 0), 0)
);

/** Medicamentos que aún no están en el formulario, para no repetir líneas. */
function disponiblesPara(indice) {
  const usados = formulario.items
    .map((l, i) => (i === indice ? null : Number(l.medicamento_id)))
    .filter(Boolean);
  return medicamentos.value.filter((m) => !usados.includes(m.id_medicamento));
}

function esEditable(orden) {
  return orden.estado === 'PENDIENTE' || orden.estado === 'PARCIAL';
}

function subtotal(linea) {
  return (Number(linea.cantidad_solicitada) || 0) * (Number(linea.precio_costo_estimado) || 0);
}

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiOrdenesCompra.listar({
      pagina: pagina.value,
      limite: 10,
      estado: filtroEstado.value || undefined,
    });
    ordenes.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function agregarLinea() {
  formulario.items.push({
    medicamento_id: '',
    cantidad_solicitada: 1,
    precio_costo_estimado: '',
    cantidad_recibida: 0,
  });
}

function quitarLinea(indice) {
  const linea = formulario.items[indice];
  if (linea.cantidad_recibida > 0) {
    notificaciones.error('No se puede quitar una línea de la que ya llegó mercadería');
    return;
  }
  formulario.items.splice(indice, 1);
}

function abrirNueva() {
  editando.value = null;
  Object.assign(formulario, {
    proveedor_id: '',
    fecha_pedido: hoyISO(),
    items: [],
  });
  agregarLinea();
  modalEditor.value = true;
}

async function abrirEdicion(orden) {
  try {
    const completa = await apiOrdenesCompra.obtener(orden.id_orden_compra);
    editando.value = completa;
    Object.assign(formulario, {
      proveedor_id: completa.proveedor_id,
      fecha_pedido: String(completa.fecha_pedido).slice(0, 10),
      items: completa.detalles.map((d) => ({
        medicamento_id: d.medicamento_id,
        cantidad_solicitada: d.cantidad_solicitada,
        precio_costo_estimado: Number(d.precio_costo_estimado),
        cantidad_recibida: d.cantidad_recibida,
      })),
    });
    modalEditor.value = true;
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function verDetalle(orden) {
  try {
    detalle.value = await apiOrdenesCompra.obtener(orden.id_orden_compra);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function validar() {
  if (!formulario.proveedor_id) return 'Seleccione el proveedor.';
  if (!formulario.items.length) return 'Agregue al menos un medicamento.';

  const vistos = new Set();
  for (const [i, l] of formulario.items.entries()) {
    const n = i + 1;
    if (!l.medicamento_id) return `Línea ${n}: seleccione el medicamento.`;
    if (vistos.has(Number(l.medicamento_id)))
      return `Línea ${n}: ese medicamento ya está en otra línea.`;
    vistos.add(Number(l.medicamento_id));

    if (!Number(l.cantidad_solicitada) || Number(l.cantidad_solicitada) < 1)
      return `Línea ${n}: la cantidad debe ser mayor a cero.`;
    if (l.cantidad_recibida > 0 && Number(l.cantidad_solicitada) < l.cantidad_recibida)
      return `Línea ${n}: ya se recibieron ${l.cantidad_recibida} unidades, no puede pedir menos.`;
  }
  return null;
}

async function guardar() {
  const error = validar();
  if (error) {
    notificaciones.error(error);
    return;
  }

  guardando.value = true;
  try {
    const datos = {
      proveedor_id: Number(formulario.proveedor_id),
      fecha_pedido: formulario.fecha_pedido,
      items: formulario.items.map((l) => ({
        medicamento_id: Number(l.medicamento_id),
        cantidad_solicitada: Number(l.cantidad_solicitada),
        precio_costo_estimado: Number(l.precio_costo_estimado) || 0,
      })),
    };

    if (editando.value) {
      await apiOrdenesCompra.actualizar(editando.value.id_orden_compra, datos);
      notificaciones.exito('Orden de compra actualizada');
    } else {
      await apiOrdenesCompra.crear(datos);
      notificaciones.exito('Orden de compra creada');
    }

    modalEditor.value = false;
    cargar();
  } catch (e) {
    notificaciones.error(e.message);
  } finally {
    guardando.value = false;
  }
}

async function cancelar() {
  const orden = porCancelar.value;
  porCancelar.value = null;
  try {
    await apiOrdenesCompra.eliminar(orden.id_orden_compra);
    notificaciones.exito('Orden cancelada');
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

/** Lleva la orden al formulario de compra para registrar la recepción. */
function recibir(orden) {
  router.push({ name: 'compra-nueva', query: { orden: orden.id_orden_compra } });
}

onMounted(async () => {
  cargar();
  try {
    [proveedores.value, medicamentos.value] = await Promise.all([
      apiProveedores.todos(),
      apiMedicamentos.todos({ estado: true }),
    ]);
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <select v-model="filtroEstado" class="select" style="width: 200px" @change="cargar">
        <option value="">Todos los estados</option>
        <option value="PENDIENTE">Pendientes</option>
        <option value="PARCIAL">Recibidas a medias</option>
        <option value="RECIBIDA">Recibidas</option>
        <option value="CANCELADA">Canceladas</option>
      </select>
      <button class="btn btn-primario" type="button" @click="abrirNueva">Nueva orden</button>
    </header>

    <p v-if="cargando" class="cargando">Cargando órdenes…</p>

    <EstadoVacio
      v-else-if="!ordenes.length"
      titulo="Aún no hay órdenes de compra"
      mensaje="Cree una para dejar por escrito qué se le pide al proveedor y en qué cantidad."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th class="num">Orden</th>
            <th>Proveedor</th>
            <th>Solicitó</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in ordenes" :key="o.id_orden_compra">
            <td class="num mono">#{{ o.id_orden_compra }}</td>
            <td>{{ o.proveedor?.nombre_empresa }}</td>
            <td class="pequeno tenue">
              {{ o.empleado?.nombre_empleado }} {{ o.empleado?.apellido_empleado }}
            </td>
            <td class="pequeno">{{ fechaHora(o.fecha_pedido) }}</td>
            <td>
              <span class="chip" :class="ESTADOS[o.estado]?.chip">
                {{ ESTADOS[o.estado]?.etiqueta || o.estado }}
              </span>
            </td>
            <td>
              <div class="acciones">
                <button class="btn-texto" type="button" @click="verDetalle(o)">Ver</button>
                <button v-if="esEditable(o)" class="btn-texto" type="button" @click="abrirEdicion(o)">
                  Editar
                </button>
                <button v-if="esEditable(o)" class="btn-texto" type="button" @click="recibir(o)">
                  Recibir
                </button>
                <button
                  v-if="o.estado === 'PENDIENTE'"
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="porCancelar = o"
                >
                  Cancelar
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

  <!-- Editor de la orden -->
  <ModalBase
    v-if="modalEditor"
    :titulo="editando ? `Editar orden #${editando.id_orden_compra}` : 'Nueva orden de compra'"
    :subtitulo="
      editando && editando.estado === 'PARCIAL'
        ? 'Esta orden ya recibió mercadería: las líneas con recepción no se pueden quitar ni reducir.'
        : 'Indique qué se le pide al proveedor y en qué cantidad.'
    "
    ancho="800px"
    @cerrar="modalEditor = false"
  >
    <div class="rejilla-form">
      <div class="campo">
        <label for="proveedor">Proveedor <span style="color: var(--rojo)">*</span></label>
        <select id="proveedor" v-model="formulario.proveedor_id" class="select">
          <option value="">Seleccione…</option>
          <option v-for="p in proveedores" :key="p.id_proveedor" :value="p.id_proveedor">
            {{ p.nombre_empresa }}
          </option>
        </select>
      </div>

      <div class="campo">
        <label for="fecha">Fecha del pedido</label>
        <input id="fecha" v-model="formulario.fecha_pedido" class="input" type="date" />
      </div>
    </div>

    <div class="fila-entre" style="margin: 6px 0 8px">
      <p class="eyebrow mb-0">Medicamentos solicitados</p>
      <button class="btn btn-secundario btn-sm" type="button" @click="agregarLinea">
        Agregar línea
      </button>
    </div>

    <div class="tabla-envoltura">
      <table class="tabla tabla-captura">
        <thead>
          <tr>
            <th style="min-width: 240px">Medicamento</th>
            <th class="num" style="width: 95px">Cantidad</th>
            <th class="num" style="width: 115px">Costo est.</th>
            <th class="num" style="width: 105px">Subtotal</th>
            <th class="num" style="width: 90px">Recibido</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(linea, i) in formulario.items" :key="i">
            <td>
              <select
                v-model="linea.medicamento_id"
                class="select"
                :disabled="linea.cantidad_recibida > 0"
              >
                <option value="">Seleccione…</option>
                <option
                  v-for="m in disponiblesPara(i)"
                  :key="m.id_medicamento"
                  :value="m.id_medicamento"
                >
                  {{ m.nombre_comercial }} — {{ m.concentracion }}
                </option>
              </select>
            </td>
            <td>
              <input
                v-model="linea.cantidad_solicitada"
                class="input"
                type="number"
                min="1"
                :class="{
                  'input-error':
                    linea.cantidad_recibida > 0 &&
                    Number(linea.cantidad_solicitada) < linea.cantidad_recibida,
                }"
              />
            </td>
            <td>
              <input
                v-model="linea.precio_costo_estimado"
                class="input"
                type="number"
                step="0.01"
                min="0"
              />
            </td>
            <td class="num mono">{{ quetzales(subtotal(linea)) }}</td>
            <td class="num">
              <span v-if="linea.cantidad_recibida > 0" class="chip chip-azul">
                {{ linea.cantidad_recibida }}
              </span>
              <span v-else class="tenue">—</span>
            </td>
            <td>
              <button
                class="btn-texto"
                style="color: var(--rojo)"
                type="button"
                :disabled="linea.cantidad_recibida > 0"
                @click="quitarLinea(i)"
              >
                Quitar
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="resumen-editor">
      <span class="tenue pequeno">
        {{ formulario.items.length }} líneas · {{ numero(unidadesTotales) }} unidades
      </span>
      <span>
        Total estimado <strong class="mono">{{ quetzales(totalEstimado) }}</strong>
      </span>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalEditor = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardar">
        {{ guardando ? 'Guardando…' : 'Guardar orden' }}
      </button>
    </template>
  </ModalBase>

  <!-- Detalle de la orden -->
  <ModalBase
    v-if="detalle"
    :titulo="`Orden de compra #${detalle.id_orden_compra}`"
    :subtitulo="`${detalle.proveedor?.nombre_empresa} · ${fechaHora(detalle.fecha_pedido)}`"
    ancho="760px"
    @cerrar="detalle = null"
  >
    <div class="avance">
      <div class="fila-entre">
        <span class="eyebrow">Avance de recepción</span>
        <span class="mono pequeno">
          {{ numero(detalle.resumen.unidades_recibidas) }} /
          {{ numero(detalle.resumen.unidades_solicitadas) }} unidades ·
          {{ detalle.resumen.porcentaje_recibido }} %
        </span>
      </div>
      <div class="barra-fondo">
        <div class="barra" :style="{ width: `${detalle.resumen.porcentaje_recibido}%` }"></div>
      </div>
    </div>

    <table class="tabla">
      <thead>
        <tr>
          <th>Medicamento</th>
          <th class="num">Solicitado</th>
          <th class="num">Recibido</th>
          <th class="num">Pendiente</th>
          <th class="num">Costo est.</th>
          <th class="num">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id_detalle_orden_compra">
          <td>
            {{ d.medicamento?.nombre_comercial }}
            <span class="tenue pequeno">
              {{ d.medicamento?.nombre_generico }} · {{ d.medicamento?.concentracion }}
            </span>
          </td>
          <td class="num mono">{{ d.cantidad_solicitada }}</td>
          <td class="num mono">{{ d.cantidad_recibida }}</td>
          <td class="num">
            <span class="chip" :class="d.pendiente === 0 ? 'chip-verde' : 'chip-ambar'">
              {{ d.pendiente }}
            </span>
          </td>
          <td class="num mono">{{ quetzales(d.precio_costo_estimado) }}</td>
          <td class="num mono">{{ quetzales(d.subtotal_estimado) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th colspan="5">Total estimado</th>
          <th class="num mono">{{ quetzales(detalle.resumen.total_estimado) }}</th>
        </tr>
      </tfoot>
    </table>

    <p class="nota pequeno">
      Los costos son estimados del pedido. El costo real queda registrado al recibir la
      mercadería en la compra.
    </p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
      <button
        v-if="esEditable(detalle)"
        class="btn btn-primario"
        type="button"
        @click="recibir(detalle)"
      >
        Registrar recepción
      </button>
    </template>
  </ModalBase>

  <ConfirmacionDialogo
    v-if="porCancelar"
    titulo="Cancelar orden"
    :mensaje="`La orden #${porCancelar.id_orden_compra} quedará cancelada y no podrá recibirse. ¿Desea continuar?`"
    texto-confirmar="Cancelar orden"
    peligro
    @confirmar="cancelar"
    @cancelar="porCancelar = null"
  />
</template>

<style scoped>
.tabla-captura td { padding: 6px 8px; }
.tabla-captura .input,
.tabla-captura .select { padding: 6px 8px; font-size: 13px; }

.resumen-editor {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--borde-fuerte);
  font-size: 13.5px;
}
.resumen-editor strong { font-size: 18px; margin-left: 6px; }

.avance { margin-bottom: 18px; }

.barra-fondo {
  height: 8px;
  margin-top: 6px;
  border-radius: 4px;
  background: var(--lienzo);
  overflow: hidden;
}
.barra {
  height: 100%;
  border-radius: 4px;
  background: var(--verde);
  transition: width 0.25s ease;
}

.tabla td span { display: block; }

.tabla tfoot th {
  background: var(--lienzo);
  border-top: 1px solid var(--borde-fuerte);
  border-bottom: none;
  font-size: 12.5px;
  text-transform: none;
  letter-spacing: 0;
  color: var(--tinta);
}

.nota {
  margin: 14px 0 0;
  padding: 9px 12px;
  border-left: 3px solid var(--borde-fuerte);
  border-radius: var(--radio-sm);
  background: var(--lienzo);
  color: var(--tinta-suave);
}
</style>
