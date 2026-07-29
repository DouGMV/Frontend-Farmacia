<script setup>
import { ref, computed, onMounted } from 'vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import BotonExportar from '@/components/ui/BotonExportar.vue';
import { apiReportes } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, numero, fecha, hoyISO } from '@/api/formato';

const notificaciones = useNotificaciones();

const pestana = ref('ventas');
const cargando = ref(false);

const hace30 = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
};

const desde = ref(hace30());
const hasta = ref(hoyISO());

const reporteVentas = ref(null);
const masVendidos = ref([]);
const inventario = ref(null);
const clientes = ref([]);
const porCajero = ref(null);
const ajustes = ref(null);

const pestanas = [
  { clave: 'ventas', etiqueta: 'Ventas por día' },
  { clave: 'productos', etiqueta: 'Más vendidos' },
  { clave: 'inventario', etiqueta: 'Inventario valorizado' },
  { clave: 'clientes', etiqueta: 'Clientes frecuentes' },
  { clave: 'cajeros', etiqueta: 'Ventas por cajero' },
  { clave: 'ajustes', etiqueta: 'Ajustes de inventario' },
];

/** Reporte exportable que corresponde a cada pestaña. */
const REPORTE_EXPORTABLE = {
  ventas: 'ventas',
  productos: 'productos',
  inventario: 'inventario',
  clientes: null,
  cajeros: 'cajeros',
  ajustes: 'ajustes',
};

const maximoVenta = computed(() => {
  if (!reporteVentas.value?.filas?.length) return 1;
  return Math.max(...reporteVentas.value.filas.map((f) => Number(f.total)), 1);
});

function proporcion(valor) {
  return `${Math.max((Number(valor) / maximoVenta.value) * 100, 1)}%`;
}

/** Lee la cantidad agregada, que Sequelize puede devolver anidada. */
function agregado(fila, clave) {
  return Number(fila?.dataValues?.[clave] ?? fila?.[clave] ?? 0);
}

