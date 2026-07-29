<script setup></script>

<template>
  <div class="pantalla">
    <div>
      <p class="eyebrow">Error 404</p>
      <h1>Esta página no existe</h1>
      <p class="tenue">Puede que el enlace haya cambiado o que la dirección esté mal escrita.</p>
      <RouterLink :to="{ name: 'tablero' }" class="btn btn-primario">Volver al tablero</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.pantalla {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 24px;
  text-align: center;
}
h1 { margin: 6px 0 8px; }
.btn { margin-top: 18px; text-decoration: none; }
</style>
