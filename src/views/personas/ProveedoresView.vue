<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiProveedores } from '@/api/recursos';

const columnas = [
  { campo: 'nombre_empresa', etiqueta: 'Empresa' },
  { campo: 'contacto_nombre', etiqueta: 'Contacto' },
  { campo: 'telefono_contacto', etiqueta: 'Teléfono', clase: 'mono' },
  { campo: 'correo_contacto', etiqueta: 'Correo' },
];

const campos = [
  { campo: 'nombre_empresa', etiqueta: 'Empresa', tipo: 'texto', requerido: true, ancho: 'total' },
  { campo: 'contacto_nombre', etiqueta: 'Persona de contacto', tipo: 'texto' },
  { campo: 'telefono_contacto', etiqueta: 'Teléfono', tipo: 'texto', requerido: true },
  { campo: 'correo_contacto', etiqueta: 'Correo', tipo: 'texto', ancho: 'total' },
];
</script>

<template>
  <CrudRecurso
    :api="apiProveedores"
    singular="Proveedor"
    pk="id_proveedor"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar proveedor…"
  />
</template>
