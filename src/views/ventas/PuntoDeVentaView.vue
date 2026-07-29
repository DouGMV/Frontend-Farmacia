<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import ModalBase from '@/components/ui/ModalBase.vue';
import {
  apiMedicamentos,
  apiInventario,
  apiClientes,
  apiMetodosPago,
  apiVentas,
  apiPromociones,
} from '@/api/recursos';
import { useCajaStore } from '@/stores/caja';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha, diasDesdeHoy, fechaHora, hoyISO } from '@/api/formato';

const router = useRouter();
const caja = useCajaStore();
const notificaciones = useNotificaciones();

const IVA = 12;

/* --- Catálogos --- */
const medicamentos = ref([]);
const clientes = ref([]);
const metodosPago = ref([]);

/* --- Búsqueda --- */
const termino = ref('');
const resultados = computed(() => {
  const t = termino.value.trim().toLowerCase();
  if (!t) return [];
  return medicamentos.value
    .filter(
      (m) =>
        m.nombre_comercial.toLowerCase().includes(t) ||
        m.nombre_generico.toLowerCase().includes(t)
    )
    .slice(0, 8);
});

/* --- Selección de lote --- */
const medicamentoElegido = ref(null);
const lotesDisponibles = ref([]);
const cargandoLotes = ref(false);

/* --- Carrito --- */
const carrito = ref([]);
const clienteId = ref('');
const condicionPago = ref('CONTADO');
const estadoCredito = ref(null);

// Receta médica
const modalReceta = ref(false);
const receta = reactive({
  nombre_medico: '',
  colegiado_medico: '',
  fecha_receta: hoyISO(),
  nombre_paciente: '',
  diagnostico: '',
  observaciones: '',
});
const recetaCapturada = ref(false);

// Ventas suspendidas
const modalSuspendidas = ref(false);
const suspendidas = ref([]);
const modalGuardar = ref(false);
const referenciaSuspension = ref('');
const suspendidaOrigen = ref(null);
const tipoDocumento = ref('TICKET');
const serieFactura = ref('');
const numeroFactura = ref('');

/* --- Cobro --- */
const modalCobro = ref(false);
const metodoPagoId = ref('');
const montoRecibido = ref('');
const procesando = ref(false);
const ventaConfirmada = ref(null);

/** Líneas del carrito que exigen respaldo de receta. */
const requierenReceta = computed(() =>
  carrito.value.filter((l) => l.requiere_receta)
);

const total = computed(() =>
  Math.round(carrito.value.reduce((suma, l) => suma + l.subtotal, 0) * 100) / 100
);
const descuentoTotal = computed(() =>
  Math.round(carrito.value.reduce((suma, l) => suma + l.descuento, 0) * 100) / 100
);
const baseSinIva = computed(() => Math.round((total.value / (1 + IVA / 100)) * 100) / 100);
const impuestos = computed(() => Math.round((total.value - baseSinIva.value) * 100) / 100);
const unidades = computed(() => carrito.value.reduce((suma, l) => suma + l.cantidad, 0));

const cambio = computed(() => {
  const recibido = Number(montoRecibido.value) || 0;
  return Math.round((recibido - total.value) * 100) / 100;
});

const puedeCobrar = computed(
  () => carrito.value.length > 0 && clienteId.value && caja.abierta
);

/* --- Lógica de promociones (espejo de la del backend) --- */
function calcularDescuento(promocion, precio, cantidad) {
  if (!promocion) return 0;
  const bruto = precio * cantidad;
  if (promocion.tipo_promocion === 'PORCENTAJE') {
    return Math.round(bruto * (Number(promocion.valor_promocion) / 100) * 100) / 100;
  }
  return Math.round(Math.min(Number(promocion.valor_promocion) * cantidad, bruto) * 100) / 100;
}

function recalcular(linea) {
  linea.descuento = calcularDescuento(linea.promocion, linea.precio, linea.cantidad);
  linea.subtotal = Math.round((linea.precio * linea.cantidad - linea.descuento) * 100) / 100;
}

/* --- Acciones --- */
async function elegirMedicamento(medicamento) {
  medicamentoElegido.value = medicamento;
  termino.value = '';
  cargandoLotes.value = true;
  try {
    lotesDisponibles.value = await apiInventario.lotesDisponibles(medicamento.id_medicamento);
    if (!lotesDisponibles.value.length) {
      notificaciones.aviso(`${medicamento.nombre_comercial} no tiene existencia disponible`);
      medicamentoElegido.value = null;
    }
  } catch (error) {
    notificaciones.error(error.message);
    medicamentoElegido.value = null;
  } finally {
    cargandoLotes.value = false;
  }
}

