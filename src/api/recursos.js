import http from './http';

/**
 * Genera los métodos estándar de un recurso REST.
 * Uso:  const api = recurso('medicamentos');  api.listar({ pagina: 1 })
 */
export function recurso(ruta) {
  return {
    listar: (params = {}) => http.get(`/${ruta}`, { params }).then((r) => r.data),
    todos: (params = {}) =>
      http.get(`/${ruta}`, { params: { ...params, todos: true } }).then((r) => r.data.datos),
    obtener: (id) => http.get(`/${ruta}/${id}`).then((r) => r.data.datos),
    crear: (datos) => http.post(`/${ruta}`, datos).then((r) => r.data.datos),
    actualizar: (id, datos) => http.put(`/${ruta}/${id}`, datos).then((r) => r.data.datos),
    eliminar: (id) => http.delete(`/${ruta}/${id}`).then((r) => r.data),
  };
}

/* Recursos de catálogo y mantenimiento */
export const apiCategorias = recurso('categorias');
export const apiPresentaciones = recurso('presentaciones');
export const apiMetodosPago = recurso('metodos-pago');
export const apiRoles = recurso('roles');
export const apiCajas = recurso('cajas');
export const apiMedicamentos = recurso('medicamentos');
export const apiLotes = recurso('lotes');
export const apiPromociones = {
  ...recurso('promociones'),
  vigente: (medicamentoId) =>
    http.get(`/promociones/vigentes/${medicamentoId}`).then((r) => r.data.datos),
};
export const apiClientes = recurso('clientes');
export const apiProveedores = recurso('proveedores');
export const apiEmpleados = recurso('empleados');
export const apiUsuarios = recurso('usuarios');
export const apiOrdenesCompra = {
  ...recurso('ordenes-compra'),
  /** Órdenes de un proveedor con líneas todavía por recibir. */
  pendientesDe: (proveedorId) =>
    http.get(`/ordenes-compra/pendientes/${proveedorId}`).then((r) => r.data.datos),
};

/* Operaciones con lógica propia */
export const apiInventario = {
  porVencer: (dias = 90) =>
    http.get('/lotes/por-vencer', { params: { dias } }).then((r) => r.data.datos),
  stockBajo: (minimo = 20) =>
    http.get('/lotes/stock-bajo', { params: { minimo } }).then((r) => r.data.datos),
  lotesDisponibles: (medicamentoId) =>
    http.get(`/lotes/disponibles/${medicamentoId}`).then((r) => r.data.datos),
};

export const apiVentas = {
  listar: (params = {}) => http.get('/ventas', { params }).then((r) => r.data),
  obtener: (id) => http.get(`/ventas/${id}`).then((r) => r.data.datos),
  registrar: (datos) => http.post('/ventas', datos).then((r) => r.data.datos),
  anular: (id) => http.delete(`/ventas/${id}`).then((r) => r.data),
};

export const apiCompras = {
  listar: (params = {}) => http.get('/compras', { params }).then((r) => r.data),
  obtener: (id) => http.get(`/compras/${id}`).then((r) => r.data.datos),
  registrar: (datos) => http.post('/compras', datos).then((r) => r.data.datos),
};

export const apiCaja = {
  actual: () => http.get('/control-caja/actual').then((r) => r.data.datos),
  listar: (params = {}) => http.get('/control-caja', { params }).then((r) => r.data),
  abrir: (datos) => http.post('/control-caja/abrir', datos).then((r) => r.data.datos),
  arqueo: (id) => http.get(`/control-caja/${id}/arqueo`).then((r) => r.data.datos),
  cerrar: (id, datos) => http.post(`/control-caja/${id}/cerrar`, datos).then((r) => r.data.datos),
  corteX: (id) => http.get(`/control-caja/${id}/corte-x`).then((r) => r.data.datos),
  movimientos: (id) => http.get(`/control-caja/${id}/movimientos`).then((r) => r.data.datos),
  crearMovimiento: (datos) =>
    http.post('/control-caja/movimientos', datos).then((r) => r.data.datos),
  anularMovimiento: (id) =>
    http.delete(`/control-caja/movimientos/${id}`).then((r) => r.data),
};

export const apiReportes = {
  dashboard: () => http.get('/reportes/dashboard').then((r) => r.data.datos),
  ventas: (params) => http.get('/reportes/ventas', { params }).then((r) => r.data.datos),
  compras: (params) => http.get('/reportes/compras', { params }).then((r) => r.data.datos),
  masVendidos: (params) =>
    http.get('/reportes/productos-mas-vendidos', { params }).then((r) => r.data.datos),
  inventarioValorizado: () =>
    http.get('/reportes/inventario-valorizado').then((r) => r.data.datos),
  clientesFrecuentes: (params) =>
    http.get('/reportes/clientes-frecuentes', { params }).then((r) => r.data.datos),
  ventasPorCajero: (params) =>
    http.get('/reportes/ventas-por-cajero', { params }).then((r) => r.data.datos),
  ajustes: (params) => http.get('/reportes/ajustes', { params }).then((r) => r.data.datos),
  cartera: () => http.get('/reportes/cartera').then((r) => r.data.datos),
};

