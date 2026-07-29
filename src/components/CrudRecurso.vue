<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import ConfirmacionDialogo from '@/components/ui/ConfirmacionDialogo.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha, fechaHora, numero } from '@/api/formato';

/**
 * Pantalla de mantenimiento reutilizable.
 * Recibe la definición de columnas y campos, y arma la tabla, el
 * formulario, la búsqueda y la paginación.
 */
const props = defineProps({
  // Objeto con listar/crear/actualizar/eliminar (de api/recursos.js)
  api: { type: Object, required: true },
  // Nombre singular del registro, p. ej. "Cliente"
  singular: { type: String, required: true },
  // Llave primaria del recurso
  pk: { type: String, required: true },
  // [{ campo, etiqueta, formato?, clase?, render? }]
  columnas: { type: Array, required: true },
  // [{ campo, etiqueta, tipo, requerido?, opciones?, ancho?, paso?, ayuda? }]
  campos: { type: Array, required: true },
  // Texto del placeholder del buscador
  textoBusqueda: { type: String, default: 'Buscar…' },
  // Permisos
  puedeEditar: { type: Boolean, default: true },
  // Etiqueta del botón de borrado ("Eliminar" o "Desactivar")
  textoEliminar: { type: String, default: 'Eliminar' },
});

const notificaciones = useNotificaciones();

const registros = ref([]);
const meta = ref(null);
const cargando = ref(false);
const busqueda = ref('');
const pagina = ref(1);

const modalAbierto = ref(false);
const editando = ref(null);
const guardando = ref(false);
const formulario = reactive({});
const errores = reactive({});

const porConfirmar = ref(null);

const formateadores = { quetzales, fecha, fechaHora, numero };

const tituloModal = computed(() =>
  editando.value ? `Editar ${props.singular.toLowerCase()}` : `Nuevo ${props.singular.toLowerCase()}`
);

function valorMostrado(registro, columna) {
  if (columna.render) return columna.render(registro);

  const valor = columna.campo
    .split('.')
    .reduce((obj, clave) => (obj == null ? null : obj[clave]), registro);

  if (valor === null || valor === undefined || valor === '') return '—';
  if (columna.formato && formateadores[columna.formato]) {
    return formateadores[columna.formato](valor);
  }
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  return valor;
}

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await props.api.listar({
      pagina: pagina.value,
      limite: 10,
      buscar: busqueda.value || undefined,
    });
    registros.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

let temporizador;
watch(busqueda, () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    pagina.value = 1;
    cargar();
  }, 350);
});

function limpiarFormulario() {
  Object.keys(formulario).forEach((k) => delete formulario[k]);
  Object.keys(errores).forEach((k) => delete errores[k]);
  props.campos.forEach((c) => {
    formulario[c.campo] = c.tipo === 'checkbox' ? Boolean(c.porDefecto) : c.porDefecto ?? '';
  });
}

function abrirNuevo() {
  editando.value = null;
  limpiarFormulario();
  modalAbierto.value = true;
}

function abrirEdicion(registro) {
  editando.value = registro;
  limpiarFormulario();
  props.campos.forEach((c) => {
    const valor = registro[c.campo];
    if (c.tipo === 'checkbox') formulario[c.campo] = Boolean(valor);
    else if (c.tipo === 'fecha' && valor) formulario[c.campo] = String(valor).slice(0, 10);
    else if (c.tipo === 'fecha-hora' && valor) formulario[c.campo] = String(valor).slice(0, 16);
    else formulario[c.campo] = valor ?? '';
  });
  modalAbierto.value = true;
}

function validar() {
  Object.keys(errores).forEach((k) => delete errores[k]);
  let valido = true;

  props.campos.forEach((c) => {
    if (c.requerido && c.tipo !== 'checkbox') {
      const valor = formulario[c.campo];
      if (valor === '' || valor === null || valor === undefined) {
        errores[c.campo] = `${c.etiqueta} es obligatorio`;
        valido = false;
      }
    }
  });

  return valido;
}

async function guardar() {
  if (!validar()) return;

  guardando.value = true;
  try {
    const datos = {};
    props.campos.forEach((c) => {
      let valor = formulario[c.campo];
      if (valor === '' && !c.requerido) valor = null;
      if ((c.tipo === 'numero' || c.tipo === 'decimal') && valor !== null && valor !== '') {
        valor = Number(valor);
      }
      if (c.soloAlCrear && editando.value) return;
      if (c.tipo === 'password' && !valor) return;
      datos[c.campo] = valor;
    });

    if (editando.value) {
      await props.api.actualizar(editando.value[props.pk], datos);
      notificaciones.exito(`${props.singular} actualizado`);
    } else {
      await props.api.crear(datos);
      notificaciones.exito(`${props.singular} creado`);
    }

    modalAbierto.value = false;
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardando.value = false;
  }
}

