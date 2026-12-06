import axios from 'axios';

const TOKEN_KEY = 'medicare_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// a production build without VITE_API_URL is served by the API itself, so it calls its own origin
const apiBase = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');

const api = axios.create({ baseURL: `${apiBase}/api` });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext registers this so an expired token anywhere logs the user out
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.startsWith('/auth/login');
    if (err.response?.status === 401 && !isLogin) onUnauthorized();
    return Promise.reject(err);
  },
);

export function errorMessage(err, fallback = 'Something went wrong, please try again') {
  if (!err.response) return 'Cannot reach the server. Is the backend running?';
  return err.response.data?.message || fallback;
}

// Files need the auth header, so a plain <a href> won't do: fetch the file as a blob and save it.
export async function downloadFile(path, params) {
  try {
    const res = await api.get(path, { params, responseType: 'blob' });
    const name = res.headers['content-disposition']?.match(/filename="([^"]+)"/)?.[1] ?? 'download';
    const url = URL.createObjectURL(res.data);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    // with responseType 'blob' the JSON error body arrives as a Blob as well
    if (err.response?.data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await err.response.data.text());
      } catch {
        err.response.data = {};
      }
    }
    throw err;
  }
}

export default api;
