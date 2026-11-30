import axios from "axios";

const defaultApiBaseUrl = "http://localhost:4000/api/v1";
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const apiBaseUrl = configuredApiBaseUrl && configuredApiBaseUrl.trim().length > 0 ? configuredApiBaseUrl : defaultApiBaseUrl;

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json"
  }
});