async function agregar(lote) {
  const medicamento = medicamentoElegido.value;
  const existente = carrito.value.find((l) => l.lote_id === lote.id_lote);

  if (existente) {
    if (existente.cantidad + 1 > lote.stock_actual) {
      notificaciones.aviso(`Solo quedan ${lote.stock_actual} unidades en el lote ${lote.codigo_lote}`);
      return;
    }
    existente.cantidad += 1;
    recalcular(existente);
  } else {
    // El backend vuelve a calcular el descuento al guardar; esto es solo
    // para que el cajero vea el precio final antes de cobrar.
    let promocion = null;
    try {
      promocion = await apiPromociones.vigente(medicamento.id_medicamento);
    } catch {
      promocion = null;
    }

    const linea = {
      medicamento_id: medicamento.id_medicamento,
      lote_id: lote.id_lote,
      nombre: medicamento.nombre_comercial,
      detalle: `${medicamento.nombre_generico} · ${medicamento.concentracion}`,
      codigo_lote: lote.codigo_lote,
      fecha_vencimiento: lote.fecha_vencimiento,
      stock: lote.stock_actual,
      precio: Number(medicamento.precio_venta),
      cantidad: 1,
      promocion,
      descuento: 0,
      subtotal: 0,
    };
    recalcular(linea);
    carrito.value.push(linea);
  }

  medicamentoElegido.value = null;
  lotesDisponibles.value = [];
}

function cambiarCantidad(linea, delta) {
  const nueva = linea.cantidad + delta;
  if (nueva < 1) return;
  if (nueva > linea.stock) {
    notificaciones.aviso(`Solo quedan ${linea.stock} unidades en el lote ${linea.codigo_lote}`);
    return;
  }
  linea.cantidad = nueva;
  recalcular(linea);
}

function quitar(indice) {
  carrito.value.splice(indice, 1);
}

function vaciar() {
  carrito.value = [];
  tipoDocumento.value = 'TICKET';
  serieFactura.value = '';
  numeroFactura.value = '';
}

function abrirCobro() {
  if (!puedeCobrar.value) return;
  // En crédito el campo arranca en cero: el enganche es opcional
  montoRecibido.value = condicionPago.value === 'CREDITO' ? '0' : total.value.toFixed(2);
  modalCobro.value = true;
}

/* --------------------- Receta médica --------------------- */

function abrirReceta() {
  const cliente = clientes.value.find((c) => String(c.id_cliente) === String(clienteId.value));
  if (!receta.nombre_paciente && cliente) receta.nombre_paciente = cliente.nombre_cliente;
  modalReceta.value = true;
}

function guardarReceta() {
  if (!receta.nombre_medico.trim()) {
    notificaciones.error('Escriba el nombre del médico');
    return;
  }
  if (receta.colegiado_medico.trim().length < 3) {
    notificaciones.error('Escriba el número de colegiado del médico');
    return;
  }
  if (!receta.nombre_paciente.trim()) {
    notificaciones.error('Escriba el nombre del paciente');
    return;
  }
  recetaCapturada.value = true;
  modalReceta.value = false;
  notificaciones.exito('Receta registrada para esta venta');
}

function limpiarReceta() {
  Object.assign(receta, {
    nombre_medico: '',
    colegiado_medico: '',
    fecha_receta: hoyISO(),
    nombre_paciente: '',
    diagnostico: '',
    observaciones: '',
  });
  recetaCapturada.value = false;
}

/* --------------------- Crédito --------------------- */

/** Consulta el crédito disponible al elegir cliente o cambiar a crédito. */
async function revisarCredito() {
  estadoCredito.value = null;
  if (!clienteId.value || condicionPago.value !== 'CREDITO') return;

  try {
    estadoCredito.value = await apiCredito.estadoCliente(clienteId.value);
    if (estadoCredito.value.limite_credito <= 0) {
      notificaciones.aviso(
        `${estadoCredito.value.cliente.nombre_cliente} no tiene crédito autorizado`
      );
    }
  } catch (error) {
    notificaciones.error(error.message);
  }
}

/* --------------------- Ventas suspendidas --------------------- */

