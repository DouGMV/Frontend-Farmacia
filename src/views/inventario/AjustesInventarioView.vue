<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import ConfirmacionDialogo from '@/components/ui/ConfirmacionDialogo.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import BotonExportar from '@/components/ui/BotonExportar.vue';
import { apiAjustes, apiMedicamentos, apiInventario } from '@/api/recursos';
import { useAuthStore } from '@/stores/auth';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, numero, fechaHora, fecha } from '@/api/formato';

const auth = useAuthStore();
const notificaciones = useNotificaciones();

const ajustes = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const filtroTipo = ref('');

const medicamentos = ref([]);
const modalNuevo = ref(false);
const detalle = ref(null);
const porAnular = ref(null);
const porDarBaja = ref(false);
const guardando = ref(false);

const formulario = reactive({
  tipo_ajuste: 'MERMA',
  motivo: '',
  observaciones: '',
  items: [],
});

const TIPOS = {
  MERMA: { etiqueta: 'Merma', chip: 'chip-ambar' },
  DANIO: { etiqueta: 'Daño', chip: 'chip-ambar' },
  ROBO: { etiqueta: 'Robo', chip: 'chip-rojo' },
  VENCIMIENTO: { etiqueta: 'Vencimiento', chip: 'chip-rojo' },
  CONTEO_FISICO: { etiqueta: 'Conteo físico', chip: 'chip-azul' },
  DEVOLUCION_PROVEEDOR: { etiqueta: 'Devolución a proveedor', chip: 'chip-gris' },
  OTRO: { etiqueta: 'Otro', chip: 'chip-gris' },
};

const esConteo = computed(() => formulario.tipo_ajuste === 'CONTEO_FISICO');

/** Lotes disponibles de cada línea, cargados al elegir el medicamento. */
const lotesPorLinea = reactive({});

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiAjustes.listar({
      pagina: pagina.value,
      limite: 10,
      tipo_ajuste: filtroTipo.value || undefined,
    });
    ajustes.value = respuesta.datos;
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
    lote_id: '',
    cantidad: 1,
    stock_contado: 0,
    _stockActual: null,
  });
}

function quitarLinea(i) {
  formulario.items.splice(i, 1);
}

