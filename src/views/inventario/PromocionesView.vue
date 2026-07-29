<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import { apiPromociones, apiMedicamentos } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { fecha, quetzales } from '@/api/formato';

const notificaciones = useNotificaciones();

const promociones = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const medicamentos = ref([]);

const modalAbierto = ref(false);
const editando = ref(null);
const guardando = ref(false);
const filtroMedicamento = ref('');

const formulario = reactive({
  nombre_promocion: '',
  tipo_promocion: 'PORCENTAJE',
  valor_promocion: '',
  fecha_inicio: '',
  fecha_fin: '',
  estado_promocion: true,
  medicamentos: [],
});

const medicamentosFiltrados = computed(() => {
  const termino = filtroMedicamento.value.toLowerCase();
  if (!termino) return medicamentos.value;
  return medicamentos.value.filter(
    (m) =>
      m.nombre_comercial.toLowerCase().includes(termino) ||
      m.nombre_generico.toLowerCase().includes(termino)
  );
});

function vigente(promocion) {
  const ahora = new Date();
  return (
    promocion.estado_promocion &&
    new Date(promocion.fecha_inicio) <= ahora &&
    new Date(promocion.fecha_fin) >= ahora
  );
}

function valorLegible(promocion) {
  return promocion.tipo_promocion === 'PORCENTAJE'
    ? `${Number(promocion.valor_promocion)} %`
    : quetzales(promocion.valor_promocion);
}

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiPromociones.listar({ pagina: pagina.value, limite: 10 });
    promociones.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function abrirNueva() {
  editando.value = null;
  Object.assign(formulario, {
    nombre_promocion: '',
    tipo_promocion: 'PORCENTAJE',
    valor_promocion: '',
    fecha_inicio: '',
    fecha_fin: '',
    estado_promocion: true,
    medicamentos: [],
  });
  filtroMedicamento.value = '';
  modalAbierto.value = true;
}

function abrirEdicion(promocion) {
  editando.value = promocion;
  Object.assign(formulario, {
    nombre_promocion: promocion.nombre_promocion,
    tipo_promocion: promocion.tipo_promocion,
    valor_promocion: promocion.valor_promocion,
    fecha_inicio: String(promocion.fecha_inicio).slice(0, 16),
    fecha_fin: String(promocion.fecha_fin).slice(0, 16),
    estado_promocion: promocion.estado_promocion,
    medicamentos: (promocion.medicamentos || []).map((m) => m.id_medicamento),
  });
  filtroMedicamento.value = '';
  modalAbierto.value = true;
}

function alternar(id) {
  const posicion = formulario.medicamentos.indexOf(id);
  if (posicion === -1) formulario.medicamentos.push(id);
  else formulario.medicamentos.splice(posicion, 1);
}

async function guardar() {
  if (!formulario.nombre_promocion || !formulario.valor_promocion) {
    notificaciones.error('Complete el nombre y el valor de la promoción');
    return;
  }
  if (!formulario.medicamentos.length) {
    notificaciones.error('Seleccione al menos un medicamento');
    return;
  }

  guardando.value = true;
  try {
    const datos = { ...formulario, valor_promocion: Number(formulario.valor_promocion) };
    if (editando.value) {
      await apiPromociones.actualizar(editando.value.id_promocion, datos);
      notificaciones.exito('Promoción actualizada');
    } else {
      await apiPromociones.crear(datos);
      notificaciones.exito('Promoción creada');
    }
    modalAbierto.value = false;
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardando.value = false;
  }
}

