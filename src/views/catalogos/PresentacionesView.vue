<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiPresentaciones } from '@/api/recursos';

const columnas = [
  { campo: 'id_presentacion', etiqueta: '#', clase: 'num' },
  { campo: 'nombre_presentacion', etiqueta: 'Presentación' },
];

const campos = [
  {
    campo: 'nombre_presentacion',
    etiqueta: 'Nombre',
    tipo: 'texto',
    requerido: true,
    ancho: 'total',
    ayuda: 'Ejemplos: Tableta, Jarabe, Inyectable.',
  },
];
</script>

<template>
  <CrudRecurso
    :api="apiPresentaciones"
    singular="Presentación"
    pk="id_presentacion"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar presentación…"
  />
</template>
