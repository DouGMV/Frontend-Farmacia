import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
});

// Adjunta el token guardado en cada petición
http.interceptors.request.use((config) => {
  const token = localStorage.getItem('farmacia_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Normaliza los errores del API a un mensaje legible
http.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      localStorage.removeItem('farmacia_token');
      localStorage.removeItem('farmacia_usuario');
      if (window.location.hash !== '#/login') window.location.href = '/#/login';
    }

    const datos = error.response?.data;
    const mensaje =
      datos?.detalles?.[0]?.mensaje ||
      datos?.mensaje ||
      error.message ||
      'No se pudo conectar con el servidor';

    return Promise.reject(Object.assign(new Error(mensaje), { detalles: datos?.detalles || null }));
  }
);

export default http;
