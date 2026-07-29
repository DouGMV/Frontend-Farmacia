<script setup>
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiClientes } from '@/api/recursos';

const columnas = [
  { campo: 'nit_cliente', etiqueta: 'NIT', clase: 'mono' },
  { campo: 'nombre_cliente', etiqueta: 'Cliente' },
  { campo: 'telefono_cliente', etiqueta: 'Teléfono', clase: 'mono' },
  { campo: 'direccion_cliente', etiqueta: 'Dirección' },
  { campo: 'limite_credito', etiqueta: 'Límite de crédito', formato: 'quetzales', clase: 'num mono' },
  {
    campo: 'dias_credito',
    etiqueta: 'Plazo',
    clase: 'num mono',
    render: (c) => (c.dias_credito ? `${c.dias_credito} días` : '—'),
  },
];

const campos = [
  { campo: 'nombre_cliente', etiqueta: 'Nombre', tipo: 'texto', requerido: true, ancho: 'total' },
  { campo: 'nit_cliente', etiqueta: 'NIT', tipo: 'texto', porDefecto: 'CF', ayuda: 'Use CF si no factura.' },
  { campo: 'telefono_cliente', etiqueta: 'Teléfono', tipo: 'texto' },
  { campo: 'direccion_cliente', etiqueta: 'Dirección', tipo: 'texto', ancho: 'total' },
  {
    campo: 'limite_credito',
    etiqueta: 'Límite de crédito (Q)',
    tipo: 'decimal',
    porDefecto: 0,
    ayuda: 'Cero significa que el cliente no puede llevar al crédito.',
  },
  {
    campo: 'dias_credito',
    etiqueta: 'Días de plazo',
    tipo: 'numero',
    porDefecto: 0,
    ayuda: 'Días para pagar antes de que la cuenta se marque vencida.',
  },
];
</script>

<template>
  <CrudRecurso
    :api="apiClientes"
    singular="Cliente"
    pk="id_cliente"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar por nombre, NIT o teléfono…"
  />
</template>
