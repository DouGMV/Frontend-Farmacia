# Sistema de Farmacia — Frontend

Interfaz construida con **Vue 3 (Composition API) + Vite + Pinia + Vue Router**.
Es la capa de vistas del sistema; toda la lógica de negocio vive en el backend.

---

## Puesta en marcha

```bash
npm install
cp .env.example .env
npm run dev
```

Abre en `http://localhost:5173`. Levante el backend primero, en el puerto 3000.

Vite proxea `/api` hacia `http://localhost:3000`, así que en desarrollo no hay
problemas de CORS. Para apuntar a otro servidor, cambie `VITE_API_URL` en `.env`.

```bash
npm run build     # genera dist/
npm run preview   # sirve dist/ localmente
```

---

## Estructura

```
farmacia-frontend/
├── index.html                  Carga las fuentes IBM Plex
├── vite.config.js              Alias @ → src, proxy del API
└── src/
    ├── main.js
    ├── App.vue
    ├── assets/styles/main.css  Tokens de diseño y estilos base
    ├── api/
    │   ├── http.js             Axios + interceptores (token, errores, 401)
    │   ├── recursos.js         Un objeto por recurso del API
    │   └── formato.js          Quetzales, fechas, días restantes
    ├── stores/                 Pinia
    │   ├── auth.js             Sesión, rol, permisos
    │   ├── caja.js             Sesión de caja abierta
    │   └── notificaciones.js   Avisos flotantes
    ├── router/index.js         Rutas + guardas por rol
    ├── components/
    │   ├── CrudRecurso.vue     Pantalla de mantenimiento genérica
    │   ├── layout/             AppLayout · BarraLateral · BarraSuperior
    │   └── ui/                 ModalBase · Confirmación · Paginación · …
    └── views/
        ├── LoginView.vue
        ├── TableroView.vue
        ├── ReportesView.vue
        ├── ventas/             PuntoDeVenta · Historial · Comprobante
        ├── caja/               ControlCaja
        ├── inventario/         Medicamentos · Lotes · Alertas · Promociones
        ├── compras/            Registrar · Historial · Órdenes
        ├── personas/           Clientes · Proveedores · Empleados
        ├── catalogos/          Categorías · Presentaciones · Métodos · Cajas
        └── seguridad/          Usuarios · Roles
```

### `CrudRecurso.vue`

Las pantallas de mantenimiento son casi idénticas entre sí, así que se declaran
en vez de escribirse. Una vista completa se ve así:

```vue
<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiClientes } from '@/api/recursos';

const columnas = [
  { campo: 'nit_cliente', etiqueta: 'NIT', clase: 'mono' },
  { campo: 'nombre_cliente', etiqueta: 'Cliente' },
];

const campos = [
  { campo: 'nombre_cliente', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
  { campo: 'nit_cliente', etiqueta: 'NIT', tipo: 'texto', porDefecto: 'CF' },
];
</script>

<template>
  <CrudRecurso :api="apiClientes" singular="Cliente" pk="id_cliente"
               :columnas="columnas" :campos="campos" />
</template>
```

El componente resuelve tabla, formulario modal, búsqueda con retardo,
paginación, validación y confirmación de borrado.

**Opciones de columna:** `campo` (admite rutas anidadas como
`categoria.nombre_categoria_medicamento`), `etiqueta`, `clase` (`num`, `mono`),
`formato` (`quetzales`, `fecha`, `fechaHora`, `numero`), `render(registro)` para
texto calculado y `chip(registro)` para devolver la clase del distintivo.

**Tipos de campo:** `texto`, `numero`, `fecha`, `fecha-hora`, `password`,
`select` (con `opciones: [{ valor, etiqueta }]`), `checkbox`, `textarea`.
Modificadores: `requerido`, `porDefecto`, `ayuda`, `paso`, `placeholder`,
`ancho: 'total'`, `soloAlCrear`.

---

## Pantallas con lógica propia

**Punto de venta.** Buscador por nombre comercial o genérico; al elegir un
medicamento se listan sus lotes vendibles en orden FEFO, con el vencimiento
codificado por color. El carrito consulta la promoción vigente de cada producto
para que el cajero vea el precio final antes de cobrar — el backend recalcula
todo al guardar, así que el descuento nunca depende del navegador. El modal de
cobro calcula el cambio en vivo.

**Control de caja.** Apertura con fondo, arqueo en tiempo real (fondo + cobros
en efectivo = lo que debe haber en gaveta) y cierre que compara contra el conteo
físico, marcando sobrante o faltante.

**Órdenes de compra.** Captura por líneas de lo que se le pide al proveedor, con
cantidad y costo estimado. El detalle muestra una barra de avance con lo recibido
contra lo solicitado, y por línea cuánto queda pendiente. Las líneas que ya
recibieron mercadería quedan bloqueadas para que no se puedan borrar ni reducir.


