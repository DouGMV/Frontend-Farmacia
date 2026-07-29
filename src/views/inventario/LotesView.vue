<script setup>
import { ref, computed, onMounted } from 'vue';
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiLotes, apiMedicamentos } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';
import { diasDesdeHoy } from '@/api/formato';

const notificaciones = useNotificaciones();
const medicamentos = ref([]);

/** El color del lote codifica cuánto le queda de vida útil. */
function colorVencimiento(lote) {
  const dias = diasDesdeHoy(lote.fecha_vencimiento);
  if (dias < 0) return 'chip-rojo';
  if (dias <= 30) return 'chip-rojo';
  if (dias <= 90) return 'chip-ambar';
  return 'chip-verde';
}

function textoVencimiento(lote) {
  const dias = diasDesdeHoy(lote.fecha_vencimiento);
  if (dias < 0) return `Vencido hace ${Math.abs(dias)} d`;
  if (dias === 0) return 'Vence hoy';
  return `${dias} d`;
}

const columnas = [
  { campo: 'codigo_lote', etiqueta: 'Lote', clase: 'mono' },
  { campo: 'medicamento.nombre_comercial', etiqueta: 'Medicamento' },
  { campo: 'medicamento.concentracion', etiqueta: 'Concentración', clase: 'mono' },
  { campo: 'fecha_vencimiento', etiqueta: 'Vence', formato: 'fecha' },
  { campo: 'vida', etiqueta: 'Vida útil', render: textoVencimiento, chip: colorVencimiento },
  { campo: 'stock_actual', etiqueta: 'Existencia', clase: 'num mono' },
  {
    campo: 'estado',
    etiqueta: 'Estado',
    render: (r) => (r.estado ? 'Activo' : 'Bloqueado'),
    chip: (r) => (r.estado ? 'chip-verde' : 'chip-gris'),
  },
];

const campos = computed(() => [
  {
    campo: 'medicamento_id',
    etiqueta: 'Medicamento',
    tipo: 'select',
    requerido: true,
    ancho: 'total',
    opciones: medicamentos.value.map((m) => ({
      valor: m.id_medicamento,
      etiqueta: `${m.nombre_comercial} — ${m.nombre_generico} ${m.concentracion}`,
    })),
  },
  { campo: 'codigo_lote', etiqueta: 'Código de lote', tipo: 'texto', requerido: true },
  { campo: 'fecha_vencimiento', etiqueta: 'Fecha de vencimiento', tipo: 'fecha', requerido: true },
  {
    campo: 'stock_actual',
    etiqueta: 'Existencia',
    tipo: 'numero',
    requerido: true,
    porDefecto: 0,
    ayuda: 'El ingreso normal de mercadería se hace desde Compras.',
  },
  {
    campo: 'estado',
    etiqueta: 'Disponibilidad',
    tipo: 'checkbox',
    porDefecto: true,
    ayuda: 'El lote puede venderse',
  },
]);

onMounted(async () => {
  try {
    medicamentos.value = await apiMedicamentos.todos({ estado: true });
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <CrudRecurso
    :api="apiLotes"
    singular="Lote"
    pk="id_lote"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar por código de lote…"
    texto-eliminar="Bloquear"
  />
</template>
