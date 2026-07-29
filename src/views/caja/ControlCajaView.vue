<script setup>
import { ref, reactive, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import { apiCaja, apiCajas } from '@/api/recursos';
import { useCajaStore } from '@/stores/caja';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fechaHora } from '@/api/formato';

const caja = useCajaStore();
const notificaciones = useNotificaciones();

const cajasDisponibles = ref([]);
const arqueo = ref(null);

// Movimientos manuales de la gaveta
const movimientos = ref([]);
const modalMovimiento = ref(false);
const guardandoMovimiento = ref(false);
const porAnularMovimiento = ref(null);
const formMovimiento = reactive({
  tipo_movimiento: 'RETIRO',
  concepto: '',
  monto: '',
  referencia: '',
});

// Corte X
const modalCorte = ref(false);
const corte = ref(null);
const descargandoCorte = ref(false);

const TIPOS_MOVIMIENTO = {
  RETIRO: { etiqueta: 'Retiro de efectivo', ayuda: 'Se llevó dinero a la caja fuerte o al banco', chip: 'chip-ambar' },
  GASTO: { etiqueta: 'Gasto', ayuda: 'Se pagó algo con dinero de la gaveta', chip: 'chip-rojo' },
  INGRESO: { etiqueta: 'Ingreso extra', ayuda: 'Entró dinero que no viene de una venta', chip: 'chip-verde' },
};
const historial = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(true);

const modalApertura = ref(false);
const modalCierre = ref(false);
const procesando = ref(false);

const cajaId = ref('');
const montoApertura = ref('0.00');
const montoContado = ref('');

