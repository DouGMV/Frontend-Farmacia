<script setup>
import { ref, reactive, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiCredito, apiMetodosPago } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha, fechaHora } from '@/api/formato';

const notificaciones = useNotificaciones();

const cuentas = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const filtro = ref('pendientes');
const metodosPago = ref([]);

const detalle = ref(null);
const modalPago = ref(false);
const cuentaPago = ref(null);
const guardando = ref(false);

const formPago = reactive({ monto: '', metodo_pago_id: '', referencia: '', observaciones: '' });

const ESTADOS = {
  PENDIENTE: 'chip-ambar',
  PARCIAL: 'chip-azul',
  PAGADA: 'chip-verde',
  ANULADA: 'chip-gris',
};

function vencida(cuenta) {
  return (
    ['PENDIENTE', 'PARCIAL'].includes(cuenta.estado) &&
    new Date(`${cuenta.fecha_vencimiento}T23:59:59`) < new Date()
  );
}

async function cargar() {
  cargando.value = true;
  try {
    const params = { pagina: pagina.value, limite: 12 };
    if (filtro.value === 'pendientes') params.pendientes = true;
    else if (filtro.value !== 'todas') params.estado = filtro.value;

    const respuesta = await apiCredito.porPagar(params);
    cuentas.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

async function verDetalle(cuenta) {
  try {
    detalle.value = await apiCredito.obtenerPorPagar(cuenta.id_cuenta_pagar);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function abrirPago(cuenta) {
  cuentaPago.value = cuenta;
  Object.assign(formPago, {
    monto: Number(cuenta.saldo_pendiente).toFixed(2),
    metodo_pago_id: metodosPago.value[0]?.id_metodo_pago || '',
    referencia: '',
    observaciones: '',
  });
  modalPago.value = true;
}

async function guardarPago() {
  const monto = Number(formPago.monto);
  if (!monto || monto <= 0) {
    notificaciones.error('Escriba el monto del pago');
    return;
  }

  guardando.value = true;
  try {
    await apiCredito.abonarPorPagar(cuentaPago.value.id_cuenta_pagar, {
      monto,
      metodo_pago_id: Number(formPago.metodo_pago_id),
      referencia: formPago.referencia || null,
      observaciones: formPago.observaciones || null,
    });
    notificaciones.exito('Pago registrado');
    modalPago.value = false;
    cargar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    guardando.value = false;
  }
}

onMounted(async () => {
  cargar();
  try {
    metodosPago.value = await apiMetodosPago.todos();
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <div>
        <h2>Cuentas por pagar</h2>
        <p class="pequeno tenue mb-0">Compras al crédito pendientes de liquidar con el proveedor.</p>
      </div>
      <select v-model="filtro" class="select" style="width: 180px" @change="cargar">
        <option value="pendientes">Con saldo</option>
        <option value="PAGADA">Pagadas</option>
        <option value="todas">Todas</option>
      </select>
    </header>

    <p v-if="cargando" class="cargando">Cargando cuentas…</p>

    <EstadoVacio
      v-else-if="!cuentas.length"
      titulo="Sin cuentas por pagar"
      mensaje="Las compras registradas al crédito abren una cuenta automáticamente."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th>Proveedor</th>
            <th class="num">Compra</th>
            <th>Emisión</th>
            <th>Vence</th>
            <th class="num">Monto</th>
            <th class="num">Saldo</th>
            <th>Estado</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in cuentas" :key="c.id_cuenta_pagar">
            <td>{{ c.proveedor?.nombre_empresa }}</td>
            <td class="num mono">#{{ c.compra_id }}</td>
            <td class="pequeno">{{ fecha(c.fecha_emision) }}</td>
            <td class="pequeno">
              <span v-if="vencida(c)" class="chip chip-rojo">{{ fecha(c.fecha_vencimiento) }}</span>
              <template v-else>{{ fecha(c.fecha_vencimiento) }}</template>
            </td>
            <td class="num mono">{{ quetzales(c.monto_total) }}</td>
            <td class="num mono"><strong>{{ quetzales(c.saldo_pendiente) }}</strong></td>
            <td><span class="chip" :class="ESTADOS[c.estado]">{{ c.estado }}</span></td>
            <td>
              <div class="acciones">
                <button class="btn-texto" type="button" @click="verDetalle(c)">Ver</button>
                <button
                  v-if="['PENDIENTE', 'PARCIAL'].includes(c.estado)"
                  class="btn-texto"
                  type="button"
                  @click="abrirPago(c)"
                >
                  Pagar
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <PaginacionBarra v-if="meta" :meta="meta" @cambiar="(n) => { pagina = n; cargar(); }" />
  </section>

  <ModalBase
    v-if="modalPago"
    titulo="Registrar pago a proveedor"
    :subtitulo="`${cuentaPago.proveedor?.nombre_empresa} · compra #${cuentaPago.compra_id}`"
    ancho="420px"
    @cerrar="modalPago = false"
  >
    <div class="saldo-actual">
      <span class="tenue">Saldo pendiente</span>
      <strong class="mono">{{ quetzales(cuentaPago.saldo_pendiente) }}</strong>
    </div>

    <div class="campo">
      <label for="monto">Monto (Q)</label>
      <input id="monto" v-model="formPago.monto" class="input" type="number" step="0.01" min="0.01" />
    </div>

    <div class="campo">
      <label for="metodo">Método de pago</label>
      <select id="metodo" v-model="formPago.metodo_pago_id" class="select">
        <option v-for="m in metodosPago" :key="m.id_metodo_pago" :value="m.id_metodo_pago">
          {{ m.nombre_metodo_pago }}
        </option>
      </select>
    </div>

    <div class="campo mb-0">
      <label for="ref">Referencia</label>
      <input
        id="ref"
        v-model="formPago.referencia"
        class="input"
        type="text"
        placeholder="Número de cheque o transferencia"
      />
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalPago = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardarPago">
        {{ guardando ? 'Registrando…' : 'Registrar pago' }}
      </button>
    </template>
  </ModalBase>

  <ModalBase
    v-if="detalle"
    :titulo="`Cuenta #${detalle.id_cuenta_pagar}`"
    :subtitulo="`${detalle.proveedor?.nombre_empresa} · compra #${detalle.compra_id}`"
    ancho="620px"
    @cerrar="detalle = null"
  >
    <div class="resumen-cuenta">
      <div>
        <p class="eyebrow">Monto original</p>
        <strong class="mono">{{ quetzales(detalle.monto_total) }}</strong>
      </div>
      <div>
        <p class="eyebrow">Saldo</p>
        <strong class="mono">{{ quetzales(detalle.saldo_pendiente) }}</strong>
      </div>
      <div>
        <p class="eyebrow">Vence</p>
        <strong>{{ fecha(detalle.fecha_vencimiento) }}</strong>
      </div>
    </div>

    <p class="eyebrow" style="margin-top: 18px">Pagos realizados</p>

    <table v-if="detalle.abonos?.length" class="tabla">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Método</th>
          <th>Referencia</th>
          <th class="num">Monto</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="a in detalle.abonos" :key="a.id_abono_pagar">
          <td class="pequeno">{{ fechaHora(a.fecha_abono) }}</td>
          <td>{{ a.metodoPago?.nombre_metodo_pago }}</td>
          <td class="mono pequeno">{{ a.referencia || '—' }}</td>
          <td class="num mono">{{ quetzales(a.monto) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="tenue pequeno">Todavía no hay pagos registrados.</p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>
</template>

<style scoped>
.saldo-actual {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 11px 14px;
  margin-bottom: 16px;
  border-radius: var(--radio);
  background: var(--lienzo);
}
.saldo-actual strong { font-size: 20px; }

.resumen-cuenta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.resumen-cuenta p { margin: 0 0 3px; }
.resumen-cuenta strong { font-size: 17px; }
</style>
