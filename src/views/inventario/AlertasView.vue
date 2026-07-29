<script setup>
import { ref, onMounted } from 'vue';
import EstadoVacio from '@/components/ui/EstadoVacio.vue';
import { apiInventario } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, fecha } from '@/api/formato';

const notificaciones = useNotificaciones();

const vencimientos = ref([]);
const stockBajo = ref([]);
const cargando = ref(true);
const dias = ref(90);
const minimo = ref(20);

async function cargar() {
  cargando.value = true;
  try {
    const [v, s] = await Promise.all([
      apiInventario.porVencer(dias.value),
      apiInventario.stockBajo(minimo.value),
    ]);
    vencimientos.value = v;
    stockBajo.value = s;
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
}

function urgencia(lote) {
  if (lote.vencido) return 'chip-rojo';
  if (lote.dias_restantes <= 30) return 'chip-rojo';
  return 'chip-ambar';
}

function textoUrgencia(lote) {
  if (lote.vencido) return `Vencido hace ${Math.abs(lote.dias_restantes)} d`;
  if (lote.dias_restantes === 0) return 'Vence hoy';
  return `Faltan ${lote.dias_restantes} d`;
}

onMounted(cargar);
</script>

<template>
  <div class="pila">
    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <div>
          <h2>Lotes por vencer</h2>
          <p class="pequeno tenue mb-0">
            Ordenados por urgencia. Los vencidos deben retirarse de la estantería.
          </p>
        </div>
        <div class="fila">
          <select v-model.number="dias" class="select" style="width: 150px" @change="cargar">
            <option :value="30">Próximos 30 días</option>
            <option :value="60">Próximos 60 días</option>
            <option :value="90">Próximos 90 días</option>
            <option :value="180">Próximos 180 días</option>
          </select>
        </div>
      </header>

      <p v-if="cargando" class="cargando">Revisando inventario…</p>

      <EstadoVacio
        v-else-if="!vencimientos.length"
        titulo="Nada por vencer"
        :mensaje="`Ningún lote con existencia vence en los próximos ${dias} días.`"
      />

      <div v-else class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr>
              <th>Medicamento</th>
              <th>Lote</th>
              <th>Vence</th>
              <th>Urgencia</th>
              <th class="num">Existencia</th>
              <th class="num">Valor en riesgo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in vencimientos" :key="l.id_lote">
              <td>
                {{ l.medicamento?.nombre_comercial }}
                <span class="tenue pequeno">
                  {{ l.medicamento?.nombre_generico }} · {{ l.medicamento?.concentracion }}
                </span>
              </td>
              <td class="mono">{{ l.codigo_lote }}</td>
              <td>{{ fecha(l.fecha_vencimiento) }}</td>
              <td><span class="chip" :class="urgencia(l)">{{ textoUrgencia(l) }}</span></td>
              <td class="num mono">{{ l.stock_actual }}</td>
              <td class="num mono">
                {{ quetzales(l.stock_actual * Number(l.medicamento?.precio_venta || 0)) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="tarjeta">
      <header class="tarjeta-encabezado">
        <div>
          <h2>Existencias bajas</h2>
          <p class="pequeno tenue mb-0">
            Medicamentos que conviene incluir en la próxima orden de compra.
          </p>
        </div>
        <div class="fila">
          <label for="minimo" class="pequeno tenue">Umbral</label>
          <input
            id="minimo"
            v-model.number="minimo"
            class="input"
            style="width: 90px"
            type="number"
            min="1"
            @change="cargar"
          />
        </div>
      </header>

      <EstadoVacio
        v-if="!cargando && !stockBajo.length"
        titulo="Existencias en orden"
        :mensaje="`Ningún medicamento está por debajo de ${minimo} unidades.`"
      />

      <div v-else-if="!cargando" class="tabla-envoltura">
        <table class="tabla">
          <thead>
            <tr>
              <th>Medicamento</th>
              <th>Concentración</th>
              <th class="num">Existencia total</th>
              <th class="num">Precio</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in stockBajo" :key="fila.medicamento_id">
              <td>
                {{ fila.medicamento?.nombre_comercial }}
                <span class="tenue pequeno">{{ fila.medicamento?.nombre_generico }}</span>
              </td>
              <td class="mono">{{ fila.medicamento?.concentracion }}</td>
              <td class="num mono">
                <span class="chip chip-rojo">{{ fila.dataValues?.stock_total ?? fila.stock_total }}</span>
              </td>
              <td class="num mono">{{ quetzales(fila.medicamento?.precio_venta) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tabla td span { display: block; }
</style>
