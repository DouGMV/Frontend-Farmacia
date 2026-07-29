<script setup>
import { ref, computed, onMounted } from 'vue';
import CrudRecurso from '@/components/CrudRecurso.vue';
import { apiUsuarios, apiRoles, apiEmpleados } from '@/api/recursos';
import { useNotificaciones } from '@/stores/notificaciones';

const notificaciones = useNotificaciones();
const roles = ref([]);
const empleados = ref([]);

const columnas = [
  { campo: 'username', etiqueta: 'Usuario', clase: 'mono' },
  {
    campo: 'empleado',
    etiqueta: 'Empleado',
    render: (r) =>
      r.empleado ? `${r.empleado.nombre_empleado} ${r.empleado.apellido_empleado}` : '—',
  },
  { campo: 'rol.nombre_rol', etiqueta: 'Rol', chip: () => 'chip-azul' },
  {
    campo: 'activo',
    etiqueta: 'Estado',
    render: (r) => (r.activo ? 'Activo' : 'Desactivado'),
    chip: (r) => (r.activo ? 'chip-verde' : 'chip-gris'),
  },
];

const campos = computed(() => [
  {
    campo: 'empleado_id',
    etiqueta: 'Empleado',
    tipo: 'select',
    requerido: true,
    opciones: empleados.value.map((e) => ({
      valor: e.id_empleado,
      etiqueta: `${e.nombre_empleado} ${e.apellido_empleado}`,
    })),
    ayuda: 'Cada empleado puede tener un solo usuario.',
  },
  {
    campo: 'rol_id',
    etiqueta: 'Rol',
    tipo: 'select',
    requerido: true,
    opciones: roles.value.map((r) => ({ valor: r.id_rol, etiqueta: r.nombre_rol })),
  },
  { campo: 'username', etiqueta: 'Nombre de usuario', tipo: 'texto', requerido: true },
  {
    campo: 'password',
    etiqueta: 'Contraseña',
    tipo: 'password',
    ayuda: 'Mínimo 8 caracteres. Al editar, déjela vacía para conservar la actual.',
  },
  { campo: 'activo', etiqueta: 'Acceso', tipo: 'checkbox', porDefecto: true, ayuda: 'Puede iniciar sesión' },
]);

onMounted(async () => {
  try {
    [roles.value, empleados.value] = await Promise.all([apiRoles.todos(), apiEmpleados.todos()]);
  } catch (error) {
    notificaciones.error(error.message);
  }
});
</script>

<template>
  <CrudRecurso
    :api="apiUsuarios"
    singular="Usuario"
    pk="id_usuario"
    :columnas="columnas"
    :campos="campos"
    texto-busqueda="Buscar usuario…"
    texto-eliminar="Desactivar"
  />
</template>
