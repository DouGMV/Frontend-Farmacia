<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiRoles } from '@/api/recursos';

const columnas = [
  { campo: 'id_rol', etiqueta: '#', clase: 'num' },
  { campo: 'nombre_rol', etiqueta: 'Rol' },
  { campo: 'descripcion_rol', etiqueta: 'Descripción' },
];

const campos = [
  {
    campo: 'nombre_rol',
    etiqueta: 'Nombre',
    tipo: 'texto',
    requerido: true,
    ancho: 'total',
    ayuda: 'El sistema reconoce ADMINISTRADOR, FARMACEUTICO y CAJERO.',
  },
  { campo: 'descripcion_rol', etiqueta: 'Descripción', tipo: 'textarea', ancho: 'total' },
];
</script>

<template>
  <CrudRecurso
    :api="apiRoles"
    singular="Rol"
    pk="id_rol"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar rol…"
  />
</template>