async function abrirSuspendidas() {
  try {
    suspendidas.value = await apiSuspendidas.listar();
    modalSuspendidas.value = true;
  } catch (error) {
    notificaciones.error(error.message);
  }
}

function abrirGuardarSuspension() {
  if (!carrito.value.length) {
    notificaciones.error('No hay nada que suspender');
    return;
  }
  const cliente = clientes.value.find((c) => String(c.id_cliente) === String(clienteId.value));
  referenciaSuspension.value = cliente ? cliente.nombre_cliente : '';
  modalGuardar.value = true;
}

async function suspenderVenta() {
  if (!referenciaSuspension.value.trim()) {
    notificaciones.error('Escriba una referencia para identificarla después');
    return;
  }

  procesando.value = true;
  try {
    await apiSuspendidas.suspender({
      cliente_id: clienteId.value ? Number(clienteId.value) : null,
      referencia: referenciaSuspension.value.trim(),
      items: carrito.value.map((l) => ({
        medicamento_id: l.medicamento_id,
        lote_id: l.lote_id,
        cantidad: l.cantidad,
        nombre: l.nombre,
        codigo_lote: l.codigo_lote,
        precio: l.precio,
        subtotal: l.subtotal,
        requiere_receta: l.requiere_receta,
      })),
    });

    notificaciones.exito('Venta suspendida. Puede retomarla cuando quiera.');
    modalGuardar.value = false;
    vaciar();
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    procesando.value = false;
  }
}

/**
 * Trae una venta suspendida al carrito. El servidor ya revalidó existencias
 * y precios: aquí solo se descartan las líneas que ya no se pueden vender.
 */
async function recuperarSuspendida(registro) {
  try {
    const resultado = await apiSuspendidas.recuperar(registro.id_venta_suspendida);

    const utilizables = resultado.items.filter((i) => i.disponible);
    if (!utilizables.length) {
      notificaciones.error('Ninguna línea de esa venta se puede vender ahora');
      return;
    }

    carrito.value = utilizables.map((i) => ({
      medicamento_id: i.medicamento_id,
      lote_id: i.lote_id,
      nombre: i.nombre,
      codigo_lote: i.codigo_lote,
      cantidad: i.cantidad,
      precio: i.precio_actual,
      subtotal: Math.round(i.precio_actual * i.cantidad * 100) / 100,
      requiere_receta: i.requiere_receta,
    }));

    if (registro.cliente_id) clienteId.value = registro.cliente_id;
    suspendidaOrigen.value = registro.id_venta_suspendida;
    modalSuspendidas.value = false;

    if (resultado.lineas_con_problema) {
      notificaciones.aviso(
        `Se descartaron ${resultado.lineas_con_problema} líneas sin existencia o vencidas`
      );
    }
    if (resultado.lineas_con_cambio_precio) {
      notificaciones.aviso(
        `${resultado.lineas_con_cambio_precio} productos cambiaron de precio; se usa el precio de hoy`
      );
    }
  } catch (error) {
    notificaciones.error(error.message);
  }
}

async function descartarSuspendida(registro) {
  try {
    await apiSuspendidas.descartar(registro.id_venta_suspendida);
    suspendidas.value = suspendidas.value.filter(
      (s) => s.id_venta_suspendida !== registro.id_venta_suspendida
    );
    notificaciones.exito('Venta suspendida descartada');
  } catch (error) {
    notificaciones.error(error.message);
  }
}

/* --------------------- Cobro --------------------- */