**Punto de venta.** Además del carrito, ahora resuelve tres cosas que antes no
tenían lugar. Si el carrito lleva un medicamento de venta controlada aparece una
banda ámbar que exige registrar la receta con médico y colegiado; el aviso salta
antes de abrir el cobro, para que el cajero no descubra el problema con el
cliente enfrente. Un selector de condición de pago permite vender al crédito,
mostrando el disponible del cliente en vivo. Y el botón «Suspender» guarda el
carrito con una referencia libre para retomarlo después; al recuperarlo se
revalida contra el inventario del momento y se avisa qué líneas se descartaron
y cuáles cambiaron de precio.

**Devoluciones.** Se busca la venta por número y se elige qué líneas devolver y
en qué cantidad, con el tope de lo que aún no se ha devuelto. Cada línea tiene un
interruptor «Al stock»: desmarcarlo reembolsa al cliente sin regresar el producto
a la estantería, que es lo correcto cuando vuelve dañado o vencido.

**Ajustes de inventario.** Registra merma, daño, robo y bajas por vencimiento con
motivo y responsable. En modo conteo físico se escribe cuántas unidades se
encontraron y la diferencia se calcula sola. Hay un atajo para dar de baja de
golpe todos los lotes vencidos con existencia.

**Control de caja.** El arqueo dejó de suponer que la gaveta solo se mueve por
ventas: ahora resta retiros, gastos y devoluciones en efectivo, y suma los abonos
de clientes. Los movimientos del turno se listan abajo y se pueden anular
mientras la caja siga abierta. El botón «Corte X» muestra el arqueo parcial sin
cerrar, y lo descarga en PDF.

**Cartera.** Dos pantallas, cuentas por cobrar y por pagar, cada una con su
historial de abonos y un formulario que muestra el saldo que quedará.

**Alertas.** Lista de vencimientos, existencias bajas y cuentas por vencer,
ordenada por severidad. El contador de alertas sin revisar aparece en el menú
lateral y se refresca cada cinco minutos.

**Bitácora.** Registro de auditoría con filtros por entidad, acción, usuario y
fecha. Los eventos que guardan datos muestran el antes y el después lado a lado.

**Recuperación de contraseña.** Dos pantallas públicas: una pide el correo y otra
recibe el enlace. Como no hay servidor de correo configurado, la primera muestra
el enlace generado para entregarlo a mano.

**Exportación.** El componente `BotonExportar` aparece en reportes, cartera y
ajustes; despliega los tres formatos y descarga el archivo. Como el token va en
la cabecera, el navegador no puede seguir un enlace directo: se baja como blob y
se dispara la descarga a mano.

**Registrar compra.** Captura por filas: medicamento, código de lote,
vencimiento, cantidad y costo. Al guardar, cada línea crea o alimenta su lote.
Si se elige una orden de compra —o se llega desde el botón «Recibir» de una
orden— las líneas se precargan con lo que todavía está pendiente y su costo
estimado; solo hay que completar lote y vencimiento, que la orden no puede saber.
Cada línea avisa si excede lo pedido o si el medicamento no venía en la orden.

**Alertas de inventario.** Lotes por vencer con umbral configurable y
medicamentos con existencia baja.

**Reportes.** Cuatro pestañas: ventas por día, más vendidos, inventario
valorizado y clientes frecuentes.

---

## Notas de diseño

- **Color.** Verde clínico (`#10715C`) sobre lienzo frío. El ámbar y el rojo se
  reservan para vencimientos y faltantes: si algo está en color de alerta, es
  porque exige una acción.
- **Tipografía.** IBM Plex Sans para la interfaz e IBM Plex Mono con cifras
  tabulares para precios, cantidades, NIT y códigos de lote. Los números se
  alinean en columna y se comparan de un vistazo.
- **El tique.** El panel derecho del punto de venta imita un comprobante real:
  filetes punteados, monto en grande, totales al pie. Es el único elemento con
  personalidad marcada; el resto se mantiene sobrio a propósito.
- **Accesibilidad.** Foco visible en todos los controles, `aria-modal` en los
  diálogos, cierre con `Escape` y `prefers-reduced-motion` respetado.

Si desea cambiar la paleta, edite las variables al inicio de
`src/assets/styles/main.css`; todo el sistema las hereda.

---

## Roles

La barra lateral y las rutas se filtran solo con lo que el rol puede ver. Es una
comodidad de la interfaz, no una medida de seguridad: los permisos reales se
aplican en el backend.

| Rol           | Ve                                                     |
| ------------- | ------------------------------------------------------ |
| ADMINISTRADOR | Todo                                                   |
| FARMACEUTICO  | Todo salvo usuarios, roles, empleados y métodos de pago |
| CAJERO        | Tablero, punto de venta, ventas, caja, clientes, alertas |
