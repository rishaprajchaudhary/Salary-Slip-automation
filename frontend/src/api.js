import axios from 'axios';

const API_BASE_URL = 'https://paysafe-backend-68ug.onrender.com/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // CRITICAL: Tells Axios to include HttpOnly cookies in cross-origin requests
  headers: {
    'Content-Type': 'application/json',
  }
});

// Request Interceptor: If a developer uses manual Authorization: Bearer, they can load it here
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: Automatically catches 403 Forbidden or 401 Unauthorized to trigger logouts
api.interceptors.response.use((response) => {
  return response;
}, (error) => {
  if (error.response && (error.response.status === 401 || error.response.status === 403)) {
    // If the token expires or is cleared, remove the client fallback token
    localStorage.removeItem('access_token');
    // We can dispatch an event or let App.jsx handle the logout redirection naturally
  }
  return Promise.reject(error);
});

export default api;
export { API_BASE_URL };
