import { defineStore } from 'pinia';
import { apiAuth } from '@/api/recursos';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('farmacia_token') || null,
    usuario: JSON.parse(localStorage.getItem('farmacia_usuario') || 'null'),
    cargando: false,
  }),

  getters: {
    autenticado: (state) => Boolean(state.token),
    rol: (state) => state.usuario?.rol?.nombre_rol || null,
    nombre: (state) =>
      state.usuario?.empleado
        ? `${state.usuario.empleado.nombre_empleado} ${state.usuario.empleado.apellido_empleado}`
        : state.usuario?.username || '',
    iniciales: (state) => {
      const e = state.usuario?.empleado;
      if (!e) return (state.usuario?.username || '?').slice(0, 2).toUpperCase();
      return `${e.nombre_empleado[0]}${e.apellido_empleado[0]}`.toUpperCase();
    },
  },

  actions: {
    esRol(...roles) {
      return roles.includes(this.rol);
    },

    async iniciarSesion(credenciales) {
      this.cargando = true;
      try {
        const { token, usuario } = await apiAuth.login(credenciales);
        this.token = token;
        this.usuario = usuario;
        localStorage.setItem('farmacia_token', token);
        localStorage.setItem('farmacia_usuario', JSON.stringify(usuario));
        return usuario;
      } finally {
        this.cargando = false;
      }
    },

    async refrescarPerfil() {
      if (!this.token) return;
      try {
        this.usuario = await apiAuth.perfil();
        localStorage.setItem('farmacia_usuario', JSON.stringify(this.usuario));
      } catch {
        this.cerrarSesion();
      }
    },

    cerrarSesion() {
      this.token = null;
      this.usuario = null;
      localStorage.removeItem('farmacia_token');
      localStorage.removeItem('farmacia_usuario');
    },
  },
});
