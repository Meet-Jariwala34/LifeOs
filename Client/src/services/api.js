import axios from 'axios';
import { resolveApiUrl } from '../config/apiUrl.mjs';
import { readSession, clearSession } from './session';

const API = axios.create({
  baseURL: resolveApiUrl(import.meta.env.VITE_API_BACKEND_URL, { production: import.meta.env.PROD }),
  timeout: 20000
});

API.interceptors.request.use(config => {
  const session = readSession();
  if (session) config.headers.Authorization = `Bearer ${session.token}`;
  return config;
});
API.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !error.config?.url?.endsWith('/auth/login')) {
    clearSession();
  }
  return Promise.reject(error);
});
export default API;