async function cargar() {
  cargando.value = true;
  const params = { desde: desde.value, hasta: hasta.value };
  try {
    if (pestana.value === 'ventas') {
      reporteVentas.value = await apiReportes.ventas(params);
    } else if (pestana.value === 'productos') {
      masVendidos.value = await apiReportes.masVendidos({ ...params, limite: 15 });
    } else if (pestana.value === 'inventario') {
      inventario.value = await apiReportes.inventarioValorizado();
    } else if (pestana.value === 'clientes') {
      clientes.value = await apiReportes.clientesFrecuentes({ ...params, limite: 15 });
    } else if (pestana.value === 'cajeros') {
      porCajero.value = await apiReportes.ventasPorCajero(params);
    } else {
      ajustes.value = await apiReportes.ajustes(params);
    }
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function cambiarPestana(clave) {
  pestana.value = clave;
  cargar();
}

onMounted(cargar);
</script>

<template>
  <div class="pila">
    <nav class="pestanas">
      <button
        v-for="p in pestanas"
        :key="p.clave"
        class="pestana"
        :class="{ activa: pestana === p.clave }"
        type="button"
        @click="cambiarPestana(p.clave)"
      >
        {{ p.etiqueta }}
      </button>
    </nav>

    <section class="tarjeta">
      <header v-if="pestana === 'inventario'" class="tarjeta-encabezado">
        <p class="pequeno tenue mb-0">Existencias vendibles al día de hoy.</p>
        <BotonExportar reporte="inventario" />
      </header>

      <header v-else class="tarjeta-encabezado filtros">
        <div class="campo mb-0">
          <label for="desde">Desde</label>
          <input id="desde" v-model="desde" class="input" type="date" />
        </div>
        <div class="campo mb-0">
          <label for="hasta">Hasta</label>
          <input id="hasta" v-model="hasta" class="input" type="date" />
        </div>
        <button class="btn btn-primario" type="button" @click="cargar">Actualizar</button>
        <BotonExportar
          v-if="REPORTE_EXPORTABLE[pestana]"
          :reporte="REPORTE_EXPORTABLE[pestana]"
          :params="{ desde, hasta }"
        />
      </header>

      <p v-if="cargando" class="cargando">Generando reporte…</p>

      <!-- Ventas por día -->
      <template v-else-if="pestana === 'ventas'">
        <EstadoVacio
          v-if="!reporteVentas?.filas?.length"
          titulo="Sin ventas en el periodo"
          mensaje="Pruebe con otro rango de fechas."
        />
        <template v-else>
          <div class="tabla-envoltura">
            <table class="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th class="num">Ventas</th>
                  <th class="num">Base imponible</th>
                  <th class="num">IVA</th>
                  <th class="num">Total</th>
                  <th style="width: 180px">Participación</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in reporteVentas.filas" :key="f.fecha">
                  <td>{{ fecha(f.fecha) }}</td>
                  <td class="num mono">{{ f.cantidad_ventas }}</td>
                  <td class="num mono">{{ quetzales(f.subtotal) }}</td>
                  <td class="num mono">{{ quetzales(f.impuestos) }}</td>
                  <td class="num mono">{{ quetzales(f.total) }}</td>
                  <td>
                    <div class="barra-fondo">
                      <div class="barra" :style="{ width: proporcion(f.total) }"></div>
                    </div>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th>Totales</th>
                  <th class="num mono">{{ reporteVentas.totales.cantidad_ventas }}</th>
                  <th class="num mono">{{ quetzales(reporteVentas.totales.subtotal) }}</th>
                  <th class="num mono">{{ quetzales(reporteVentas.totales.impuestos) }}</th>
                  <th class="num mono">{{ quetzales(reporteVentas.totales.total) }}</th>
                  <th></th>
                </tr>
              </tfoot>
            </table>
          </div>
        </template>
      </template>

      <!-- Más vendidos -->
      <template v-else-if="pestana === 'productos'">
        <EstadoVacio
          v-if="!masVendidos.length"
          titulo="Sin datos de venta"
          mensaje="No hay productos vendidos en el periodo seleccionado."
        />
        <div v-else class="tabla-envoltura">
          <table class="tabla">
            <thead>
              <tr>
                <th style="width: 44px" class="num">#</th>
                <th>Medicamento</th>
                <th>Concentración</th>
                <th class="num">Unidades</th>
                <th class="num">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(f, i) in masVendidos" :key="f.medicamento_id">
                <td class="num mono tenue">{{ i + 1 }}</td>
                <td>
                  {{ f.medicamento?.nombre_comercial }}
                  <span class="tenue pequeno">{{ f.medicamento?.nombre_generico }}</span>
                </td>
                <td class="mono">{{ f.medicamento?.concentracion }}</td>
                <td class="num mono">{{ numero(agregado(f, 'unidades')) }}</td>
                <td class="num mono">{{ quetzales(agregado(f, 'importe')) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <!-- Inventario valorizado -->
      <template v-else-if="pestana === 'inventario'">
        <EstadoVacio
          v-if="!inventario?.filas?.length"
          titulo="Sin existencias"
          mensaje="Registre compras para dar entrada a mercadería."
        />
        <template v-else>
          <div class="tabla-envoltura">
            <table class="tabla">
              <thead>
                <tr>
                  <th>Medicamento</th>
                  <th>Categoría</th>
                  <th class="num">Existencia</th>
                  <th class="num">Precio</th>
                  <th class="num">Valor</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in inventario.filas" :key="f.id_medicamento">
                  <td>
                    {{ f.nombre_comercial }}
                    <span class="tenue pequeno">{{ f.nombre_generico }} · {{ f.concentracion }}</span>
                  </td>
                  <td>{{ f.categoria }}</td>
                  <td class="num mono">{{ numero(f.stock_total) }}</td>
                  <td class="num mono">{{ quetzales(f.precio_venta) }}</td>
                  <td class="num mono">{{ quetzales(f.valor_inventario) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th colspan="4">Valor total del inventario</th>
                  <th class="num mono">{{ quetzales(inventario.valor_total) }}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        </template>
      </template>

      <!-- Clientes frecuentes -->
      <template v-else-if="pestana === 'clientes'">
        <EstadoVacio
          v-if="!clientes.length"
          titulo="Sin datos de clientes"
          mensaje="No hay compras registradas en el periodo."
        />
        <div v-else class="tabla-envoltura">
          <table class="tabla">
            <thead>
              <tr>
                <th style="width: 44px" class="num">#</th>
                <th>Cliente</th>
                <th>NIT</th>
                <th class="num">Compras</th>
                <th class="num">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(f, i) in clientes" :key="f.cliente_id">
                <td class="num mono tenue">{{ i + 1 }}</td>
                <td>{{ f.cliente?.nombre_cliente }}</td>
                <td class="mono">{{ f.cliente?.nit_cliente }}</td>
                <td class="num mono">{{ agregado(f, 'compras') }}</td>
                <td class="num mono">{{ quetzales(agregado(f, 'importe')) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <!-- Ventas por cajero -->
      <template v-else-if="pestana === 'cajeros'">
        <EstadoVacio
          v-if="!porCajero?.filas?.length"
          titulo="Sin ventas en el periodo"
          mensaje="Pruebe con otro rango de fechas."
        />
        <div v-else class="tabla-envoltura">
          <table class="tabla">
            <thead>
              <tr>
                <th>Cajero</th>
                <th>Usuario</th>
                <th class="num">Transacciones</th>
                <th class="num">Ticket promedio</th>
                <th class="num">Venta mayor</th>
                <th class="num">Vendido</th>
                <th class="num">Devuelto</th>
                <th class="num">Neto</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="f in porCajero.filas" :key="f.usuario_id">
                <td>{{ f.nombre }}</td>
                <td class="mono pequeno tenue">{{ f.username }}</td>
                <td class="num mono">{{ numero(f.transacciones) }}</td>
                <td class="num mono">{{ quetzales(f.ticket_promedio) }}</td>
                <td class="num mono">{{ quetzales(f.venta_mayor) }}</td>
                <td class="num mono">{{ quetzales(f.total_vendido) }}</td>
                <td class="num mono" :style="{ color: f.monto_devuelto > 0 ? 'var(--rojo)' : 'inherit' }">
                  {{ f.monto_devuelto > 0 ? quetzales(f.monto_devuelto) : '—' }}
                </td>
                <td class="num mono"><strong>{{ quetzales(f.venta_neta) }}</strong></td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th colspan="2">Total del periodo</th>
                <th class="num mono">{{ numero(porCajero.totales.transacciones) }}</th>
                <th colspan="2"></th>
                <th class="num mono">{{ quetzales(porCajero.totales.total_vendido) }}</th>
                <th class="num mono">{{ quetzales(porCajero.totales.monto_devuelto) }}</th>
                <th class="num mono">{{ quetzales(porCajero.totales.venta_neta) }}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      </template>

      <!-- Ajustes de inventario -->
      <template v-else>
        <EstadoVacio
          v-if="!ajustes?.filas?.length"
          titulo="Sin ajustes en el periodo"
          mensaje="No se registraron mermas, daños ni bajas por vencimiento."
        />
        <template v-else>
          <div class="tabla-envoltura">
            <table class="tabla">
              <thead>
                <tr>
                  <th>Tipo de ajuste</th>
                  <th class="num">Documentos</th>
                  <th class="num">Unidades</th>
                  <th class="num">Valor perdido</th>
                  <th style="width: 180px">Participación</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="f in ajustes.filas" :key="f.tipo_ajuste">
                  <td>{{ f.tipo_ajuste.replace(/_/g, ' ').toLowerCase() }}</td>
                  <td class="num mono">{{ numero(f.documentos) }}</td>
                  <td class="num mono">{{ numero(f.unidades) }}</td>
                  <td class="num mono">{{ quetzales(f.valor) }}</td>
                  <td>
                    <div class="barra-fondo">
                      <div
                        class="barra"
                        :style="{
                          width: ajustes.valor_total
                            ? `${Math.max((f.valor / ajustes.valor_total) * 100, 1)}%`
                            : '1%',
                        }"
                      ></div>
                    </div>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th colspan="3">Valor total ajustado</th>
                  <th class="num mono">{{ quetzales(ajustes.valor_total) }}</th>
                  <th></th>
                </tr>
              </tfoot>
            </table>
          </div>

          <p class="nota-ajustes pequeno">
            Un valor alto en merma o vencimiento suele apuntar a un problema de rotación o de
            cantidades de compra, no solo a descuido.
          </p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.pestanas {
  display: flex;
  gap: 2px;
  border-bottom: 1px solid var(--borde);
}

.pestana {
  padding: 9px 15px;
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--tinta-suave);
  font-family: inherit;
  font-size: 13.5px;
  cursor: pointer;
}
.pestana:hover { color: var(--tinta); }
.pestana.activa {
  border-bottom-color: var(--verde);
  color: var(--verde-oscuro);
  font-weight: 500;
}

.filtros { flex-wrap: wrap; justify-content: flex-start; }
.filtros .campo { max-width: 165px; }

.barra-fondo {
  height: 7px;
  border-radius: 4px;
  background: var(--lienzo);
  overflow: hidden;
}
.barra {
  height: 100%;
  border-radius: 4px;
  background: var(--verde);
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

.tabla td span { display: block; }

.barra-fondo {
  height: 7px;
  border-radius: 4px;
  background: var(--lienzo);
  overflow: hidden;
}
.barra {
  height: 100%;
  border-radius: 4px;
  background: var(--verde);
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

.nota-ajustes {
  margin: 14px 18px 18px;
  padding: 10px 13px;
  border-left: 3px solid var(--borde-fuerte);
  border-radius: var(--radio-sm);
  background: var(--lienzo);
  color: var(--tinta-suave);
}
</style>