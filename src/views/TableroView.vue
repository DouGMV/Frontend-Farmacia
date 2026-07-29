<script setup>
import { ref, computed, onMounted } from 'vue';
import { apiReportes, apiInventario } from '@/api/recursos';
import { useAuthStore } from '@/stores/auth';
import { useCajaStore } from '@/stores/caja';
import { useNotificaciones } from '@/stores/notificaciones';
import { quetzales, numero, fecha } from '@/api/formato';

const auth = useAuthStore();
const caja = useCajaStore();
const notificaciones = useNotificaciones();

const datos = ref(null);
const porVencer = ref([]);
const cargando = ref(true);

const maximoSerie = computed(() => {
  if (!datos.value?.serie_ventas?.length) return 1;
  return Math.max(...datos.value.serie_ventas.map((s) => s.total), 1);
});

const saludo = computed(() => {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
});

function alturaBarra(valor) {
  return `${Math.max((valor / maximoSerie.value) * 100, 2)}%`;
}

function diaCorto(fechaISO) {
  return new Date(`${fechaISO}T00:00:00`).toLocaleDateString('es-GT', { day: 'numeric' });
}

onMounted(async () => {
  try {
    const [tablero, vencimientos] = await Promise.all([
      apiReportes.dashboard(),
      apiInventario.porVencer(60),
    ]);
    datos.value = tablero;
    porVencer.value = vencimientos.slice(0, 6);
  } catch (error) {
    notificaciones.error(error.message);
  } finally {
    cargando.value = false;
  }
});
</script>

<template>
  <div class="pila">
    <header class="bienvenida">
      <div>
        <h1>{{ saludo }}, {{ auth.nombre.split(' ')[0] }}</h1>
        <p class="tenue mb-0">
          <template v-if="caja.abierta">
            Tiene {{ caja.nombreCaja }} abierta. Puede registrar ventas.
          </template>
          <template v-else>
            No tiene una caja abierta. Ábrala antes de registrar ventas.
          </template>
        </p>
      </div>
      <RouterLink
        :to="{ name: caja.abierta ? 'punto-de-venta' : 'caja' }"
        class="btn btn-primario"
        style="text-decoration: none"
      >
        {{ caja.abierta ? 'Ir al punto de venta' : 'Abrir caja' }}
      </RouterLink>
    </header>

    <p v-if="cargando" class="cargando">Cargando indicadores…</p>

    <template v-else-if="datos">
      <div class="indicadores">
        <article class="tarjeta indicador">
          <p class="eyebrow">Ventas de hoy</p>
          <strong class="mono">{{ quetzales(datos.ventas_hoy.total) }}</strong>
          <span class="tenue pequeno">{{ datos.ventas_hoy.cantidad }} transacciones</span>
        </article>

        <article class="tarjeta indicador">
          <p class="eyebrow">Unidades en inventario</p>
          <strong class="mono">{{ numero(datos.unidades_inventario) }}</strong>
          <span class="tenue pequeno">{{ datos.medicamentos_activos }} medicamentos activos</span>
        </article>

        <article class="tarjeta indicador" :class="{ alerta: datos.lotes_por_vencer > 0 }">
          <p class="eyebrow">Lotes por vencer</p>
          <strong class="mono">{{ datos.lotes_por_vencer }}</strong>
          <span class="tenue pequeno">en los próximos 90 días</span>
        </article>

        <article class="tarjeta indicador" :class="{ critico: datos.lotes_vencidos > 0 }">
          <p class="eyebrow">Lotes vencidos</p>
          <strong class="mono">{{ datos.lotes_vencidos }}</strong>
          <span class="tenue pequeno">retirar de la estantería</span>
        </article>
      </div>

      <div class="doble">
        <section class="tarjeta">
          <header class="tarjeta-encabezado">
            <h2>Ventas de los últimos 14 días</h2>
          </header>
          <div class="tarjeta-cuerpo">
            <div v-if="datos.serie_ventas.length" class="grafica">
              <div v-for="d in datos.serie_ventas" :key="d.fecha" class="columna">
                <span class="valor mono">{{ Math.round(d.total) }}</span>
                <div class="barra" :style="{ height: alturaBarra(d.total) }"></div>
                <span class="dia mono">{{ diaCorto(d.fecha) }}</span>
              </div>
            </div>
            <p v-else class="tenue pequeno mb-0">Todavía no hay ventas registradas.</p>
          </div>
        </section>

        <section class="tarjeta">
          <header class="tarjeta-encabezado">
            <h2>Vencimientos próximos</h2>
            <RouterLink :to="{ name: 'alertas' }" class="btn-texto">Ver todo</RouterLink>
          </header>

          <div v-if="porVencer.length" class="tabla-envoltura">
            <table class="tabla">
              <thead>
                <tr>
                  <th>Medicamento</th>
                  <th>Lote</th>
                  <th class="num">Existencia</th>
                  <th>Vence</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in porVencer" :key="l.id_lote">
                  <td>{{ l.medicamento.nombre_comercial }}</td>
                  <td class="mono pequeno">{{ l.codigo_lote }}</td>
                  <td class="num mono">{{ l.stock_actual }}</td>
                  <td>
                    <span class="chip" :class="l.dias_restantes <= 30 ? 'chip-rojo' : 'chip-ambar'">
                      {{ l.vencido ? 'Vencido' : `${l.dias_restantes} d` }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="tarjeta-cuerpo">
            <p class="tenue pequeno mb-0">Ningún lote vence en los próximos 60 días.</p>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bienvenida {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.indicadores {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
}

.indicador {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 16px 18px;
  border-left: 3px solid var(--verde);
}
.indicador strong { font-size: 25px; font-weight: 600; letter-spacing: -0.02em; }
.indicador.alerta { border-left-color: var(--ambar); }
.indicador.critico { border-left-color: var(--rojo); }

.doble {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
}

/* Gráfica de barras: se dibuja con CSS, sin librerías */
.grafica {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 190px;
}

.columna {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  gap: 4px;
}

.barra {
  width: 100%;
  min-height: 3px;
  border-radius: 2px 2px 0 0;
  background: var(--verde);
  opacity: 0.85;
}
.columna:hover .barra { opacity: 1; }

.valor { font-size: 10px; color: var(--tinta-tenue); }
.dia { font-size: 10.5px; color: var(--tinta-tenue); }

@media (max-width: 1000px) {
  .doble { grid-template-columns: 1fr; }
}
</style>
