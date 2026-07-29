import { defineStore } from 'pinia';
import { apiCaja } from '@/api/recursos';

export const useCajaStore = defineStore('caja', {
  state: () => ({
    sesion: null,
    cargando: false,
  }),

  getters: {
    abierta: (state) => Boolean(state.sesion),
    nombreCaja: (state) => state.sesion?.caja?.nombre_caja || null,
  },

  actions: {
    async cargar() {
      this.cargando = true;
      try {
        this.sesion = await apiCaja.actual();
      } catch {
        this.sesion = null;
      } finally {
        this.cargando = false;
      }
    },
    limpiar() {
      this.sesion = null;
    },
  },
});
