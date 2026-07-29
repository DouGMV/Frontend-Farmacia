<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiCajas } from '@/api/recursos';

const columnas = [
  { campo: 'id_caja', etiqueta: '#', clase: 'num' },
  { campo: 'nombre_caja', etiqueta: 'Caja' },
  {
    campo: 'estado_caja',
    etiqueta: 'Estado',
    render: (r) => (r.estado_caja ? 'Disponible' : 'Fuera de servicio'),
    chip: (r) => (r.estado_caja ? 'chip-verde' : 'chip-gris'),
  },
];

const campos = [
  { campo: 'nombre_caja', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: 'total' },
  {
    campo: 'estado_caja',
    etiqueta: 'Disponibilidad',
    tipo: 'checkbox',
    porDefecto: true,
    ayuda: 'La caja puede usarse en el punto de venta',
    ancho: 'total',
  },
];
</script>

<template>
  <CrudRecurso
    :api="apiCajas"
    singular="Caja"
    pk="id_caja"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar caja…"
    texto-eliminar="Desactivar"
  />
</template>