async function eliminar() {
  const registro = porConfirmar.value;
  porConfirmar.value = null;
  try {
    await props.api.eliminar(registro[props.pk]);
    notificaciones.exito(`${props.singular} ${props.textoEliminar.toLowerCase()}`);
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function cambiarPagina(nueva) {
  pagina.value = nueva;
  cargar();
}

onMounted(cargar);
defineExpose({ cargar });
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <input
        v-model="busqueda"
        class="input"
        style="max-width: 300px"
        type="search"
        :placeholder="textoBusqueda"
      />
      <button v-if="puedeEditar" class="btn btn-primario" type="button" @click="abrirNuevo">
        Nuevo {{ singular.toLowerCase() }}
      </button>
    </header>

    <p v-if="cargando" class="cargando">Cargando…</p>

    <EstadoVacio
      v-else-if="!registros.length"
      :titulo="busqueda ? 'Sin coincidencias' : `Aún no hay ${singular.toLowerCase()}s`"
      :mensaje="
        busqueda
          ? 'Pruebe con otro término de búsqueda.'
          : `Cree el primer registro con el botón «Nuevo ${singular.toLowerCase()}».`
      "
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th v-for="col in columnas" :key="col.campo" :class="col.clase">
              {{ col.etiqueta }}
            </th>
            <th v-if="puedeEditar" style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="registro in registros" :key="registro[pk]">
            <td v-for="col in columnas" :key="col.campo" :class="col.clase">
              <span v-if="col.chip" class="chip" :class="col.chip(registro)">
                {{ valorMostrado(registro, col) }}
              </span>
              <template v-else>{{ valorMostrado(registro, col) }}</template>
            </td>
            <td v-if="puedeEditar">
              <div class="acciones">
                <button class="btn-texto" type="button" @click="abrirEdicion(registro)">
                  Editar
                </button>
                <button
                  class="btn-texto"
                  style="color: var(--rojo)"
                  type="button"
                  @click="porConfirmar = registro"
                >
                  {{ textoEliminar }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PaginacionBarra v-if="meta" :meta="meta" @cambiar="cambiarPagina" />
  </section>

  <ModalBase v-if="modalAbierto" :titulo="tituloModal" @cerrar="modalAbierto = false">
    <div class="rejilla-form">
      <div
        v-for="campo in campos"
        :key="campo.campo"
        class="campo"
        :class="{ 'ancho-total': campo.ancho === 'total' }"
      >
        <label :for="`campo-${campo.campo}`">
          {{ campo.etiqueta }}
          <span v-if="campo.requerido" style="color: var(--rojo)">*</span>
        </label>

        <select
          v-if="campo.tipo === 'select'"
          :id="`campo-${campo.campo}`"
          v-model="formulario[campo.campo]"
          class="select"
          :class="{ 'input-error': errores[campo.campo] }"
        >
          <option value="">Seleccione…</option>
          <option v-for="o in campo.opciones" :key="o.valor" :value="o.valor">
            {{ o.etiqueta }}
          </option>
        </select>

        <label v-else-if="campo.tipo === 'checkbox'" class="interruptor">
          <input v-model="formulario[campo.campo]" type="checkbox" />
          <span class="pequeno">{{ campo.ayuda || 'Activado' }}</span>
        </label>

        <textarea
          v-else-if="campo.tipo === 'textarea'"
          :id="`campo-${campo.campo}`"
          v-model="formulario[campo.campo]"
          class="textarea"
        ></textarea>

        <input
          v-else
          :id="`campo-${campo.campo}`"
          v-model="formulario[campo.campo]"
          class="input"
          :class="{ 'input-error': errores[campo.campo] }"
          :type="
            campo.tipo === 'numero' || campo.tipo === 'decimal'
              ? 'number'
              : campo.tipo === 'fecha'
                ? 'date'
                : campo.tipo === 'fecha-hora'
                  ? 'datetime-local'
                  : campo.tipo === 'password'
                    ? 'password'
                    : 'text'
          "
          :step="campo.tipo === 'decimal' ? '0.01' : campo.paso"
          :placeholder="campo.placeholder"
        />

        <p v-if="errores[campo.campo]" class="campo-error">{{ errores[campo.campo] }}</p>
        <p v-else-if="campo.ayuda && campo.tipo !== 'checkbox'" class="pequeno tenue">
          {{ campo.ayuda }}
        </p>
      </div>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalAbierto = false">
        Cancelar
      </button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardar">
        {{ guardando ? 'Guardando…' : 'Guardar' }}
      </button>
    </template>
  </ModalBase>

  <ConfirmacionDialogo
    v-if="porConfirmar"
    :titulo="`${textoEliminar} ${singular.toLowerCase()}`"
    :mensaje="`Esta acción afectará el registro seleccionado. ¿Desea continuar?`"
    :texto-confirmar="textoEliminar"
    peligro
    @confirmar="eliminar"
    @cancelar="porConfirmar = null"
  />
</template>

<style scoped>
.interruptor {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 8px 0;
  color: var(--tinta);
  cursor: pointer;
}
.interruptor input { width: 16px; height: 16px; accent-color: var(--verde); }
</style>