async function cobrar() {
  // Bloqueo por receta: el backend lo valida también, pero avisar aquí
  // evita que el cajero descubra el problema con el cliente enfrente.
  if (requierenReceta.value.length && !recetaCapturada.value) {
    notificaciones.error(
      `${requierenReceta.value.length} productos se venden solo con receta. Regístrela antes de cobrar.`
    );
    modalCobro.value = false;
    abrirReceta();
    return;
  }

  if (condicionPago.value === 'CONTADO' && Number(montoRecibido.value) < total.value) {
    notificaciones.error('El monto recibido no cubre el total');
    return;
  }

  if (condicionPago.value === 'CREDITO') {
    if (!estadoCredito.value) {
      notificaciones.error('No se pudo verificar el crédito del cliente');
      return;
    }
    if (total.value > estadoCredito.value.credito_disponible) {
      notificaciones.error(
        `El crédito disponible es ${quetzales(estadoCredito.value.credito_disponible)}`
      );
      return;
    }
  }

  procesando.value = true;
  try {
    const enganche = Number(montoRecibido.value) || 0;

    const resultado = await apiVentas.registrar({
      cliente_id: Number(clienteId.value),
      tipo_documento: tipoDocumento.value,
      condicion_pago: condicionPago.value,
      serie_factura: tipoDocumento.value === 'FACTURA' ? serieFactura.value : null,
      numero_factura: tipoDocumento.value === 'FACTURA' ? numeroFactura.value : null,
      receta: recetaCapturada.value ? { ...receta } : null,
      items: carrito.value.map((l) => ({
        medicamento_id: l.medicamento_id,
        lote_id: l.lote_id,
        cantidad: l.cantidad,
      })),
      pagos:
        condicionPago.value === 'CREDITO' && enganche <= 0
          ? []
          : [
              {
                metodo_pago_id: Number(metodoPagoId.value),
                monto_pagado: condicionPago.value === 'CREDITO' ? enganche : Number(montoRecibido.value),
              },
            ],
    });

    // Si venía de una venta suspendida, cerrarla
    if (suspendidaOrigen.value) {
      await apiSuspendidas.confirmar(suspendidaOrigen.value).catch(() => {});
      suspendidaOrigen.value = null;
    }

    ventaConfirmada.value = resultado;
    modalCobro.value = false;
    limpiarReceta();
    condicionPago.value = 'CONTADO';
    estadoCredito.value = null;
    vaciar();

    notificaciones.exito(
      resultado.saldo_credito > 0
        ? `Venta al crédito registrada. Saldo: ${quetzales(resultado.saldo_credito)}`
        : 'Venta registrada'
    );
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    procesando.value = false;
  }
}

function colorLote(lote) {
  const dias = diasDesdeHoy(lote.fecha_vencimiento);
  if (dias <= 30) return 'chip-rojo';
  if (dias <= 90) return 'chip-ambar';
  return 'chip-verde';
}

onMounted(async () => {
  try {
    const [meds, clis, metodos] = await Promise.all([
      apiMedicamentos.todos({ estado: true }),
      apiClientes.todos(),
      apiMetodosPago.todos(),
    ]);
    medicamentos.value = meds;
    clientes.value = clis;
    metodosPago.value = metodos;

    const consumidorFinal = clis.find((c) => c.nit_cliente === 'CF');
    clienteId.value = consumidorFinal ? consumidorFinal.id_cliente : clis[0]?.id_cliente || '';
    metodoPagoId.value = metodos[0]?.id_metodo_pago || '';
  } catch (error) {
    notificaciones.error(error.message);
  }
});

watch(tipoDocumento, (valor) => {
  if (valor === 'TICKET') {
    serieFactura.value = '';
    numeroFactura.value = '';
  }
});
</script>

