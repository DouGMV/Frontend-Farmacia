<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { apiAlertas } from '@/api/recursos';

const auth = useAuthStore();

/**
 * Contador de alertas sin revisar. Se refresca cada 5 minutos: el barrido del
 * servidor corre cada 6 horas, así que consultar más seguido no aporta nada.
 */
const alertasNuevas = ref(0);
let temporizador = null;

async function refrescarAlertas() {
  try {
    const resumen = await apiAlertas.resumen();
    alertasNuevas.value = resumen.nuevas;
  } catch {
    // Un fallo del contador no debe estorbar la navegación
  }
}

onMounted(() => {
  refrescarAlertas();
  temporizador = setInterval(refrescarAlertas, 5 * 60 * 1000);
});

onUnmounted(() => clearInterval(temporizador));

const secciones = [
  {
    titulo: 'Operación',
    items: [
      { nombre: 'tablero', etiqueta: 'Tablero' },
      { nombre: 'punto-de-venta', etiqueta: 'Punto de venta' },
      { nombre: 'ventas', etiqueta: 'Ventas' },
      { nombre: 'devoluciones', etiqueta: 'Devoluciones' },
      { nombre: 'caja', etiqueta: 'Control de caja' },
    ],
  },
  {
    titulo: 'Inventario',
    items: [
      { nombre: 'medicamentos', etiqueta: 'Medicamentos', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'lotes', etiqueta: 'Lotes', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'ajustes-inventario', etiqueta: 'Ajustes', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'alertas', etiqueta: 'Vencimientos' },
      { nombre: 'promociones', etiqueta: 'Promociones', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
    ],
  },
  {
    titulo: 'Abastecimiento',
    items: [
      { nombre: 'compras', etiqueta: 'Compras', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'ordenes-compra', etiqueta: 'Órdenes de compra', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'cuentas-por-pagar', etiqueta: 'Cuentas por pagar', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'proveedores', etiqueta: 'Proveedores', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
    ],
  },
  {
    titulo: 'Registros',
    items: [
      { nombre: 'clientes', etiqueta: 'Clientes' },
      { nombre: 'cuentas-por-cobrar', etiqueta: 'Cuentas por cobrar' },
      { nombre: 'empleados', etiqueta: 'Empleados', roles: ['ADMINISTRADOR'] },
      { nombre: 'categorias', etiqueta: 'Categorías', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'presentaciones', etiqueta: 'Presentaciones', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'metodos-pago', etiqueta: 'Métodos de pago', roles: ['ADMINISTRADOR'] },
      { nombre: 'cajas', etiqueta: 'Cajas', roles: ['ADMINISTRADOR'] },
    ],
  },
  {
    titulo: 'Administración',
    items: [
      { nombre: 'reportes', etiqueta: 'Reportes', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      { nombre: 'alertas-sistema', etiqueta: 'Alertas', indicador: true },
      { nombre: 'bitacora', etiqueta: 'Bitácora', roles: ['ADMINISTRADOR'] },
      { nombre: 'usuarios', etiqueta: 'Usuarios', roles: ['ADMINISTRADOR'] },
      { nombre: 'roles', etiqueta: 'Roles', roles: ['ADMINISTRADOR'] },
    ],
  },
];

const visibles = computed(() =>
  secciones
    .map((s) => ({
      ...s,
      items: s.items.filter((i) => !i.roles || i.roles.includes(auth.rol)),
    }))
    .filter((s) => s.items.length)
);
</script>

<template>
  <aside class="lateral">
    <div class="marca">
      <span class="cruz" aria-hidden="true"></span>
      <div>
        <strong>Farmacia</strong>
        <span class="pequeno tenue">Sistema de gestión</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="seccion in visibles" :key="seccion.titulo" class="grupo">
        <p class="eyebrow grupo-titulo">{{ seccion.titulo }}</p>
        <RouterLink
          v-for="item in seccion.items"
          :key="item.nombre"
          :to="{ name: item.nombre }"
          class="enlace"
        >
          <span>{{ item.etiqueta }}</span>
          <span v-if="item.indicador && alertasNuevas" class="insignia">
            {{ alertasNuevas > 99 ? '99+' : alertasNuevas }}
          </span>
        </RouterLink>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.lateral {
  position: fixed;
  top: 0;
  left: 0;
  width: var(--lateral);
  height: 100vh;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--borde);
  background: var(--superficie);
  overflow-y: auto;
}

.marca {
  display: flex;
  align-items: center;
  gap: 11px;
  height: var(--barra);
  padding: 0 18px;
  border-bottom: 1px solid var(--borde);
  flex-shrink: 0;
}
.marca div { display: flex; flex-direction: column; line-height: 1.25; }
.marca strong { font-size: 15px; }
.marca span { font-size: 11px; }

/* La cruz farmacéutica como único ornamento de la marca */
.cruz {
  position: relative;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}
.cruz::before,
.cruz::after {
  content: '';
  position: absolute;
  background: var(--verde);
  border-radius: 1.5px;
}
.cruz::before { inset: 0 40%; }
.cruz::after { inset: 40% 0; }

.nav { padding: 14px 10px 24px; }

.grupo + .grupo { margin-top: 18px; }
.grupo-titulo { padding: 0 8px; margin: 0 0 6px; }

.enlace {
  display: block;
  padding: 6.5px 10px;
  border-radius: var(--radio-sm);
  color: var(--tinta-suave);
  font-size: 13.5px;
  text-decoration: none;
}
.enlace:hover { background: var(--lienzo); color: var(--tinta); }

.enlace.router-link-exact-active {
  background: var(--verde-suave);
  color: var(--verde-oscuro);
  font-weight: 500;
}

.enlace {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.insignia {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--rojo);
  color: #fff;
  font-family: var(--mono);
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>