async function alElegirMedicamento(linea, indice) {
  linea.lote_id = '';
  linea._stockActual = null;
  if (!linea.medicamento_id) {
    lotesPorLinea[indice] = [];
    return;
  }
  try {
    lotesPorLinea[indice] = await apiInventario.lotesDisponibles(linea.medicamento_id);
    if (!lotesPorLinea[indice].length) {
      notificaciones.aviso('Ese medicamento no tiene lotes con existencia');
    }
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function alElegirLote(linea, indice) {
  const lote = (lotesPorLinea[indice] || []).find(
    (l) => String(l.id_lote) === String(linea.lote_id)
  );
  linea._stockActual = lote ? lote.stock_actual : null;
  if (esConteo.value && lote) linea.stock_contado = lote.stock_actual;
}

function diferenciaDe(linea) {
  if (linea._stockActual === null) return null;
  if (esConteo.value) return Number(linea.stock_contado) - linea._stockActual;
  return -Number(linea.cantidad || 0);
}

function abrirNuevo() {
  Object.assign(formulario, {
    tipo_ajuste: 'MERMA',
    motivo: '',
    observaciones: '',
    items: [],
  });
  Object.keys(lotesPorLinea).forEach((k) => delete lotesPorLinea[k]);
  agregarLinea();
  modalNuevo.value = true;
}

function validar() {
  if (!formulario.motivo.trim()) return 'Escriba el motivo del ajuste.';
  if (!formulario.items.length) return 'Agregue al menos un lote.';

  for (const [i, l] of formulario.items.entries()) {
    const n = i + 1;
    if (!l.lote_id) return `Línea ${n}: seleccione el lote.`;
    if (esConteo.value) {
      if (l.stock_contado === '' || Number(l.stock_contado) < 0)
        return `Línea ${n}: escriba el stock contado.`;
    } else {
      if (!Number(l.cantidad) || Number(l.cantidad) < 1)
        return `Línea ${n}: la cantidad debe ser mayor a cero.`;
      if (l._stockActual !== null && Number(l.cantidad) > l._stockActual)
        return `Línea ${n}: el lote solo tiene ${l._stockActual} unidades.`;
    }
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
    await apiAjustes.crear({
      tipo_ajuste: formulario.tipo_ajuste,
      motivo: formulario.motivo.trim(),
      observaciones: formulario.observaciones || null,
      items: formulario.items.map((l) =>
        esConteo.value
          ? { lote_id: Number(l.lote_id), stock_contado: Number(l.stock_contado) }
          : { lote_id: Number(l.lote_id), cantidad: Number(l.cantidad) }
      ),
    });
    notificaciones.exito('Ajuste registrado y existencias actualizadas');
    modalNuevo.value = false;
    cargar();
  } catch (e) {
    notificaciones.error(e.message);
  } finally {
    guardando.value = false;
  }
}

async function verDetalle(ajuste) {
  try {
    detalle.value = await apiAjustes.obtener(ajuste.id_ajuste_inventario);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function anular() {
  const ajuste = porAnular.value;
  porAnular.value = null;
  try {
    await apiAjustes.anular(ajuste.id_ajuste_inventario);
    notificaciones.exito('Ajuste anulado y existencias revertidas');
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function darBajaVencidos() {
  porDarBaja.value = false;
  try {
    const ajuste = await apiAjustes.bajaVencidos();
    notificaciones.exito(
      `Se dieron de baja ${Math.abs(ajuste.total_unidades)} unidades vencidas`
    );
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

onMounted(async () => {
  cargar();
  try {
    medicamentos.value = await apiMedicamentos.todos({ estado: true });
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <div class="fila">
        <select v-model="filtroTipo" class="select" style="width: 190px" @change="cargar">
          <option value="">Todos los tipos</option>
          <option v-for="(t, clave) in TIPOS" :key="clave" :value="clave">
            {{ t.etiqueta }}
          </option>
        </select>
      </div>
      <div class="fila">
        <BotonExportar reporte="ajustes" />
        <button class="btn btn-secundario" type="button" @click="porDarBaja = true">
          Dar de baja vencidos
        </button>
        <button class="btn btn-primario" type="button" @click="abrirNuevo">Nuevo ajuste</button>
      </div>
    </header>

    <p v-if="cargando" class="cargando">Cargando ajustes…</p>

    <EstadoVacio
      v-else-if="!ajustes.length"
      titulo="Aún no hay ajustes"
      mensaje="Registre aquí la merma, el daño y las bajas por vencimiento. Editar existencias a mano no deja rastro."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th class="num">Ajuste</th>
            <th>Fecha</th>
            <th>Tipo</th>
            <th>Motivo</th>
            <th>Responsable</th>
            <th class="num">Unidades</th>
            <th class="num">Valor</th>
            <th>Estado</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in ajustes" :key="a.id_ajuste_inventario" :class="{ anulado: a.estado === 'ANULADO' }">
            <td class="num mono">#{{ a.id_ajuste_inventario }}</td>
            <td class="pequeno">{{ fechaHora(a.fecha_ajuste) }}</td>
            <td>
              <span class="chip" :class="TIPOS[a.tipo_ajuste]?.chip">
                {{ TIPOS[a.tipo_ajuste]?.etiqueta || a.tipo_ajuste }}
              </span>
            </td>
            <td>{{ a.motivo }}</td>
            <td class="pequeno tenue">
              {{ a.usuario?.empleado?.nombre_empleado }} {{ a.usuario?.empleado?.apellido_empleado }}
            </td>
            <td class="num mono" :style="{ color: a.total_unidades < 0 ? 'var(--rojo)' : 'var(--verde)' }">
              {{ a.total_unidades > 0 ? '+' : '' }}{{ numero(a.total_unidades) }}
            </td>
            <td class="num mono">{{ quetzales(a.valor_estimado) }}</td>
            <td>
              <span class="chip" :class="a.estado === 'APLICADO' ? 'chip-verde' : 'chip-gris'">
                {{ a.estado === 'APLICADO' ? 'Aplicado' : 'Anulado' }}
              </span>
            </td>
            <td>
              <div class="acciones">
                <button class="btn-texto" type="button" @click="verDetalle(a)">Ver</button>
                <button
                  v-if="a.estado === 'APLICADO' && auth.esRol('ADMINISTRADOR')"
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="porAnular = a"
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
      @cambiar="(n) => { pagina = n; cargar(); }"
    />
  </section>

  <!-- Nuevo ajuste -->
  <ModalBase
    v-if="modalNuevo"
    titulo="Nuevo ajuste de inventario"
    subtitulo="Todo movimiento de existencia queda registrado con su motivo y responsable."
    ancho="820px"
    @cerrar="modalNuevo = false"
  >
    <div class="rejilla-form">
      <div class="campo">
        <label for="tipo">Tipo de ajuste <span style="color: var(--rojo)">*</span></label>
        <select id="tipo" v-model="formulario.tipo_ajuste" class="select">
          <option v-for="(t, clave) in TIPOS" :key="clave" :value="clave">{{ t.etiqueta }}</option>
        </select>
      </div>

      <div class="campo">
        <label for="motivo">Motivo <span style="color: var(--rojo)">*</span></label>
        <input
          id="motivo"
          v-model="formulario.motivo"
          class="input"
          type="text"
          placeholder="Frascos quebrados en bodega"
        />
      </div>

      <div class="campo ancho-total">
        <label for="obs">Observaciones</label>
        <textarea id="obs" v-model="formulario.observaciones" class="textarea"></textarea>
      </div>
    </div>

    <p v-if="esConteo" class="nota-conteo pequeno">
      En un conteo físico escriba <strong>cuántas unidades encontró</strong>. El sistema calcula la
      diferencia contra lo que decía el registro.
    </p>

    <div class="fila-entre" style="margin: 10px 0 8px">
      <p class="eyebrow mb-0">Lotes afectados</p>
      <button class="btn btn-secundario btn-sm" type="button" @click="agregarLinea">
        Agregar línea
      </button>
    </div>

    <div class="tabla-envoltura">
      <table class="tabla tabla-captura">
        <thead>
          <tr>
            <th style="min-width: 220px">Medicamento</th>
            <th style="min-width: 170px">Lote</th>
            <th class="num" style="width: 90px">Actual</th>
            <th class="num" style="width: 110px">
              {{ esConteo ? 'Contado' : 'Cantidad' }}
            </th>
            <th class="num" style="width: 100px">Diferencia</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(linea, i) in formulario.items" :key="i">
            <td>
              <select
                v-model="linea.medicamento_id"
                class="select"
                @change="alElegirMedicamento(linea, i)"
              >
                <option value="">Seleccione…</option>
                <option v-for="m in medicamentos" :key="m.id_medicamento" :value="m.id_medicamento">
                  {{ m.nombre_comercial }} — {{ m.concentracion }}
                </option>
              </select>
            </td>
            <td>
              <select v-model="linea.lote_id" class="select" @change="alElegirLote(linea, i)">
                <option value="">Seleccione…</option>
                <option
                  v-for="l in lotesPorLinea[i] || []"
                  :key="l.id_lote"
                  :value="l.id_lote"
                >
                  {{ l.codigo_lote }} · vence {{ fecha(l.fecha_vencimiento) }}
                </option>
              </select>
            </td>
            <td class="num mono">
              {{ linea._stockActual !== null ? linea._stockActual : '—' }}
            </td>
            <td>
              <input
                v-if="esConteo"
                v-model="linea.stock_contado"
                class="input"
                type="number"
                min="0"
              />
              <input v-else v-model="linea.cantidad" class="input" type="number" min="1" />
            </td>
            <td class="num mono">
              <span
                v-if="diferenciaDe(linea) !== null && diferenciaDe(linea) !== 0"
                class="chip"
                :class="diferenciaDe(linea) < 0 ? 'chip-rojo' : 'chip-verde'"
              >
                {{ diferenciaDe(linea) > 0 ? '+' : '' }}{{ diferenciaDe(linea) }}
              </span>
              <span v-else class="tenue">—</span>
            </td>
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

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalNuevo = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardar">
        {{ guardando ? 'Guardando…' : 'Registrar ajuste' }}
      </button>
    </template>
  </ModalBase>

  <!-- Detalle -->
  <ModalBase
    v-if="detalle"
    :titulo="`Ajuste #${detalle.id_ajuste_inventario}`"
    :subtitulo="`${TIPOS[detalle.tipo_ajuste]?.etiqueta} · ${fechaHora(detalle.fecha_ajuste)}`"
    ancho="720px"
    @cerrar="detalle = null"
  >
    <p class="motivo-detalle">{{ detalle.motivo }}</p>
    <p v-if="detalle.observaciones" class="tenue pequeno">{{ detalle.observaciones }}</p>

    <table class="tabla">
      <thead>
        <tr>
          <th>Medicamento</th>
          <th>Lote</th>
          <th class="num">Antes</th>
          <th class="num">Ajuste</th>
          <th class="num">Después</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id_detalle_ajuste">
          <td>{{ d.medicamento?.nombre_comercial }}</td>
          <td class="mono pequeno">{{ d.lote?.codigo_lote }}</td>
          <td class="num mono">{{ d.stock_anterior }}</td>
          <td class="num mono" :style="{ color: d.cantidad_ajuste < 0 ? 'var(--rojo)' : 'var(--verde)' }">
            {{ d.cantidad_ajuste > 0 ? '+' : '' }}{{ d.cantidad_ajuste }}
          </td>
          <td class="num mono">{{ d.stock_nuevo }}</td>
        </tr>
      </tbody>
    </table>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>

  <ConfirmacionDialogo
    v-if="porAnular"
    titulo="Anular ajuste"
    :mensaje="`Se revertirán las existencias del ajuste #${porAnular.id_ajuste_inventario}. El registro se conserva para auditoría.`"
    texto-confirmar="Anular"
    peligro
    @confirmar="anular"
    @cancelar="porAnular = null"
  />

  <ConfirmacionDialogo
    v-if="porDarBaja"
    titulo="Dar de baja lotes vencidos"
    mensaje="Se creará un ajuste que retira del inventario todos los lotes vencidos que aún tienen existencia. ¿Desea continuar?"
    texto-confirmar="Dar de baja"
    peligro
    @confirmar="darBajaVencidos"
    @cancelar="porDarBaja = false"
  />
</template>

<style scoped>
.tabla-captura td { padding: 6px 8px; }
.tabla-captura .input,
.tabla-captura .select { padding: 6px 8px; font-size: 13px; }

tr.anulado td { opacity: 0.55; }

.nota-conteo {
  margin: 4px 0 0;
  padding: 9px 12px;
  border-left: 3px solid var(--azul);
  border-radius: var(--radio-sm);
  background: var(--azul-suave);
  color: var(--azul);
}

.motivo-detalle {
  margin: 0 0 4px;
  font-weight: 500;
}
</style>