async function desactivar(promocion) {
  try {
    await apiPromociones.eliminar(promocion.id_promocion);
    notificaciones.exito('Promoción desactivada');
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
      <div>
        <h2>Promociones</h2>
        <p class="pequeno tenue mb-0">
          El punto de venta aplica automáticamente la promoción vigente de cada medicamento.
        </p>
      </div>
      <button class="btn btn-primario" type="button" @click="abrirNueva">Nueva promoción</button>
    </header>

    <p v-if="cargando" class="cargando">Cargando…</p>

    <EstadoVacio
      v-else-if="!promociones.length"
      titulo="Aún no hay promociones"
      mensaje="Cree una para aplicar descuentos automáticos en el punto de venta."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th>Promoción</th>
            <th>Tipo</th>
            <th class="num">Valor</th>
            <th>Desde</th>
            <th>Hasta</th>
            <th class="num">Medicamentos</th>
            <th>Estado</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in promociones" :key="p.id_promocion">
            <td>{{ p.nombre_promocion }}</td>
            <td>{{ p.tipo_promocion === 'PORCENTAJE' ? 'Porcentaje' : 'Monto fijo' }}</td>
            <td class="num mono">{{ valorLegible(p) }}</td>
            <td>{{ fecha(p.fecha_inicio) }}</td>
            <td>{{ fecha(p.fecha_fin) }}</td>
            <td class="num mono">{{ (p.medicamentos || []).length }}</td>
            <td>
              <span class="chip" :class="vigente(p) ? 'chip-verde' : 'chip-gris'">
                {{ vigente(p) ? 'Vigente' : 'Inactiva' }}
              </span>
            </td>
            <td>
              <div class="acciones">
                <button class="btn-texto" type="button" @click="abrirEdicion(p)">Editar</button>
                <button
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="desactivar(p)"
                >
                  Desactivar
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

  <ModalBase
    v-if="modalAbierto"
    :titulo="editando ? 'Editar promoción' : 'Nueva promoción'"
    ancho="680px"
    @cerrar="modalAbierto = false"
  >
    <div class="rejilla-form">
      <div class="campo ancho-total">
        <label for="nombre">Nombre <span style="color: var(--rojo)">*</span></label>
        <input id="nombre" v-model="formulario.nombre_promocion" class="input" type="text" />
      </div>

      <div class="campo">
        <label for="tipo">Tipo de descuento</label>
        <select id="tipo" v-model="formulario.tipo_promocion" class="select">
          <option value="PORCENTAJE">Porcentaje sobre el precio</option>
          <option value="MONTO_FIJO">Monto fijo por unidad</option>
        </select>
      </div>

      <div class="campo">
        <label for="valor">
          {{ formulario.tipo_promocion === 'PORCENTAJE' ? 'Porcentaje (%)' : 'Monto (Q)' }}
          <span style="color: var(--rojo)">*</span>
        </label>
        <input id="valor" v-model="formulario.valor_promocion" class="input" type="number" step="0.01" />
      </div>

      <div class="campo">
        <label for="inicio">Inicia</label>
        <input id="inicio" v-model="formulario.fecha_inicio" class="input" type="datetime-local" />
      </div>

      <div class="campo">
        <label for="fin">Termina</label>
        <input id="fin" v-model="formulario.fecha_fin" class="input" type="datetime-local" />
      </div>
    </div>

    <div class="campo">
      <label>Medicamentos incluidos ({{ formulario.medicamentos.length }})</label>
      <input
        v-model="filtroMedicamento"
        class="input"
        type="search"
        placeholder="Filtrar medicamentos…"
      />
      <div class="seleccion">
        <label v-for="m in medicamentosFiltrados" :key="m.id_medicamento" class="opcion">
          <input
            type="checkbox"
            :checked="formulario.medicamentos.includes(m.id_medicamento)"
            @change="alternar(m.id_medicamento)"
          />
          <span>
            {{ m.nombre_comercial }}
            <span class="tenue pequeno">{{ m.nombre_generico }} · {{ m.concentracion }}</span>
          </span>
          <span class="mono pequeno">{{ quetzales(m.precio_venta) }}</span>
        </label>
      </div>
    </div>

    <label class="interruptor">
      <input v-model="formulario.estado_promocion" type="checkbox" />
      <span class="pequeno">Promoción activa</span>
    </label>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalAbierto = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardar">
        {{ guardando ? 'Guardando…' : 'Guardar' }}
      </button>
    </template>
  </ModalBase>
</template>

<style scoped>
.seleccion {
  max-height: 240px;
  margin-top: 8px;
  padding: 4px;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  overflow-y: auto;
}

.opcion {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: var(--radio-sm);
  cursor: pointer;
  font-size: 13.5px;
}
.opcion:hover { background: var(--lienzo); }
.opcion input { width: 15px; height: 15px; accent-color: var(--verde); }
.opcion span span { display: block; }

.interruptor {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.interruptor input { width: 16px; height: 16px; accent-color: var(--verde); }
</style>
