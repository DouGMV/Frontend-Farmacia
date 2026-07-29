<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiMetodosPago } from '@/api/recursos';

const columnas = [
  { campo: 'id_metodo_pago', etiqueta: '#', clase: 'num' },
  { campo: 'nombre_metodo_pago', etiqueta: 'Método de pago' },
];

const campos = [
  { campo: 'nombre_metodo_pago', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: 'total' },
];
</script>

<template>
  <CrudRecurso
    :api="apiMetodosPago"
    singular="Método de pago"
    pk="id_metodo_pago"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar método…"
  />
</template>
