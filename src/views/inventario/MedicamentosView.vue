<script setup>
import { ref, computed, onMounted } from 'vue';
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiMedicamentos, apiCategorias, apiPresentaciones } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';

const notificaciones = useNotificaciones();
const categorias = ref([]);
const presentaciones = ref([]);

const columnas = [
  { campo: 'nombre_comercial', etiqueta: 'Nombre comercial' },
  { campo: 'nombre_generico', etiqueta: 'Genérico' },
  { campo: 'concentracion', etiqueta: 'Concentración', clase: 'mono' },
  { campo: 'presentacion.nombre_presentacion', etiqueta: 'Presentación' },
  { campo: 'categoria.nombre_categoria_medicamento', etiqueta: 'Categoría' },
  { campo: 'precio_venta', etiqueta: 'Precio', formato: 'quetzales', clase: 'num mono' },
  {
    campo: 'requiere_receta',
    etiqueta: 'Receta',
    render: (r) => (r.requiere_receta ? 'Requiere' : 'Libre'),
    chip: (r) => (r.requiere_receta ? 'chip-ambar' : 'chip-gris'),
  },
  {
    campo: 'estado',
    etiqueta: 'Estado',
    render: (r) => (r.estado ? 'Activo' : 'Inactivo'),
    chip: (r) => (r.estado ? 'chip-verde' : 'chip-gris'),
  },
];

const campos = computed(() => [
  { campo: 'nombre_comercial', etiqueta: 'Nombre comercial', tipo: 'texto', requerido: true },
  { campo: 'nombre_generico', etiqueta: 'Nombre genérico', tipo: 'texto', requerido: true },
  {
    campo: 'categoria_medicamento_id',
    etiqueta: 'Categoría',
    tipo: 'select',
    requerido: true,
    opciones: categorias.value.map((c) => ({
      valor: c.id_categoria_medicamento,
      etiqueta: c.nombre_categoria_medicamento,
    })),
  },
  {
    campo: 'presentacion_id',
    etiqueta: 'Presentación',
    tipo: 'select',
    requerido: true,
    opciones: presentaciones.value.map((p) => ({
      valor: p.id_presentacion,
      etiqueta: p.nombre_presentacion,
    })),
  },
  {
    campo: 'concentracion',
    etiqueta: 'Concentración',
    tipo: 'texto',
    requerido: true,
    placeholder: '500 mg',
  },
  {
    campo: 'precio_venta',
    etiqueta: 'Precio de venta (Q)',
    tipo: 'numero',
    requerido: true,
    paso: '0.01',
    ayuda: 'IVA incluido.',
  },
  {
    campo: 'requiere_receta',
    etiqueta: 'Venta con receta',
    tipo: 'checkbox',
    ayuda: 'Exige receta médica',
  },
  { campo: 'estado', etiqueta: 'Estado', tipo: 'checkbox', porDefecto: true, ayuda: 'Disponible para la venta' },
]);

onMounted(async () => {
  try {
    [categorias.value, presentaciones.value] = await Promise.all([
      apiCategorias.todos(),
      apiPresentaciones.todos(),
    ]);
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <CrudRecurso
    :api="apiMedicamentos"
    singular="Medicamento"
    pk="id_medicamento"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar por nombre comercial o genérico…"
    texto-eliminar="Desactivar"
  />
</template>
