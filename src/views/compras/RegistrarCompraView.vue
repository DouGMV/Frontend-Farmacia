<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiProveedores, apiMedicamentos, apiOrdenesCompra, apiCompras } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, hoyISO } from '@/api/formato';

const route = useRoute();
const router = useRouter();
const notificaciones = useNotificaciones();

const proveedores = ref([]);
const medicamentos = ref([]);
const ordenesPendientes = ref([]);
const ordenSeleccionada = ref(null);

const proveedorId = ref('');
const ordenCompraId = ref('');
const numeroDocumento = ref('');
const fechaCompra = ref(hoyISO());
const lineas = ref([]);
const guardando = ref(false);
const cargandoOrden = ref(false);

const total = computed(() =>
  Math.round(
    lineas.value.reduce(
      (suma, l) => suma + (Number(l.cantidad) || 0) * (Number(l.precio_costo_unitario) || 0),
      0
    ) * 100
  ) / 100
);

/** Lo que la orden todavía espera de un medicamento, si viene de una orden. */
function pendienteDe(medicamentoId) {
  if (!ordenSeleccionada.value) return null;
  const linea = ordenSeleccionada.value.detalles.find(
    (d) => d.medicamento_id === Number(medicamentoId)
  );
  return linea ? linea.pendiente : null;
}

function lineaFueraDeOrden(linea) {
  return ordenSeleccionada.value && linea.medicamento_id && pendienteDe(linea.medicamento_id) === null;
}

function excedePendiente(linea) {
  const pendiente = pendienteDe(linea.medicamento_id);
  return pendiente !== null && Number(linea.cantidad) > pendiente;
}

function lineaVacia() {
  return {
    medicamento_id: '',
    codigo_lote: '',
    fecha_vencimiento: '',
    cantidad: 1,
    precio_costo_unitario: '',
  };
}

function agregarLinea() {
  lineas.value.push(lineaVacia());
}

function quitarLinea(indice) {
  lineas.value.splice(indice, 1);
}

function subtotal(linea) {
  return (Number(linea.cantidad) || 0) * (Number(linea.precio_costo_unitario) || 0);
}

