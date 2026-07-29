<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import BotonExportar from '@/components/ui/BotonExportar.vue';
import { apiCredito, apiMetodosPago } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha, fechaHora } from '@/api/formato';

const notificaciones = useNotificaciones();

const cuentas = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const filtro = ref('pendientes');
const resumen = ref(null);
const metodosPago = ref([]);

const detalle = ref(null);
const modalAbono = ref(false);
const cuentaAbono = ref(null);
const guardando = ref(false);

const formAbono = reactive({ monto: '', metodo_pago_id: '', observaciones: '' });

const saldoRestante = computed(() => {
  if (!cuentaAbono.value) return 0;
  return Math.round((Number(cuentaAbono.value.saldo_pendiente) - (Number(formAbono.monto) || 0)) * 100) / 100;
});

const ESTADOS = {
  PENDIENTE: 'chip-ambar',
  PARCIAL: 'chip-azul',
  PAGADA: 'chip-verde',
  ANULADA: 'chip-gris',
};

async function cargar() {
  cargando.value = true;
  try {
    const params = { pagina: pagina.value, limite: 12 };
    if (filtro.value === 'pendientes') params.pendientes = true;
    else if (filtro.value === 'vencidas') params.vencidas = true;
    else if (filtro.value !== 'todas') params.estado = filtro.value;

    const [respuesta, res] = await Promise.all([apiCredito.porCobrar(params), apiCredito.resumen()]);
    cuentas.value = respuesta.datos;
    meta.value = respuesta.meta;
    resumen.value = res;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

async function verDetalle(cuenta) {
  try {
    detalle.value = await apiCredito.obtenerPorCobrar(cuenta.id_cuenta_cobrar);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function abrirAbono(cuenta) {
  cuentaAbono.value = cuenta;
  Object.assign(formAbono, {
    monto: Number(cuenta.saldo_pendiente).toFixed(2),
    metodo_pago_id: metodosPago.value[0]?.id_metodo_pago || '',
    observaciones: '',
  });
  modalAbono.value = true;
}

async function guardarAbono() {
  const monto = Number(formAbono.monto);
  if (!monto || monto <= 0) {
    notificaciones.error('Escriba el monto del abono');
    return;
  }
  if (monto > Number(cuentaAbono.value.saldo_pendiente) + 0.001) {
    notificaciones.error('El abono supera el saldo pendiente');
    return;
  }

  guardando.value = true;
  try {
    await apiCredito.abonarPorCobrar(cuentaAbono.value.id_cuenta_cobrar, {
      monto,
      metodo_pago_id: Number(formAbono.metodo_pago_id),
      observaciones: formAbono.observaciones || null,
    });
    notificaciones.exito(
      saldoRestante.value <= 0 ? 'Cuenta saldada' : `Abono registrado. Saldo: ${quetzales(saldoRestante.value)}`
    );
    modalAbono.value = false;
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
  <div class="pila">
    <div v-if="resumen" class="indicadores">
      <article class="tarjeta indicador">
        <p class="eyebrow">Por cobrar</p>
        <strong class="mono">{{ quetzales(resumen.por_cobrar.saldo) }}</strong>
        <span class="tenue pequeno">{{ resumen.por_cobrar.cuentas }} cuentas abiertas</span>
      </article>
      <article class="tarjeta indicador" :class="{ critico: resumen.por_cobrar_vencido.cuentas > 0 }">
        <p class="eyebrow">Vencido</p>
        <strong class="mono">{{ quetzales(resumen.por_cobrar_vencido.saldo) }}</strong>
        <span class="tenue pequeno">{{ resumen.por_cobrar_vencido.cuentas }} cuentas en atraso</span>
      </article>
      <article class="tarjeta indicador azul">
        <p class="eyebrow">Por pagar a proveedores</p>
        <strong class="mono">{{ quetzales(resumen.por_pagar.saldo) }}</strong>
        <span class="tenue pequeno">{{ resumen.por_pagar.cuentas }} cuentas</span>
      </article>
    </div>

    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <select v-model="filtro" class="select" style="width: 200px" @change="cargar">
          <option value="pendientes">Con saldo pendiente</option>
          <option value="vencidas">Solo vencidas</option>
          <option value="PAGADA">Pagadas</option>
          <option value="todas">Todas</option>
        </select>
        <BotonExportar reporte="cartera" />
      </header>

      <p v-if="cargando" class="cargando">Cargando cartera…</p>

      <EstadoVacio
        v-else-if="!cuentas.length"
        titulo="Sin cuentas por cobrar"
        mensaje="Las ventas al crédito abren una cuenta automáticamente."
      />

      <div v-else class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr>
              <th>Cliente</th>
              <th class="num">Venta</th>
              <th>Emisión</th>
              <th>Vence</th>
              <th class="num">Atraso</th>
              <th class="num">Monto</th>
              <th class="num">Saldo</th>
              <th>Estado</th>
              <th style="width: 1%"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in cuentas" :key="c.id_cuenta_cobrar">
              <td>
                {{ c.cliente?.nombre_cliente }}
                <span class="tenue pequeno mono">{{ c.cliente?.nit_cliente }}</span>
              </td>
              <td class="num mono">#{{ c.venta_id }}</td>
              <td class="pequeno">{{ fecha(c.fecha_emision) }}</td>
              <td class="pequeno">{{ fecha(c.fecha_vencimiento) }}</td>
              <td class="num">
                <span v-if="c.dias_atraso > 0" class="chip chip-rojo">{{ c.dias_atraso }} d</span>
                <span v-else class="tenue">—</span>
              </td>
              <td class="num mono">{{ quetzales(c.monto_total) }}</td>
              <td class="num mono">
                <strong>{{ quetzales(c.saldo_pendiente) }}</strong>
              </td>
              <td><span class="chip" :class="ESTADOS[c.estado]">{{ c.estado }}</span></td>
              <td>
                <div class="acciones">
                  <button class="btn-texto" type="button" @click="verDetalle(c)">Ver</button>
                  <button
                    v-if="['PENDIENTE', 'PARCIAL'].includes(c.estado)"
                    class="btn-texto"
                    type="button"
                    @click="abrirAbono(c)"
                  >
                    Abonar
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginacionBarra v-if="meta" :meta="meta" @cambiar="(n) => { pagina = n; cargar(); }" />
    </section>
  </div>

  <!-- Abono -->
  <ModalBase
    v-if="modalAbono"
    titulo="Registrar abono"
    :subtitulo="`${cuentaAbono.cliente?.nombre_cliente} · venta #${cuentaAbono.venta_id}`"
    ancho="420px"
    @cerrar="modalAbono = false"
  >
    <div class="saldo-actual">
      <span class="tenue">Saldo pendiente</span>
      <strong class="mono">{{ quetzales(cuentaAbono.saldo_pendiente) }}</strong>
    </div>

    <div class="campo">
      <label for="monto">Monto del abono (Q)</label>
      <input id="monto" v-model="formAbono.monto" class="input" type="number" step="0.01" min="0.01" />
    </div>

    <div class="campo">
      <label for="metodo">Método de pago</label>
      <select id="metodo" v-model="formAbono.metodo_pago_id" class="select">
        <option v-for="m in metodosPago" :key="m.id_metodo_pago" :value="m.id_metodo_pago">
          {{ m.nombre_metodo_pago }}
        </option>
      </select>
      <p class="pequeno tenue">Los abonos en efectivo requieren caja abierta.</p>
    </div>

    <div class="campo mb-0">
      <label for="obs">Observaciones</label>
      <input id="obs" v-model="formAbono.observaciones" class="input" type="text" />
    </div>

    <p class="restante" :class="{ saldado: saldoRestante <= 0 }">
      <template v-if="saldoRestante <= 0">La cuenta quedará saldada.</template>
      <template v-else>Quedará un saldo de {{ quetzales(saldoRestante) }}.</template>
    </p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalAbono = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="guardando" @click="guardarAbono">
        {{ guardando ? 'Registrando…' : 'Registrar abono' }}
      </button>
    </template>
  </ModalBase>

  <!-- Detalle con historial -->
  <ModalBase
    v-if="detalle"
    :titulo="`Cuenta #${detalle.id_cuenta_cobrar}`"
    :subtitulo="`${detalle.cliente?.nombre_cliente} · venta #${detalle.venta_id}`"
    ancho="640px"
    @cerrar="detalle = null"
  >
    <div class="resumen-cuenta">
      <div>
        <p class="eyebrow">Monto original</p>
        <strong class="mono">{{ quetzales(detalle.monto_total) }}</strong>
      </div>
      <div>
        <p class="eyebrow">Saldo pendiente</p>
        <strong class="mono">{{ quetzales(detalle.saldo_pendiente) }}</strong>
      </div>
      <div>
        <p class="eyebrow">Vence</p>
        <strong>{{ fecha(detalle.fecha_vencimiento) }}</strong>
      </div>
    </div>

    <p class="eyebrow" style="margin-top: 18px">Historial de abonos</p>

    <table v-if="detalle.abonos?.length" class="tabla">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Método</th>
          <th>Recibió</th>
          <th class="num">Monto</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="a in detalle.abonos" :key="a.id_abono_cobrar">
          <td class="pequeno">{{ fechaHora(a.fecha_abono) }}</td>
          <td>{{ a.metodoPago?.nombre_metodo_pago }}</td>
          <td class="pequeno tenue">
            {{ a.usuario?.empleado?.nombre_empleado }} {{ a.usuario?.empleado?.apellido_empleado }}
          </td>
          <td class="num mono">{{ quetzales(a.monto) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="tenue pequeno">Todavía no hay abonos registrados.</p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>
</template>

<style scoped>
.indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
}
.indicador {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 16px 18px;
  border-left: 3px solid var(--verde);
}
.indicador strong { font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
.indicador.critico { border-left-color: var(--rojo); }
.indicador.azul { border-left-color: var(--azul); }

.tabla td span { display: block; }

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

.restante {
  margin: 14px 0 0;
  padding: 9px 12px;
  border-radius: var(--radio);
  background: var(--ambar-suave);
  color: var(--ambar);
  font-size: 13px;
}
.restante.saldado { background: var(--verde-suave); color: var(--verde-oscuro); }

.resumen-cuenta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.resumen-cuenta p { margin: 0 0 3px; }
.resumen-cuenta strong { font-size: 17px; }
</style>
