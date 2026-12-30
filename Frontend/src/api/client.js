import axios from "axios";

const AUTH_ENDPOINTS = ["/auth/login", "/auth/register"];

let redirecting = false;

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || "";
    const isAuthRequest = AUTH_ENDPOINTS.some((endpoint) => url.startsWith(endpoint));
    const hadAuthorization = Boolean(err.config?.headers?.Authorization);

    if (status === 401 && !isAuthRequest && hadAuthorization) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (typeof window !== "undefined" && window.location.pathname !== "/login" && !redirecting) {
        redirecting = true;
        window.location.assign("/login");
      }
    }
    return Promise.reject(err);
  }
);

export default client;