<template>
  <div v-if="!caja.abierta" class="tarjeta">
    <div class="vacio">
      <h3>No tiene una caja abierta</h3>
      <p class="pequeno">Abra su caja para poder registrar ventas.</p>
      <RouterLink :to="{ name: 'caja' }" class="btn btn-primario" style="text-decoration: none">
        Ir a control de caja
      </RouterLink>
    </div>
  </div>

  <div v-else class="pos">
    <!-- Columna de búsqueda y selección -->
    <section class="pila">
      <div class="tarjeta">
        <div class="tarjeta-cuerpo">
          <div class="campo mb-0">
            <label for="buscar">Buscar medicamento</label>
            <input
              id="buscar"
              v-model="termino"
              class="input"
              type="search"
              placeholder="Escriba el nombre comercial o genérico…"
              autofocus
            />
          </div>

          <ul v-if="resultados.length" class="resultados">
            <li v-for="m in resultados" :key="m.id_medicamento">
              <button type="button" @click="elegirMedicamento(m)">
                <span>
                  <strong>{{ m.nombre_comercial }}</strong>
                  <span class="tenue pequeno">
                    {{ m.nombre_generico }} · {{ m.concentracion }} ·
                    {{ m.presentacion?.nombre_presentacion }}
                  </span>
                </span>
                <span class="fila">
                  <span v-if="m.requiere_receta" class="chip chip-ambar">Receta</span>
                  <span class="mono">{{ quetzales(m.precio_venta) }}</span>
                </span>
              </button>
            </li>
          </ul>

          <p v-else-if="termino" class="tenue pequeno" style="margin: 12px 0 0">
            Ningún medicamento coincide con «{{ termino }}».
          </p>
        </div>
      </div>

      <!-- Selección de lote (FEFO) -->
      <div v-if="medicamentoElegido" class="tarjeta">
        <header class="tarjeta-encabezado">
          <button class="btn btn-secundario btn-sm" type="button" @click="abrirSuspendidas">
            Ventas suspendidas
          </button>
          <div>
            <h2>{{ medicamentoElegido.nombre_comercial }}</h2>
            <p class="pequeno tenue mb-0">Elija el lote. El primero es el que vence antes.</p>
          </div>
          <button class="btn-texto" type="button" @click="medicamentoElegido = null">
            Cancelar
          </button>
        </header>

        <p v-if="cargandoLotes" class="cargando">Buscando lotes…</p>

        <div v-else class="tabla-envoltura">
          <table class="tabla">
            <thead>
              <tr>
                <th>Lote</th>
                <th>Vence</th>
                <th class="num">Existencia</th>
                <th style="width: 1%"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="lote in lotesDisponibles" :key="lote.id_lote">
                <td class="mono">{{ lote.codigo_lote }}</td>
                <td>
                  <span class="chip" :class="colorLote(lote)">
                    {{ fecha(lote.fecha_vencimiento) }}
                  </span>
                </td>
                <td class="num mono">{{ lote.stock_actual }}</td>
                <td>
                  <button class="btn btn-secundario btn-sm" type="button" @click="agregar(lote)">
                    Agregar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Tique -->
    <aside class="tique">
      <header class="tique-encabezado">
        <p class="eyebrow">Venta en curso</p>
        <span class="mono pequeno">{{ caja.nombreCaja }}</span>
      </header>

      <div class="tique-cliente">
        <div class="campo mb-0">
          <label for="cliente">Cliente</label>
          <select id="cliente" v-model="clienteId" class="select">
            <option v-for="c in clientes" :key="c.id_cliente" :value="c.id_cliente">
              {{ c.nombre_cliente }} — {{ c.nit_cliente }}
            </option>
          </select>
        </div>

        <div class="campo mb-0">
          <label for="documento">Documento</label>
          <select id="documento" v-model="tipoDocumento" class="select">
            <option value="TICKET">Tique</option>
            <option value="FACTURA">Factura</option>
          </select>
        </div>

        <template v-if="tipoDocumento === 'FACTURA'">
          <div class="campo mb-0">
            <label for="serie">Serie</label>
            <input id="serie" v-model="serieFactura" class="input" type="text" />
          </div>
          <div class="campo mb-0">
            <label for="numero">Número</label>
            <input id="numero" v-model="numeroFactura" class="input" type="text" />
          </div>
        </template>
      </div>

      <div class="tique-lineas">
        <p v-if="!carrito.length" class="tenue pequeno vacio-tique">
          Busque un medicamento y agréguelo para empezar.
        </p>

        <article v-for="(linea, i) in carrito" :key="linea.lote_id" class="linea">
          <div class="linea-titulo">
            <strong>{{ linea.nombre }}</strong>
            <button class="quitar" type="button" aria-label="Quitar" @click="quitar(i)">×</button>
          </div>
          <p class="tenue pequeno linea-detalle">
            {{ linea.detalle }} · lote <span class="mono">{{ linea.codigo_lote }}</span>
          </p>

          <div class="linea-monto">
            <div class="contador">
              <button type="button" @click="cambiarCantidad(linea, -1)">−</button>
              <span class="mono">{{ linea.cantidad }}</span>
              <button type="button" @click="cambiarCantidad(linea, 1)">+</button>
            </div>
            <span class="mono precio-unitario">× {{ quetzales(linea.precio) }}</span>
            <span class="mono importe">{{ quetzales(linea.subtotal) }}</span>
          </div>

          <p v-if="linea.promocion" class="promo pequeno">
            {{ linea.promocion.nombre_promocion }} · −{{ quetzales(linea.descuento) }}
          </p>
        </article>
      </div>

      <div class="tique-totales">
        <div class="renglon">
          <span class="tenue">Artículos</span>
          <span class="mono">{{ unidades }}</span>
        </div>
        <div v-if="descuentoTotal > 0" class="renglon">
          <span class="tenue">Descuentos</span>
          <span class="mono" style="color: var(--verde)">−{{ quetzales(descuentoTotal) }}</span>
        </div>
        <div class="renglon">
          <span class="tenue">Base imponible</span>
          <span class="mono">{{ quetzales(baseSinIva) }}</span>
        </div>
        <div class="renglon">
          <span class="tenue">IVA ({{ IVA }} %)</span>
          <span class="mono">{{ quetzales(impuestos) }}</span>
        </div>
        <div class="renglon total">
          <span>Total</span>
          <span class="mono">{{ quetzales(total) }}</span>
        </div>
      </div>

      <div v-if="requierenReceta.length" class="aviso-receta" :class="{ listo: recetaCapturada }">
        <div>
          <strong>{{ recetaCapturada ? 'Receta registrada' : 'Requiere receta médica' }}</strong>
          <span class="pequeno">
            {{
              recetaCapturada
                ? `${receta.nombre_medico} · colegiado ${receta.colegiado_medico}`
                : `${requierenReceta.length} producto(s) no se pueden vender sin receta`
            }}
          </span>
        </div>
        <button class="btn-texto" type="button" @click="abrirReceta">
          {{ recetaCapturada ? 'Editar' : 'Registrar' }}
        </button>
      </div>

      <div class="campo condicion">
        <label for="condicion">Condición de pago</label>
        <select id="condicion" v-model="condicionPago" class="select" @change="revisarCredito">
          <option value="CONTADO">Contado</option>
          <option value="CREDITO">Crédito</option>
        </select>
        <p
          v-if="condicionPago === 'CREDITO' && estadoCredito"
          class="pequeno"
          :class="estadoCredito.credito_disponible >= total ? 'tenue' : 'texto-rojo'"
        >
          Disponible <strong class="mono">{{ quetzales(estadoCredito.credito_disponible) }}</strong>
          de {{ quetzales(estadoCredito.limite_credito) }} · {{ estadoCredito.dias_credito }} días
        </p>
      </div>

      <div class="tique-acciones">
        <button
          class="btn btn-secundario"
          type="button"
          :disabled="!carrito.length"
          @click="vaciar"
        >
          Vaciar
        </button>
        <button
          class="btn btn-secundario"
          type="button"
          :disabled="!carrito.length"
          @click="abrirGuardarSuspension"
        >
          Suspender
        </button>
        <button
          class="btn btn-primario crecer"
          type="button"
          :disabled="!puedeCobrar"
          @click="abrirCobro"
        >
          Cobrar {{ quetzales(total) }}
        </button>
      </div>
    </aside>
  </div>

  <!-- Cobro -->
  <ModalBase v-if="modalCobro" titulo="Cobrar venta" ancho="420px" @cerrar="modalCobro = false">
    <div class="campo">
      <label for="metodo">Método de pago</label>
      <select id="metodo" v-model="metodoPagoId" class="select">
        <option v-for="m in metodosPago" :key="m.id_metodo_pago" :value="m.id_metodo_pago">
          {{ m.nombre_metodo_pago }}
        </option>
      </select>
    </div>

    <div class="campo">
      <label for="recibido">Monto recibido (Q)</label>
      <input id="recibido" v-model="montoRecibido" class="input" type="number" step="0.01" />
    </div>

    <div class="resumen-cobro">
      <div class="renglon">
        <span class="tenue">Total a pagar</span>
        <span class="mono">{{ quetzales(total) }}</span>
      </div>
      <div class="renglon total">
        <span>Cambio</span>
        <span class="mono" :style="{ color: cambio < 0 ? 'var(--rojo)' : 'var(--verde)' }">
          {{ quetzales(Math.max(cambio, 0)) }}
        </span>
      </div>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalCobro = false">Cancelar</button>
      <button
        class="btn btn-primario"
        type="button"
        :disabled="procesando || cambio < 0"
        @click="cobrar"
      >
        {{ procesando ? 'Registrando…' : 'Confirmar venta' }}
      </button>
    </template>
  </ModalBase>

  <!-- Confirmación -->
  <ModalBase
    v-if="ventaConfirmada"
    titulo="Venta registrada"
    ancho="400px"
    @cerrar="ventaConfirmada = null"
  >
    <p style="margin-top: 0">
      Venta <strong class="mono">#{{ ventaConfirmada.venta.id_venta }}</strong> por
      <strong class="mono">{{ quetzales(ventaConfirmada.venta.total) }}</strong>.
    </p>
    <p v-if="ventaConfirmada.cambio > 0" class="cambio-final">
      Entregue <strong class="mono">{{ quetzales(ventaConfirmada.cambio) }}</strong> de cambio.
    </p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="ventaConfirmada = null">
        Nueva venta
      </button>
      <button
        class="btn btn-primario"
        type="button"
        @click="router.push({ name: 'venta-detalle', params: { id: ventaConfirmada.venta.id_venta } })"
      >
        Ver comprobante
      </button>
    </template>
  </ModalBase>

  <!-- Receta médica -->
  <ModalBase
    v-if="modalReceta"
    titulo="Receta médica"
    subtitulo="Obligatoria para los medicamentos de venta controlada."
    ancho="520px"
    @cerrar="modalReceta = false"
  >
    <ul class="lista-controlados">
      <li v-for="(l, i) in requierenReceta" :key="i">
        {{ l.nombre }} <span class="tenue pequeno">× {{ l.cantidad }}</span>
      </li>
    </ul>

    <div class="rejilla-form">
      <div class="campo">
        <label for="medico">Médico que la extiende <span style="color: var(--rojo)">*</span></label>
        <input id="medico" v-model="receta.nombre_medico" class="input" type="text" />
      </div>
      <div class="campo">
        <label for="colegiado">Número de colegiado <span style="color: var(--rojo)">*</span></label>
        <input id="colegiado" v-model="receta.colegiado_medico" class="input mono" type="text" />
      </div>
      <div class="campo">
        <label for="paciente">Paciente <span style="color: var(--rojo)">*</span></label>
        <input id="paciente" v-model="receta.nombre_paciente" class="input" type="text" />
      </div>
      <div class="campo">
        <label for="fecha-receta">Fecha de la receta</label>
        <input id="fecha-receta" v-model="receta.fecha_receta" class="input" type="date" />
      </div>
      <div class="campo ancho-total">
        <label for="diagnostico">Diagnóstico</label>
        <input id="diagnostico" v-model="receta.diagnostico" class="input" type="text" />
      </div>
      <div class="campo ancho-total">
        <label for="obs-receta">Observaciones</label>
        <textarea id="obs-receta" v-model="receta.observaciones" class="textarea"></textarea>
      </div>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalReceta = false">Cancelar</button>
      <button class="btn btn-primario" type="button" @click="guardarReceta">Guardar receta</button>
    </template>
  </ModalBase>

  <!-- Suspender venta -->
  <ModalBase
    v-if="modalGuardar"
    titulo="Suspender venta"
    subtitulo="El carrito queda guardado. No se aparta existencia: se revisa de nuevo al retomarla."
    ancho="420px"
    @cerrar="modalGuardar = false"
  >
    <div class="campo mb-0">
      <label for="referencia">Referencia</label>
      <input
        id="referencia"
        v-model="referenciaSuspension"
        class="input"
        type="text"
        placeholder="Señora del abrigo azul"
        @keyup.enter="suspenderVenta"
      />
      <p class="pequeno tenue">Algo que le ayude a reconocerla cuando el cliente vuelva.</p>
    </div>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalGuardar = false">Cancelar</button>
      <button class="btn btn-primario" type="button" :disabled="procesando" @click="suspenderVenta">
        {{ procesando ? 'Guardando…' : 'Suspender' }}
      </button>
    </template>
  </ModalBase>

  <!-- Recuperar venta suspendida -->
  <ModalBase
    v-if="modalSuspendidas"
    titulo="Ventas suspendidas"
    ancho="620px"
    @cerrar="modalSuspendidas = false"
  >
    <p v-if="!suspendidas.length" class="tenue pequeno">
      No hay ventas suspendidas pendientes.
    </p>

    <ul v-else class="lista-suspendidas">
      <li v-for="s in suspendidas" :key="s.id_venta_suspendida">
        <div>
          <strong>{{ s.referencia }}</strong>
          <span class="tenue pequeno">
            {{ s.cantidad_items }} productos · {{ quetzales(s.total_estimado) }} ·
            {{ fechaHora(s.fecha_suspension) }}
          </span>
        </div>
        <div class="fila">
          <button class="btn-texto" type="button" @click="recuperarSuspendida(s)">Recuperar</button>
          <button
            class="btn-texto"
            style="color: var(--rojo)"
            type="button"
            @click="descartarSuspendida(s)"
          >
            Descartar
          </button>
        </div>
      </li>
    </ul>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="modalSuspendidas = false">
        Cerrar
      </button>
    </template>
  </ModalBase>
