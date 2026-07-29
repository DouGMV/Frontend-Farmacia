<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiEmpleados } from '@/api/recursos';

const columnas = [
  { campo: 'dpi', etiqueta: 'DPI', clase: 'mono' },
  { campo: 'nombre_empleado', etiqueta: 'Nombre' },
  { campo: 'apellido_empleado', etiqueta: 'Apellido' },
  { campo: 'telefono_empleado', etiqueta: 'Teléfono', clase: 'mono' },
  { campo: 'correo_empleado', etiqueta: 'Correo' },
];

const campos = [
  { campo: 'nombre_empleado', etiqueta: 'Nombre', tipo: 'texto', requerido: true },
  { campo: 'apellido_empleado', etiqueta: 'Apellido', tipo: 'texto', requerido: true },
  { campo: 'dpi', etiqueta: 'DPI', tipo: 'texto', requerido: true, ayuda: '13 dígitos, sin espacios.' },
  { campo: 'telefono_empleado', etiqueta: 'Teléfono', tipo: 'texto' },
  { campo: 'correo_empleado', etiqueta: 'Correo', tipo: 'texto', ancho: 'total' },
];
</script>

<template>
  <CrudRecurso
    :api="apiEmpleados"
    singular="Empleado"
    pk="id_empleado"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar por nombre o DPI…"
  />
</template>
