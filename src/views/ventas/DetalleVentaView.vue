<script setup>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { apiVentas } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fechaHora } from '@/api/formato';

const route = useRoute();
const notificaciones = useNotificaciones();

const venta = ref(null);
const cargando = ref(true);

const imprimir = () => window.print();

onMounted(async () => {
  try {
    venta.value = await apiVentas.obtener(route.params.id);
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <p v-if="cargando" class="cargando">Cargando comprobante…</p>

  <div v-else-if="venta" class="hoja">
    <article class="comprobante tarjeta">
      <header class="cabecera">
        <div>
          <p class="eyebrow">
            {{ venta.tipo_documento === 'FACTURA' ? 'Factura' : 'Comprobante de venta' }}
          </p>
          <h1 class="mono">
            <template v-if="venta.tipo_documento === 'FACTURA'">
              {{ venta.serie_factura }}-{{ venta.numero_factura }}
            </template>
            <template v-else>#{{ venta.id_venta }}</template>
          </h1>
        </div>
        <button class="btn btn-secundario" type="button" @click="imprimir">Imprimir</button>
      </header>

      <dl class="datos">
        <div>
          <dt>Fecha</dt>
          <dd>{{ fechaHora(venta.fecha_venta) }}</dd>
        </div>
        <div>
          <dt>Cliente</dt>
          <dd>{{ venta.cliente?.nombre_cliente }}</dd>
        </div>
        <div>
          <dt>NIT</dt>
          <dd class="mono">{{ venta.cliente?.nit_cliente }}</dd>
        </div>
        <div>
          <dt>Atendió</dt>
          <dd>
            {{ venta.usuario?.empleado?.nombre_empleado }}
            {{ venta.usuario?.empleado?.apellido_empleado }}
          </dd>
        </div>
      </dl>

      <table class="tabla">
        <thead>
          <tr>
            <th>Medicamento</th>
            <th>Lote</th>
            <th class="num">Cant.</th>
            <th class="num">P. unitario</th>
            <th class="num">Descuento</th>
            <th class="num">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in venta.detalles" :key="d.id_detalle_venta">
            <td>
              {{ d.medicamento?.nombre_comercial }}
              <span class="tenue pequeno">
                {{ d.medicamento?.nombre_generico }} · {{ d.medicamento?.concentracion }}
              </span>
              <span v-if="d.promocion" class="chip chip-verde" style="margin-top: 4px">
                {{ d.promocion.nombre_promocion }}
              </span>
            </td>
            <td class="mono pequeno">{{ d.lote?.codigo_lote }}</td>
            <td class="num mono">{{ d.cantidad }}</td>
            <td class="num mono">{{ quetzales(d.precio_venta_unitario) }}</td>
            <td class="num mono">{{ Number(d.descuento) ? `−${quetzales(d.descuento)}` : '—' }}</td>
            <td class="num mono">{{ quetzales(d.subtotal) }}</td>
          </tr>
        </tbody>
      </table>

      <div class="totales">
        <div class="renglon">
          <span class="tenue">Base imponible</span>
          <span class="mono">{{ quetzales(venta.subtotal) }}</span>
        </div>
        <div class="renglon">
          <span class="tenue">IVA</span>
          <span class="mono">{{ quetzales(venta.impuestos) }}</span>
        </div>
        <div class="renglon total">
          <span>Total</span>
          <span class="mono">{{ quetzales(venta.total) }}</span>
        </div>
      </div>

      <footer class="pagos">
        <p class="eyebrow">Forma de pago</p>
        <div v-for="p in venta.pagos" :key="p.id_detalle_pago_venta" class="renglon">
          <span>{{ p.metodoPago?.nombre_metodo_pago }}</span>
          <span class="mono">{{ quetzales(p.monto_pagado) }}</span>
        </div>
      </footer>
    </article>

    <RouterLink :to="{ name: 'ventas' }" class="btn-texto">Volver al historial</RouterLink>
  </div>
</template>

<style scoped>
.hoja { max-width: 780px; }

.comprobante { padding: 26px 30px; }

.cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 2px solid var(--tinta);
}
.cabecera h1 { font-size: 21px; margin-top: 2px; }

.datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 14px;
  margin: 18px 0 22px;
}
.datos dt {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--tinta-tenue);
}
.datos dd { margin: 3px 0 0; font-size: 13.5px; }

.tabla td span { display: block; }

.totales {
  margin-left: auto;
  margin-top: 18px;
  max-width: 280px;
}

.renglon {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 3px 0;
  font-size: 13.5px;
}
.renglon.total {
  margin-top: 8px;
  padding-top: 9px;
  border-top: 1px solid var(--borde-fuerte);
  font-size: 18px;
  font-weight: 600;
}

.pagos {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px dashed var(--borde-fuerte);
}
.pagos .eyebrow { margin: 0 0 6px; }

@media print {
  .btn,
  .btn-texto { display: none; }
  .comprobante { border: none; box-shadow: none; }
}
</style>