async function cargarArqueo() {
  if (!caja.sesion) {
    arqueo.value = null;
    return;
  }
  try {
    arqueo.value = await apiCaja.arqueo(caja.sesion.id_control_caja);
    movimientos.value = await apiCaja.movimientos(caja.sesion.id_control_caja);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function cargarHistorial() {
  try {
    const respuesta = await apiCaja.listar({ pagina: pagina.value, limite: 10 });
    historial.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function abrir() {
  if (!cajaId.value) {
    notificaciones.error('Seleccione una caja');
    return;
  }
  procesando.value = true;
  try {
    await apiCaja.abrir({
      caja_id: Number(cajaId.value),
      monto_apertura: Number(montoApertura.value) || 0,
    });
    notificaciones.exito('Caja abierta');
    modalApertura.value = false;
    await caja.cargar();
    await Promise.all([cargarArqueo(), cargarHistorial()]);
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    procesando.value = false;
  }
}

async function abrirModalCierre() {
  await cargarArqueo();
  montoContado.value = arqueo.value ? String(arqueo.value.monto_esperado) : '';
  modalCierre.value = true;
}

async function cerrar() {
  procesando.value = true;
  try {
    const resultado = await apiCaja.cerrar(caja.sesion.id_control_caja, {
      monto_cierre_real: Number(montoContado.value),
    });
    const dif = Number(resultado.diferencia);
    if (dif === 0) notificaciones.exito('Caja cerrada sin diferencia');
    else if (dif > 0) notificaciones.aviso(`Caja cerrada con sobrante de ${quetzales(dif)}`);
    else notificaciones.aviso(`Caja cerrada con faltante de ${quetzales(Math.abs(dif))}`);

    modalCierre.value = false;
    caja.limpiar();
    arqueo.value = null;
    await cargarHistorial();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    procesando.value = false;
  }
}

function colorDiferencia(valor) {
  const n = Number(valor);
  if (!n) return 'chip-verde';
  return n > 0 ? 'chip-azul' : 'chip-rojo';
}

/* --------------------- Movimientos de caja --------------------- */

function abrirMovimiento(tipo = 'RETIRO') {
  Object.assign(formMovimiento, {
    tipo_movimiento: tipo,
    concepto: '',
    monto: '',
    referencia: '',
  });
  modalMovimiento.value = true;
}

async function guardarMovimiento() {
  if (!formMovimiento.concepto.trim()) {
    notificaciones.error('Escriba el concepto del movimiento');
    return;
  }
  const monto = Number(formMovimiento.monto);
  if (!monto || monto <= 0) {
    notificaciones.error('El monto debe ser mayor a cero');
    return;
  }

  guardandoMovimiento.value = true;
  try {
    await apiCaja.crearMovimiento({
      tipo_movimiento: formMovimiento.tipo_movimiento,
      concepto: formMovimiento.concepto.trim(),
      monto,
      referencia: formMovimiento.referencia || null,
    });
    notificaciones.exito('Movimiento registrado');
    modalMovimiento.value = false;
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardandoMovimiento.value = false;
  }
}

async function anularMovimiento() {
  const movimiento = porAnularMovimiento.value;
  porAnularMovimiento.value = null;
  try {
    await apiCaja.anularMovimiento(movimiento.id_movimiento_caja);
    notificaciones.exito('Movimiento anulado');
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  }
}

/* --------------------- Corte X --------------------- */

/**
 * El corte X es el arqueo del turno sin cerrar la caja. Se puede pedir las
 * veces que haga falta: no altera ningún dato.
 */
async function verCorteX() {
  try {
    corte.value = await apiCaja.corteX(caja.sesion.id_control_caja);
    modalCorte.value = true;
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function descargarCorte(formato) {
  descargandoCorte.value = true;
  try {
    const nombre = await apiExportar.descargar('corte', formato, {
      control_caja_id: caja.sesion.id_control_caja,
    });
    notificaciones.exito(`Descargado: ${nombre}`);
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    descargandoCorte.value = false;
  }
}

onMounted(async () => {
  await caja.cargar();
  try {
    cajasDisponibles.value = await apiCajas.todos({ estado_caja: true });
    cajaId.value = cajasDisponibles.value[0]?.id_caja || '';
  } catch (error) {
    notificaciones.error(error.message);
  }
  await Promise.all([cargarArqueo(), cargarHistorial()]);
  cargando.value = false;
});
</script>

<template>
  <div class="pila">
    <!-- Sesión actual -->
    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <div>
          <h2>Sesión de caja</h2>
          <p class="pequeno tenue mb-0">
            <template v-if="caja.abierta">
              {{ caja.nombreCaja }} · abierta el {{ fechaHora(caja.sesion.fecha_apertura) }}
            </template>
            <template v-else>No tiene ninguna caja abierta.</template>
          </p>
        </div>

        <button
          v-if="!caja.abierta"
          class="btn btn-primario"
          type="button"
          @click="modalApertura = true"
        >
          Abrir caja
        </button>
        <div v-else class="fila">
          <button class="btn btn-secundario" type="button" @click="verCorteX">Corte X</button>
          <button class="btn btn-secundario" type="button" @click="abrirMovimiento('RETIRO')">
            Movimiento
          </button>
          <button class="btn btn-primario" type="button" @click="abrirModalCierre">
            Cerrar caja
          </button>
        </div>
      </header>

      <div v-if="caja.abierta && arqueo" class="tarjeta-cuerpo">
        <div class="arqueo">
          <article>
            <p class="eyebrow">Fondo de apertura</p>
            <strong class="mono">{{ quetzales(arqueo.monto_apertura) }}</strong>
          </article>
          <article>
            <p class="eyebrow">Ventas de la sesión</p>
            <strong class="mono">{{ quetzales(arqueo.total_vendido) }}</strong>
            <span class="tenue pequeno">{{ arqueo.cantidad_ventas }} transacciones</span>
          </article>
          <article>
            <p class="eyebrow">Cobrado en efectivo</p>
            <strong class="mono">{{ quetzales(arqueo.total_efectivo) }}</strong>
          </article>
          <article v-if="arqueo.total_abonos > 0">
            <p class="eyebrow">Abonos de clientes</p>
            <strong class="mono">{{ quetzales(arqueo.total_abonos) }}</strong>
            <span class="tenue pequeno">{{ arqueo.cantidad_abonos }} cobros</span>
          </article>
          <article v-if="arqueo.retiros + arqueo.gastos > 0" class="resta">
            <p class="eyebrow">Retiros y gastos</p>
            <strong class="mono">− {{ quetzales(arqueo.retiros + arqueo.gastos) }}</strong>
            <span class="tenue pequeno">
              {{ quetzales(arqueo.retiros) }} retirado · {{ quetzales(arqueo.gastos) }} gastado
            </span>
          </article>
          <article v-if="arqueo.total_devoluciones > 0" class="resta">
            <p class="eyebrow">Devoluciones</p>
            <strong class="mono">− {{ quetzales(arqueo.total_devoluciones) }}</strong>
            <span class="tenue pequeno">{{ arqueo.cantidad_devoluciones }} documentos</span>
          </article>
          <article class="destacado">
            <p class="eyebrow">Debe haber en gaveta</p>
            <strong class="mono">{{ quetzales(arqueo.monto_esperado) }}</strong>
          </article>
        </div>

        <!-- Movimientos manuales del turno -->
        <div v-if="movimientos.length" class="movimientos">
          <div class="fila-entre">
            <p class="eyebrow mb-0">Movimientos de efectivo</p>
            <button class="btn-texto" type="button" @click="abrirMovimiento('INGRESO')">
              Registrar ingreso
            </button>
          </div>

          <table class="tabla">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Tipo</th>
                <th>Concepto</th>
                <th>Referencia</th>
                <th class="num">Monto</th>
                <th style="width: 1%"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in movimientos" :key="m.id_movimiento_caja" :class="{ anulado: m.anulado }">
                <td class="pequeno mono">{{ fechaHora(m.fecha_movimiento) }}</td>
                <td>
                  <span class="chip" :class="TIPOS_MOVIMIENTO[m.tipo_movimiento]?.chip">
                    {{ TIPOS_MOVIMIENTO[m.tipo_movimiento]?.etiqueta || m.tipo_movimiento }}
                  </span>
                </td>
                <td>{{ m.concepto }}</td>
                <td class="pequeno tenue mono">{{ m.referencia || '—' }}</td>
                <td
                  class="num mono"
                  :style="{ color: m.tipo_movimiento === 'INGRESO' ? 'var(--verde)' : 'var(--rojo)' }"
                >
                  {{ m.tipo_movimiento === 'INGRESO' ? '+' : '−' }} {{ quetzales(m.monto) }}
                </td>
                <td>
                  <button
                    v-if="!m.anulado"
                    class="btn-texto"
                    style="color: var(--rojo)"
                    type="button"
                    @click="porAnularMovimiento = m"
                  >
                    Anular
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="arqueo.por_metodo.length" class="metodos">
          <p class="eyebrow">Desglose por método de pago</p>
          <div v-for="m in arqueo.por_metodo" :key="m.metodo" class="renglon">
            <span>{{ m.metodo }}</span>
            <span class="mono">{{ quetzales(m.total) }}</span>
          </div>
        </div>
      </div>

      <div v-else-if="!caja.abierta && !cargando" class="vacio">
        <h3>Abra su caja para empezar el turno</h3>
        <p class="pequeno">
          Registre el fondo con el que inicia. Al cerrar se comparará con el efectivo contado.
        </p>
      </div>
    </section>

    <!-- Historial -->
    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <h2>Sesiones anteriores</h2>
      </header>

      <EstadoVacio
        v-if="!historial.length && !cargando"
        titulo="Sin sesiones registradas"
        mensaje="Las aperturas y cierres de caja aparecerán aquí."
      />

      <div v-else class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr>
              <th>Caja</th>
              <th>Usuario</th>
              <th>Apertura</th>
              <th>Cierre</th>
              <th class="num">Fondo</th>
              <th class="num">Esperado</th>
              <th class="num">Contado</th>
              <th class="num">Diferencia</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in historial" :key="s.id_control_caja">
              <td>{{ s.caja?.nombre_caja }}</td>
              <td class="pequeno">
                {{ s.usuario?.empleado?.nombre_empleado }}
                {{ s.usuario?.empleado?.apellido_empleado }}
              </td>
              <td class="pequeno">{{ fechaHora(s.fecha_apertura) }}</td>
              <td class="pequeno">{{ s.fecha_cierre ? fechaHora(s.fecha_cierre) : '—' }}</td>
              <td class="num mono">{{ quetzales(s.monto_apertura) }}</td>
              <td class="num mono">
                {{ s.monto_cierre_calculado != null ? quetzales(s.monto_cierre_calculado) : '—' }}
              </td>
              <td class="num mono">
                {{ s.monto_cierre_real != null ? quetzales(s.monto_cierre_real) : '—' }}
              </td>
              <td class="num">
                <span v-if="s.diferencia != null" class="chip" :class="colorDiferencia(s.diferencia)">
                  {{ quetzales(s.diferencia) }}
                </span>
                <template v-else>—</template>
              </td>
              <td>
                <span class="chip" :class="s.estado === 'ABIERTA' ? 'chip-verde' : 'chip-gris'">
                  {{ s.estado === 'ABIERTA' ? 'Abierta' : 'Cerrada' }}
                </span>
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
            cargarHistorial();
          }
        "
      />
    </section>
  </div>

  <!-- Apertura -->
  <ModalBase v-if="modalApertura" titulo="Abrir caja" ancho="400px" @cerrar="modalApertura = false">
    <div class="campo">
      <label for="caja">Caja</label>
      <select id="caja" v-model="cajaId" class="select">
        <option v-for="c in cajasDisponibles" :key="c.id_caja" :value="c.id_caja">
          {{ c.nombre_caja }}
        </option>
      </select>
    </div>

    <div class="campo mb-0">
      <label for="fondo">Fondo de apertura (Q)</label>
      <input id="fondo" v-model="montoApertura" class="input" type="number" step="0.01" min="0" />
      <p class="pequeno tenue">Efectivo con el que inicia el turno.</p>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalApertura = false">
        Cancelar
      </button>
      <button class="btn btn-primario" type="button" :disabled="procesando" @click="abrir">
        {{ procesando ? 'Abriendo…' : 'Abrir caja' }}
      </button>
    </template>
  </ModalBase>

  <!-- Cierre -->
  <ModalBase v-if="modalCierre" titulo="Cerrar caja" ancho="420px" @cerrar="modalCierre = false">
    <div v-if="arqueo" class="resumen">
      <div class="renglon">
        <span class="tenue">Fondo de apertura</span>
        <span class="mono">{{ quetzales(arqueo.monto_apertura) }}</span>
      </div>
      <div class="renglon">
        <span class="tenue">Cobrado en efectivo</span>
        <span class="mono">{{ quetzales(arqueo.total_efectivo) }}</span>
      </div>
      <div class="renglon total">
        <span>Debe haber</span>
        <span class="mono">{{ quetzales(arqueo.monto_esperado) }}</span>
      </div>
    </div>

    <div class="campo" style="margin-top: 16px">
      <label for="contado">Efectivo contado (Q)</label>
      <input id="contado" v-model="montoContado" class="input" type="number" step="0.01" min="0" />
      <p class="pequeno tenue">Cuente la gaveta y escriba el total real.</p>
    </div>

    <p
      v-if="arqueo && montoContado !== ''"
      class="diferencia"
      :class="{
        sobrante: Number(montoContado) - arqueo.monto_esperado > 0,
        faltante: Number(montoContado) - arqueo.monto_esperado < 0,
      }"
    >
      <template v-if="Number(montoContado) - arqueo.monto_esperado === 0">
        El conteo cuadra con lo esperado.
      </template>
      <template v-else-if="Number(montoContado) - arqueo.monto_esperado > 0">
        Sobrante de {{ quetzales(Number(montoContado) - arqueo.monto_esperado) }}.
      </template>
      <template v-else>
        Faltante de {{ quetzales(Math.abs(Number(montoContado) - arqueo.monto_esperado)) }}.
      </template>
    </p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalCierre = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="procesando" @click="cerrar">
        {{ procesando ? 'Cerrando…' : 'Cerrar caja' }}
      </button>
    </template>
  </ModalBase>

  <!-- Movimiento de caja -->
  <ModalBase
    v-if="modalMovimiento"
    titulo="Movimiento de efectivo"
    subtitulo="Todo lo que entra o sale de la gaveta sin ser una venta debe quedar registrado."
    ancho="450px"
    @cerrar="modalMovimiento = false"
  >
    <div class="campo">
      <label for="tipo-mov">Tipo de movimiento</label>
      <select id="tipo-mov" v-model="formMovimiento.tipo_movimiento" class="select">
        <option v-for="(t, clave) in TIPOS_MOVIMIENTO" :key="clave" :value="clave">
          {{ t.etiqueta }}
        </option>
      </select>
      <p class="pequeno tenue">
        {{ TIPOS_MOVIMIENTO[formMovimiento.tipo_movimiento]?.ayuda }}
      </p>
    </div>

    <div class="campo">
      <label for="concepto">Concepto</label>
      <input
        id="concepto"
        v-model="formMovimiento.concepto"
        class="input"
        type="text"
        placeholder="Depósito al banco"
      />
    </div>

    <div class="campo">
      <label for="monto-mov">Monto (Q)</label>
      <input
        id="monto-mov"
        v-model="formMovimiento.monto"
        class="input"
        type="number"
        step="0.01"
        min="0.01"
      />
    </div>

    <div class="campo mb-0">
      <label for="ref-mov">Referencia</label>
      <input
        id="ref-mov"
        v-model="formMovimiento.referencia"
        class="input"
        type="text"
        placeholder="Número de boleta o factura"
      />
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalMovimiento = false">
        Cancelar
      </button>
      <button
        class="btn btn-primario"
        type="button"
        :disabled="guardandoMovimiento"
        @click="guardarMovimiento"
      >
        {{ guardandoMovimiento ? 'Registrando…' : 'Registrar' }}
      </button>
    </template>
  </ModalBase>

  <!-- Corte X -->
  <ModalBase
    v-if="modalCorte && corte"
    titulo="Corte X"
    subtitulo="Arqueo parcial del turno. La caja sigue abierta."
    ancho="480px"
    @cerrar="modalCorte = false"
  >
    <div class="corte">
      <div class="renglon">
        <span>Fondo de apertura</span>
        <span class="mono">{{ quetzales(corte.monto_apertura) }}</span>
      </div>
      <div class="renglon">
        <span>Ventas en efectivo <small>({{ corte.cantidad_ventas }})</small></span>
        <span class="mono">{{ quetzales(corte.total_efectivo) }}</span>
      </div>
      <div v-if="corte.total_abonos > 0" class="renglon">
        <span>Abonos de clientes <small>({{ corte.cantidad_abonos }})</small></span>
        <span class="mono">{{ quetzales(corte.total_abonos) }}</span>
      </div>
      <div v-if="corte.ingresos > 0" class="renglon">
        <span>Otros ingresos</span>
        <span class="mono">{{ quetzales(corte.ingresos) }}</span>
      </div>
      <div v-if="corte.retiros > 0" class="renglon resta">
        <span>Retiros</span>
        <span class="mono">− {{ quetzales(corte.retiros) }}</span>
      </div>
      <div v-if="corte.gastos > 0" class="renglon resta">
        <span>Gastos</span>
        <span class="mono">− {{ quetzales(corte.gastos) }}</span>
      </div>
      <div v-if="corte.total_devoluciones > 0" class="renglon resta">
        <span>Devoluciones <small>({{ corte.cantidad_devoluciones }})</small></span>
        <span class="mono">− {{ quetzales(corte.total_devoluciones) }}</span>
      </div>

      <div class="renglon total">
        <span>Efectivo esperado</span>
        <span class="mono">{{ quetzales(corte.monto_esperado) }}</span>
      </div>
    </div>

    <div v-if="corte.por_metodo.length" class="metodos">
      <p class="eyebrow">Cobrado por método</p>
      <div v-for="m in corte.por_metodo" :key="m.metodo" class="renglon">
        <span>{{ m.metodo }}</span>
        <span class="mono">{{ quetzales(m.total) }}</span>
      </div>
    </div>

    <p class="pie-corte pequeno tenue">
      Generado el {{ fechaHora(corte.generado_en) }} por {{ corte.generado_por }}
    </p>

    <template #pie>
      <button
        class="btn btn-secundario"
        type="button"
        :disabled="descargandoCorte"
        @click="descargarCorte('pdf')"
      >
        {{ descargandoCorte ? 'Generando…' : 'Descargar PDF' }}
      </button>
      <button class="btn btn-primario" type="button" @click="modalCorte = false">Cerrar</button>
    </template>
  </ModalBase>

  <ConfirmacionDialogo
    v-if="porAnularMovimiento"
    titulo="Anular movimiento"
    :mensaje="`Se anulará el movimiento «${porAnularMovimiento.concepto}» por ${quetzales(porAnularMovimiento.monto)}. El arqueo se recalcula al instante.`"
    texto-confirmar="Anular"
    peligro
    @confirmar="anularMovimiento"
    @cancelar="porAnularMovimiento = null"
  />
</template>

<style scoped>
.arqueo {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 14px;
}
.arqueo article {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 16px;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
}
.arqueo article.destacado {
  border-color: var(--verde);
  background: var(--verde-suave);
}
.arqueo strong { font-size: 20px; font-weight: 600; }
.arqueo p { margin: 0; }

.metodos {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--borde-fuerte);
  max-width: 320px;
}
.metodos .eyebrow { margin: 0 0 6px; }

.renglon {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 3px 0;
  font-size: 13.5px;
}
.renglon.total {
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--borde-fuerte);
  font-weight: 600;
  font-size: 15px;
}

.resumen {
  padding: 12px 14px;
  border-radius: var(--radio);
  background: var(--lienzo);
}

.diferencia {
  margin: 0;
  padding: 9px 12px;
  border-radius: var(--radio);
  background: var(--verde-suave);
  color: var(--verde-oscuro);
  font-size: 13px;
}
.diferencia.sobrante { background: var(--azul-suave); color: var(--azul); }
.diferencia.faltante { background: var(--rojo-suave); color: var(--rojo); }

.arqueo article.resta strong { color: var(--rojo); }

.movimientos {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--borde);
}
.movimientos .fila-entre { margin-bottom: 8px; }
.movimientos .tabla { font-size: 13px; }
.movimientos tr.anulado td { opacity: 0.5; text-decoration: line-through; }

.corte .renglon {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 0;
  border-bottom: 1px dotted var(--borde);
  font-size: 13.5px;
}
.corte .renglon:last-child { border-bottom: none; }
.corte .renglon small { color: var(--tinta-tenue); }
.corte .renglon.resta { color: var(--rojo); }
.corte .renglon.total {
  margin-top: 6px;
  padding-top: 11px;
  border-top: 1px solid var(--borde-fuerte);
  border-bottom: none;
  font-weight: 600;
  font-size: 16px;
}

.pie-corte {
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--borde);
  text-align: center;
}
</style>