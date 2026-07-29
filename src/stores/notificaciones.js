import { defineStore } from 'pinia';

let contador = 0;

export const useNotificaciones = defineStore('notificaciones', {
  state: () => ({ lista: [] }),

  actions: {
    mostrar(mensaje, tipo = 'exito', duracion = 4000) {
      const id = ++contador;
      this.lista.push({ id, mensaje, tipo });
      setTimeout(() => this.cerrar(id), duracion);
    },
    exito(mensaje) {
      this.mostrar(mensaje, 'exito');
    },
    error(mensaje) {
      this.mostrar(mensaje, 'error', 6000);
    },
    aviso(mensaje) {
      this.mostrar(mensaje, 'aviso', 5000);
    },
    cerrar(id) {
      this.lista = this.lista.filter((n) => n.id !== id);
    },
  },
});
