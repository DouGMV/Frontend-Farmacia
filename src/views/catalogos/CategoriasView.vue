<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiCategorias } from '@/api/recursos';

const columnas = [
  { campo: 'id_categoria_medicamento', etiqueta: '#', clase: 'num' },
  { campo: 'nombre_categoria_medicamento', etiqueta: 'Categoría' },
  { campo: 'descripcion_categoria_medicamento', etiqueta: 'Descripción' },
];

const campos = [
  { campo: 'nombre_categoria_medicamento', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: 'total' },
  { campo: 'descripcion_categoria_medicamento', etiqueta: 'Descripción', tipo: 'textarea', ancho: 'total' },
];
</script>

<template>
  <CrudRecurso
    :api="apiCategorias"
    singular="Categoría"
    pk="id_categoria_medicamento"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar categoría…"
  />
</template>