export const apiAuth = {
  login: (credenciales) => http.post('/auth/login', credenciales).then((r) => r.data.datos),
  perfil: () => http.get('/auth/perfil').then((r) => r.data.datos),
  cambiarPassword: (datos) => http.post('/auth/cambiar-password', datos).then((r) => r.data),
  solicitarRecuperacion: (correo) =>
    http.post('/auth/recuperar', { correo }).then((r) => r.data.datos),
  verificarToken: (token) => http.get(`/auth/recuperar/${token}`).then((r) => r.data.datos),
  restablecer: (datos) => http.post('/auth/restablecer', datos).then((r) => r.data),
};

/* ---------------- Recetas médicas ---------------- */
export const apiRecetas = recurso('recetas');

/* ---------------- Ajustes de inventario ---------------- */
export const apiAjustes = {
  ...recurso('ajustes-inventario'),
  anular: (id) => http.delete(`/ajustes-inventario/${id}`).then((r) => r.data),
  bajaVencidos: () => http.post('/ajustes-inventario/baja-vencidos').then((r) => r.data.datos),
};

/* ---------------- Devoluciones ---------------- */
export const apiDevoluciones = {
  listar: (params = {}) => http.get('/devoluciones', { params }).then((r) => r.data),
  obtener: (id) => http.get(`/devoluciones/${id}`).then((r) => r.data.datos),
  devolvibles: (ventaId) => http.get(`/devoluciones/venta/${ventaId}`).then((r) => r.data.datos),
  registrar: (datos) => http.post('/devoluciones', datos).then((r) => r.data.datos),
  anular: (id) => http.delete(`/devoluciones/${id}`).then((r) => r.data),
};

/* ---------------- Ventas suspendidas ---------------- */
export const apiSuspendidas = {
  listar: (params = {}) => http.get('/ventas-suspendidas', { params }).then((r) => r.data.datos),
  suspender: (datos) => http.post('/ventas-suspendidas', datos).then((r) => r.data.datos),
  recuperar: (id) => http.get(`/ventas-suspendidas/${id}/recuperar`).then((r) => r.data.datos),
  confirmar: (id) => http.post(`/ventas-suspendidas/${id}/confirmar`).then((r) => r.data),
  descartar: (id) => http.delete(`/ventas-suspendidas/${id}`).then((r) => r.data),
};

/* ---------------- Crédito ---------------- */
export const apiCredito = {
  resumen: () => http.get('/credito/resumen').then((r) => r.data.datos),
  estadoCliente: (clienteId) =>
    http.get(`/credito/clientes/${clienteId}/estado`).then((r) => r.data.datos),
  porCobrar: (params = {}) => http.get('/credito/por-cobrar', { params }).then((r) => r.data),
  obtenerPorCobrar: (id) => http.get(`/credito/por-cobrar/${id}`).then((r) => r.data.datos),
  abonarPorCobrar: (id, datos) =>
    http.post(`/credito/por-cobrar/${id}/abonos`, datos).then((r) => r.data.datos),
  porPagar: (params = {}) => http.get('/credito/por-pagar', { params }).then((r) => r.data),
  obtenerPorPagar: (id) => http.get(`/credito/por-pagar/${id}`).then((r) => r.data.datos),
  abonarPorPagar: (id, datos) =>
    http.post(`/credito/por-pagar/${id}/abonos`, datos).then((r) => r.data.datos),
};

/* ---------------- Alertas ---------------- */
export const apiAlertas = {
  listar: (params = {}) => http.get('/alertas', { params }).then((r) => r.data),
  resumen: () => http.get('/alertas/resumen').then((r) => r.data.datos),
  cambiarEstado: (id, estado) =>
    http.put(`/alertas/${id}/estado`, { estado }).then((r) => r.data.datos),
  barrido: () => http.post('/alertas/barrido').then((r) => r.data),
  configuracion: () => http.get('/alertas/configuracion').then((r) => r.data.datos),
  guardarConfiguracion: (clave, valor) =>
    http.put(`/alertas/configuracion/${clave}`, { valor }).then((r) => r.data.datos),
};

/* ---------------- Bitácora ---------------- */
export const apiBitacora = {
  listar: (params = {}) => http.get('/bitacora', { params }).then((r) => r.data),
  catalogos: () => http.get('/bitacora/catalogos').then((r) => r.data.datos),
};

/* ---------------- Exportación ---------------- */
export const apiExportar = {
  disponibles: () => http.get('/exportar').then((r) => r.data.datos),

  /**
   * Descarga el reporte pedido. El navegador no puede seguir un enlace
   * directo porque el token va en la cabecera, así que se baja el archivo
   * como blob y se dispara la descarga a mano.
   */
  async descargar(reporte, formato = 'pdf', params = {}) {
    const respuesta = await http.get(`/exportar/${reporte}`, {
      params: { ...params, formato },
      responseType: 'blob',
    });

    const cabecera = respuesta.headers['content-disposition'] || '';
    const coincidencia = cabecera.match(/filename="?([^"]+)"?/);
    const nombre = coincidencia ? coincidencia[1] : `${reporte}.${formato}`;

    const url = URL.createObjectURL(new Blob([respuesta.data]));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);

    return nombre;
  },
};