async function cargarOrdenesDe(idProveedor) {
  ordenesPendientes.value = [];
  if (!idProveedor) return;
  try {
    ordenesPendientes.value = await apiOrdenesCompra.pendientesDe(idProveedor);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

/**
 * Trae el detalle de la orden y precarga una línea por cada medicamento que
 * todavía está pendiente, con la cantidad y el costo estimados ya puestos.
 * El usuario solo completa lote y vencimiento, que la orden no puede saber.
 */
async function precargarDesdeOrden(idOrden) {
  if (!idOrden) {
    ordenSeleccionada.value = null;
    return;
  }

  cargandoOrden.value = true;
  try {
    const orden = await apiOrdenesCompra.obtener(idOrden);
    ordenSeleccionada.value = orden;

    if (String(orden.proveedor_id) !== String(proveedorId.value)) {
      proveedorId.value = orden.proveedor_id;
      await cargarOrdenesDe(orden.proveedor_id);
    }

    const pendientes = orden.detalles.filter((d) => d.pendiente > 0);

    if (!pendientes.length) {
      notificaciones.aviso('Esa orden ya no tiene líneas pendientes de recibir');
      return;
    }

    lineas.value = pendientes.map((d) => ({
      medicamento_id: d.medicamento_id,
      codigo_lote: '',
      fecha_vencimiento: '',
      cantidad: d.pendiente,
      precio_costo_unitario: Number(d.precio_costo_estimado) || '',
    }));

    notificaciones.exito(
      `${pendientes.length} líneas cargadas desde la orden #${orden.id_orden_compra}`
    );
  } catch (error) {
    notificaciones.error(error.message);
    ordenSeleccionada.value = null;
  } finally {
    cargandoOrden.value = false;
  }
}

function validar() {
  if (!proveedorId.value) return 'Seleccione el proveedor.';
  if (!numeroDocumento.value.trim()) return 'Escriba el número de factura del proveedor.';
  if (!lineas.value.length) return 'Agregue al menos un producto.';

  for (const [i, l] of lineas.value.entries()) {
    const n = i + 1;
    if (!l.medicamento_id) return `Línea ${n}: seleccione el medicamento.`;
    if (!l.codigo_lote.trim()) return `Línea ${n}: escriba el código de lote.`;
    if (!l.fecha_vencimiento) return `Línea ${n}: indique la fecha de vencimiento.`;
    if (new Date(l.fecha_vencimiento) <= new Date()) return `Línea ${n}: el lote ya está vencido.`;
    if (!Number(l.cantidad) || Number(l.cantidad) < 1)
      return `Línea ${n}: la cantidad debe ser mayor a cero.`;
    if (l.precio_costo_unitario === '' || Number(l.precio_costo_unitario) < 0)
      return `Línea ${n}: escriba el costo unitario.`;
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
    const compra = await apiCompras.registrar({
      proveedor_id: Number(proveedorId.value),
      orden_compra_id: ordenCompraId.value ? Number(ordenCompraId.value) : null,
      numero_documento_proveedor: numeroDocumento.value.trim(),
      fecha_compra: fechaCompra.value,
      items: lineas.value.map((l) => ({
        medicamento_id: Number(l.medicamento_id),
        codigo_lote: l.codigo_lote.trim(),
        fecha_vencimiento: l.fecha_vencimiento,
        cantidad: Number(l.cantidad),
        precio_costo_unitario: Number(l.precio_costo_unitario),
      })),
    });

    notificaciones.exito(`Compra #${compra.id_compra} registrada. Inventario actualizado.`);
    router.push({ name: 'compras' });
  } catch (e) {
    notificaciones.error(e.message);
  } finally {
    guardando.value = false;
  }
}

// Al cambiar de proveedor se recargan sus órdenes pendientes
watch(proveedorId, async (nuevo, anterior) => {
  if (anterior !== undefined && nuevo !== anterior) {
    if (ordenSeleccionada.value && String(ordenSeleccionada.value.proveedor_id) !== String(nuevo)) {
      ordenCompraId.value = '';
      ordenSeleccionada.value = null;
    }
    await cargarOrdenesDe(nuevo);
  }
});

watch(ordenCompraId, (nuevo) => precargarDesdeOrden(nuevo));

onMounted(async () => {
  try {
    [proveedores.value, medicamentos.value] = await Promise.all([
      apiProveedores.todos(),
      apiMedicamentos.todos({ estado: true }),
    ]);
  } catch (error) {
    notificaciones.error(error.message);
  }

  // Se llegó aquí desde el botón «Recibir» de una orden
  const desdeOrden = route.query.orden;
  if (desdeOrden) {
    ordenCompraId.value = String(desdeOrden);
  } else {
    agregarLinea();
  }
});
</script>

<template>
  <div class="pila">
    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <div>
          <h2>Datos de la compra</h2>
          <p class="pequeno tenue mb-0">
            Al guardar, cada línea ingresa su lote al inventario y suma existencia.
          </p>
        </div>
      </header>

      <div class="tarjeta-cuerpo">
        <div class="rejilla-form">
          <div class="campo">
            <label for="proveedor">Proveedor <span style="color: var(--rojo)">*</span></label>
            <select id="proveedor" v-model="proveedorId" class="select">
              <option value="">Seleccione…</option>
              <option v-for="p in proveedores" :key="p.id_proveedor" :value="p.id_proveedor">
                {{ p.nombre_empresa }}
              </option>
            </select>
          </div>

          <div class="campo">
            <label for="orden">Orden de compra</label>
            <select id="orden" v-model="ordenCompraId" class="select" :disabled="!proveedorId">
              <option value="">Sin orden previa</option>
              <option
                v-for="o in ordenesPendientes"
                :key="o.id_orden_compra"
                :value="o.id_orden_compra"
              >
                Orden #{{ o.id_orden_compra }} · {{ o.detalles.length }} líneas
                {{ o.estado === 'PARCIAL' ? '· parcial' : '' }}
              </option>
            </select>
            <p v-if="proveedorId && !ordenesPendientes.length" class="pequeno tenue">
              Este proveedor no tiene órdenes pendientes.
            </p>
          </div>

          <div class="campo">
            <label for="documento">
              Factura del proveedor <span style="color: var(--rojo)">*</span>
            </label>
            <input id="documento" v-model="numeroDocumento" class="input" type="text" />
          </div>

          <div class="campo">
            <label for="fecha">Fecha de la compra</label>
            <input id="fecha" v-model="fechaCompra" class="input" type="date" />
          </div>
        </div>

        <div v-if="ordenSeleccionada" class="aviso-orden">
          Recibiendo contra la <strong>orden #{{ ordenSeleccionada.id_orden_compra }}</strong>.
          Quedan {{ ordenSeleccionada.resumen.unidades_pendientes }} unidades por recibir de
          {{ ordenSeleccionada.resumen.unidades_solicitadas }} solicitadas. Puede recibir menos de
          lo pedido: la orden quedará marcada como parcial.
        </div>
      </div>
    </section>

    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <h2>Productos recibidos</h2>
        <button class="btn btn-secundario" type="button" @click="agregarLinea">
          Agregar línea
        </button>
      </header>

      <p v-if="cargandoOrden" class="cargando">Cargando líneas de la orden…</p>

      <EstadoVacio
        v-else-if="!lineas.length"
        titulo="Sin líneas"
        mensaje="Agregue los medicamentos que llegaron con esta factura, o seleccione una orden para cargarlos."
      />

      <div v-else class="tabla-envoltura">
        <table class="tabla tabla-captura">
          <thead>
            <tr>
              <th style="min-width: 230px">Medicamento</th>
              <th style="min-width: 130px">Código de lote</th>
              <th style="min-width: 150px">Vence</th>
              <th class="num" style="width: 105px">Cantidad</th>
              <th class="num" style="width: 120px">Costo unitario</th>
              <th class="num">Subtotal</th>
              <th style="width: 1%"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(linea, i) in lineas" :key="i">
              <td>
                <select v-model="linea.medicamento_id" class="select">
                  <option value="">Seleccione…</option>
                  <option v-for="m in medicamentos" :key="m.id_medicamento" :value="m.id_medicamento">
                    {{ m.nombre_comercial }} — {{ m.concentracion }}
                  </option>
                </select>
                <span v-if="lineaFueraDeOrden(linea)" class="chip chip-ambar nota-linea">
                  No estaba en la orden
                </span>
              </td>
              <td><input v-model="linea.codigo_lote" class="input" type="text" /></td>
              <td><input v-model="linea.fecha_vencimiento" class="input" type="date" /></td>
              <td>
                <input
                  v-model="linea.cantidad"
                  class="input"
                  type="number"
                  min="1"
                  :class="{ 'input-error': excedePendiente(linea) }"
                />
                <span
                  v-if="pendienteDe(linea.medicamento_id) !== null"
                  class="nota-linea pequeno"
                  :class="excedePendiente(linea) ? 'exceso' : 'tenue'"
                >
                  pedido: {{ pendienteDe(linea.medicamento_id) }}
                </span>
              </td>
              <td>
                <input
                  v-model="linea.precio_costo_unitario"
                  class="input"
                  type="number"
                  step="0.01"
                  min="0"
                />
              </td>
              <td class="num mono">{{ quetzales(subtotal(linea)) }}</td>
              <td>
                <button
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="quitarLinea(i)"
                >
                  Quitar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <footer class="pie-compra">
        <div class="total">
          <span class="eyebrow">Total de la compra</span>
          <strong class="mono">{{ quetzales(total) }}</strong>
        </div>
        <div class="fila">
          <RouterLink
            :to="{ name: 'compras' }"
            class="btn btn-secundario"
            style="text-decoration: none"
          >
            Cancelar
          </RouterLink>
          <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardar">
            {{ guardando ? 'Guardando…' : 'Registrar compra' }}
          </button>
        </div>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.tabla-captura td { padding: 6px 8px; vertical-align: top; }
.tabla-captura .input,
.tabla-captura .select { padding: 6px 8px; font-size: 13px; }

.nota-linea {
  display: inline-block;
  margin-top: 4px;
  font-size: 11px;
}
.nota-linea.exceso { color: var(--rojo); }

.aviso-orden {
  margin-top: 4px;
  padding: 10px 13px;
  border-left: 3px solid var(--azul);
  border-radius: var(--radio-sm);
  background: var(--azul-suave);
  color: var(--azul);
  font-size: 13px;
}

.pie-compra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 18px;
  border-top: 1px solid var(--borde);
  background: var(--lienzo);
}
.total { display: flex; flex-direction: column; }
.total strong { font-size: 22px; font-weight: 600; }
</style>
