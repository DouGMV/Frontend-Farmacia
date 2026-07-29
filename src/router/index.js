import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const rutas = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { publica: true, sinLayout: true },
  },
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    children: [
      {
        path: '',
        name: 'tablero',
        component: () => import('@/views/TableroView.vue'),
        meta: { titulo: 'Tablero' },
      },

      /* --- Punto de venta --- */
      {
        path: 'punto-de-venta',
        name: 'punto-de-venta',
        component: () => import('@/views/ventas/PuntoDeVentaView.vue'),
        meta: { titulo: 'Punto de venta' },
      },
      {
        path: 'ventas',
        name: 'ventas',
        component: () => import('@/views/ventas/HistorialVentasView.vue'),
        meta: { titulo: 'Ventas' },
      },
      {
        path: 'ventas/:id',
        name: 'venta-detalle',
        component: () => import('@/views/ventas/DetalleVentaView.vue'),
        meta: { titulo: 'Comprobante' },
      },
      {
        path: 'caja',
        name: 'caja',
        component: () => import('@/views/caja/ControlCajaView.vue'),
        meta: { titulo: 'Control de caja' },
      },

      /* --- Inventario --- */
      {
        path: 'medicamentos',
        name: 'medicamentos',
        component: () => import('@/views/inventario/MedicamentosView.vue'),
        meta: { titulo: 'Medicamentos', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'lotes',
        name: 'lotes',
        component: () => import('@/views/inventario/LotesView.vue'),
        meta: { titulo: 'Lotes e inventario', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'alertas',
        name: 'alertas',
        component: () => import('@/views/inventario/AlertasView.vue'),
        meta: { titulo: 'Alertas de inventario' },
      },
      {
        path: 'promociones',
        name: 'promociones',
        component: () => import('@/views/inventario/PromocionesView.vue'),
        meta: { titulo: 'Promociones', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },

      /* --- Compras --- */
      {
        path: 'compras',
        name: 'compras',
        component: () => import('@/views/compras/HistorialComprasView.vue'),
        meta: { titulo: 'Compras', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'compras/nueva',
        name: 'compra-nueva',
        component: () => import('@/views/compras/RegistrarCompraView.vue'),
        meta: { titulo: 'Registrar compra', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'ordenes-compra',
        name: 'ordenes-compra',
        component: () => import('@/views/compras/OrdenesCompraView.vue'),
        meta: { titulo: 'Órdenes de compra', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },

      /* --- Personas --- */
      {
        path: 'clientes',
        name: 'clientes',
        component: () => import('@/views/personas/ClientesView.vue'),
        meta: { titulo: 'Clientes' },
      },
      {
        path: 'proveedores',
        name: 'proveedores',
        component: () => import('@/views/personas/ProveedoresView.vue'),
        meta: { titulo: 'Proveedores', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'empleados',
        name: 'empleados',
        component: () => import('@/views/personas/EmpleadosView.vue'),
        meta: { titulo: 'Empleados', roles: ['ADMINISTRADOR'] },
      },

      /* --- Catálogos --- */
      {
        path: 'categorias',
        name: 'categorias',
        component: () => import('@/views/catalogos/CategoriasView.vue'),
        meta: { titulo: 'Categorías', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'presentaciones',
        name: 'presentaciones',
        component: () => import('@/views/catalogos/PresentacionesView.vue'),
        meta: { titulo: 'Presentaciones', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'metodos-pago',
        name: 'metodos-pago',
        component: () => import('@/views/catalogos/MetodosPagoView.vue'),
        meta: { titulo: 'Métodos de pago', roles: ['ADMINISTRADOR'] },
      },
      {
        path: 'cajas',
        name: 'cajas',
        component: () => import('@/views/catalogos/CajasView.vue'),
        meta: { titulo: 'Cajas', roles: ['ADMINISTRADOR'] },
      },

      /* --- Seguridad --- */
      {
        path: 'usuarios',
        name: 'usuarios',
        component: () => import('@/views/seguridad/UsuariosView.vue'),
        meta: { titulo: 'Usuarios', roles: ['ADMINISTRADOR'] },
      },
      {
        path: 'roles',
        name: 'roles',
        component: () => import('@/views/seguridad/RolesView.vue'),
        meta: { titulo: 'Roles', roles: ['ADMINISTRADOR'] },
      },

      /* --- Reportes --- */
      {
        path: 'devoluciones',
        name: 'devoluciones',
        component: () => import('@/views/ventas/DevolucionesView.vue'),
        meta: { titulo: 'Devoluciones' },
      },
      {
        path: 'ajustes-inventario',
        name: 'ajustes-inventario',
        component: () => import('@/views/inventario/AjustesInventarioView.vue'),
        meta: { titulo: 'Ajustes de inventario', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'cuentas-por-cobrar',
        name: 'cuentas-por-cobrar',
        component: () => import('@/views/credito/CuentasPorCobrarView.vue'),
        meta: { titulo: 'Cuentas por cobrar' },
      },
      {
        path: 'cuentas-por-pagar',
        name: 'cuentas-por-pagar',
        component: () => import('@/views/credito/CuentasPorPagarView.vue'),
        meta: { titulo: 'Cuentas por pagar', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
      {
        path: 'alertas',
        name: 'alertas-sistema',
        component: () => import('@/views/AlertasSistemaView.vue'),
        meta: { titulo: 'Alertas del sistema' },
      },
      {
        path: 'bitacora',
        name: 'bitacora',
        component: () => import('@/views/seguridad/BitacoraView.vue'),
        meta: { titulo: 'Bitácora de auditoría', roles: ['ADMINISTRADOR'] },
      },
      {
        path: 'reportes',
        name: 'reportes',
        component: () => import('@/views/ReportesView.vue'),
        meta: { titulo: 'Reportes', roles: ['ADMINISTRADOR', 'FARMACEUTICO'] },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'no-encontrado',
    component: () => import('@/views/NoEncontradoView.vue'),
    meta: { publica: true, sinLayout: true },
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes: rutas,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const auth = useAuthStore();

  if (!to.meta.publica && !auth.autenticado) {
    return { name: 'login', query: { redirigir: to.fullPath } };
  }

  if (to.name === 'login' && auth.autenticado) {
    return { name: 'tablero' };
  }

  if (to.meta.roles && !to.meta.roles.includes(auth.rol)) {
    return { name: 'tablero' };
  }

  return true;
});

export default router;
