<script setup>
import { ref, onMounted } from 'vue';
import ModalBase from '@/components/ui/ModalBase.vue';
import PaginacionBarra from '@/components/ui/PaginacionBarra.vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiCompras } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha, fechaHora } from '@/api/formato';

const notificaciones = useNotificaciones();

const compras = ref([]);
const meta = ref(null);
const pagina = ref(1);
const cargando = ref(false);
const detalle = ref(null);

async function cargar() {
  cargando.value = true;
  try {
    const respuesta = await apiCompras.listar({ pagina: pagina.value, limite: 15 });
    compras.value = respuesta.datos;
    meta.value = respuesta.meta;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

async function verDetalle(compra) {
  try {
    detalle.value = await apiCompras.obtener(compra.id_compra);
  } catch (error) {
    notificaciones.error(error.message);
  }
}

onMounted(cargar);
</script>

<template>
  <section class="tarjeta">
    <header class="tarjeta-encabezado">
      <div>
        <h2>Compras registradas</h2>
        <p class="pequeno tenue mb-0">Cada compra ingresó mercadería al inventario.</p>
      </div>
      <RouterLink :to="{ name: 'compra-nueva' }" class="btn btn-primario" style="text-decoration: none">
        Registrar compra
      </RouterLink>
    </header>

    <p v-if="cargando" class="cargando">Cargando compras…</p>

    <EstadoVacio
      v-else-if="!compras.length"
      titulo="Aún no hay compras"
      mensaje="Registre la primera para dar entrada a mercadería."
    />

    <div v-else class="tabla-envoltura">
      <table class="tabla">
        <thead>
          <tr>
            <th class="num">Compra</th>
            <th>Fecha</th>
            <th>Proveedor</th>
            <th>Factura</th>
            <th>Recibió</th>
            <th class="num">Total</th>
            <th style="width: 1%"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in compras" :key="c.id_compra">
            <td class="num mono">#{{ c.id_compra }}</td>
            <td>{{ fecha(c.fecha_compra) }}</td>
            <td>{{ c.proveedor?.nombre_empresa }}</td>
            <td class="mono pequeno">{{ c.numero_documento_proveedor }}</td>
            <td class="pequeno tenue">
              {{ c.empleado?.nombre_empleado }} {{ c.empleado?.apellido_empleado }}
            </td>
            <td class="num mono">{{ quetzales(c.total) }}</td>
            <td>
              <button class="btn-texto" type="button" @click="verDetalle(c)">Ver detalle</button>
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
    v-if="detalle"
    :titulo="`Compra #${detalle.id_compra}`"
    :subtitulo="`${detalle.proveedor?.nombre_empresa} · factura ${detalle.numero_documento_proveedor} · ${fechaHora(detalle.fecha_compra)}`"
    ancho="720px"
    @cerrar="detalle = null"
  >
    <table class="tabla">
      <thead>
        <tr>
          <th>Medicamento</th>
          <th>Lote</th>
          <th>Vence</th>
          <th class="num">Cantidad</th>
          <th class="num">Costo</th>
          <th class="num">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id_detalle_compra">
          <td>{{ d.medicamento?.nombre_comercial }}</td>
          <td class="mono pequeno">{{ d.lote?.codigo_lote }}</td>
          <td class="pequeno">{{ fecha(d.lote?.fecha_vencimiento) }}</td>
          <td class="num mono">{{ d.cantidad }}</td>
          <td class="num mono">{{ quetzales(d.precio_costo_unitario) }}</td>
          <td class="num mono">{{ quetzales(d.subtotal) }}</td>
        </tr>
      </tbody>
    </table>

    <p class="total-modal">
      Total <strong class="mono">{{ quetzales(detalle.total) }}</strong>
    </p>

    <template #pie>
      <button class="btn btn-secundario" type="button" @click="detalle = null">Cerrar</button>
    </template>
  </ModalBase>
</template>

<style scoped>
.total-modal {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--borde-fuerte);
  font-weight: 600;
}
.total-modal strong { font-size: 19px; }
</style>