</template>

<style scoped>
.pos {
  display: grid;
  grid-template-columns: 1fr 370px;
  gap: 16px;
  align-items: start;
}

/* --- Resultados de búsqueda --- */
.resultados {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  overflow: hidden;
}
.resultados li + li { border-top: 1px solid var(--borde); }

.resultados button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  background: none;
  font-family: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}
.resultados button:hover { background: var(--verde-suave); }
.resultados button > span:first-child { display: flex; flex-direction: column; }

/* --- Tique: la pieza central de la pantalla --- */
.tique {
  position: sticky;
  top: calc(var(--barra) + 22px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  background: var(--superficie);
  box-shadow: var(--sombra);
  overflow: hidden;
}

.tique-encabezado {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px dashed var(--borde-fuerte);
}
.tique-encabezado p { margin: 0; }

.tique-cliente {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px dashed var(--borde-fuerte);
}
.tique-cliente .campo:first-child { grid-column: 1 / -1; }

.tique-lineas {
  max-height: 340px;
  padding: 4px 16px;
  overflow-y: auto;
}

.vacio-tique { padding: 28px 0; text-align: center; }

.linea {
  padding: 12px 0;
  border-bottom: 1px dashed var(--borde);
}
.linea:last-child { border-bottom: none; }

.linea-titulo {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.linea-titulo strong { font-size: 13.5px; }

.linea-detalle { margin: 1px 0 8px; }

.quitar {
  border: none;
  background: none;
  color: var(--tinta-tenue);
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
}
.quitar:hover { color: var(--rojo); }

.linea-monto {
  display: flex;
  align-items: center;
  gap: 8px;
}

.contador {
  display: flex;
  align-items: center;
  border: 1px solid var(--borde-fuerte);
  border-radius: var(--radio-sm);
  overflow: hidden;
}
.contador button {
  width: 24px;
  height: 24px;
  border: none;
  background: var(--lienzo);
  color: var(--tinta);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.contador button:hover { background: var(--verde-suave); }
.contador span {
  min-width: 30px;
  font-size: 13px;
  text-align: center;
}

.precio-unitario { font-size: 12px; color: var(--tinta-tenue); }
.importe { margin-left: auto; font-size: 14px; font-weight: 500; }

.promo {
  margin: 6px 0 0;
  color: var(--verde);
}

.tique-totales {
  padding: 14px 16px;
  border-top: 1px dashed var(--borde-fuerte);
  background: var(--lienzo);
}

.renglon {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  padding: 2.5px 0;
}
.renglon.total {
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--borde-fuerte);
  font-size: 19px;
  font-weight: 600;
}

.tique-acciones {
  display: flex;
  gap: 8px;
  padding: 14px 16px;
  border-top: 1px solid var(--borde);
}

.resumen-cobro {
  margin-top: 4px;
  padding: 12px 14px;
  border-radius: var(--radio);
  background: var(--lienzo);
}

.cambio-final {
  padding: 10px 12px;
  border-radius: var(--radio);
  background: var(--verde-suave);
  color: var(--verde-oscuro);
}

@media (max-width: 1100px) {
  .pos { grid-template-columns: 1fr; }
  .tique { position: static; }
}

.aviso-receta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 13px;
  margin-bottom: 12px;
  border-left: 3px solid var(--ambar);
  border-radius: var(--radio-sm);
  background: var(--ambar-suave);
  color: var(--ambar);
}
.aviso-receta.listo {
  border-left-color: var(--verde);
  background: var(--verde-suave);
  color: var(--verde-oscuro);
}
.aviso-receta strong { display: block; font-size: 13px; }
.aviso-receta span { display: block; opacity: 0.85; }

.campo.condicion { margin-bottom: 12px; }
.texto-rojo { color: var(--rojo); }

.lista-controlados {
  list-style: none;
  margin: 0 0 16px;
  padding: 10px 13px;
  border-radius: var(--radio);
  background: var(--ambar-suave);
  font-size: 13px;
  color: var(--ambar);
}
.lista-controlados li { padding: 2px 0; }

.lista-suspendidas { list-style: none; margin: 0; padding: 0; }
.lista-suspendidas li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid var(--borde);
}
.lista-suspendidas li:last-child { border-bottom: none; }
.lista-suspendidas strong { display: block; font-size: 13.5px; }
.lista-suspendidas span { display: block; }
</style>