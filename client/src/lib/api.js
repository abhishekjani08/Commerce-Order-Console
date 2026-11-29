import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 });

/** Extracts a user-friendly message from an API/network error. */
export function errorMessage(err) {
  const apiError = err?.response?.data?.error;
  if (apiError?.message) return apiError.message;
  if (err?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (!err?.response) return 'Unable to reach the server. Check that the API is running.';
  return 'Something went wrong. Please try again.';
}

export const errorCode = (err) => err?.response?.data?.error?.code;
export const errorDetails = (err) => err?.response?.data?.error?.details;

export const getProducts = () => api.get('/products').then((r) => r.data.data);
export const getOrders = (params) => api.get('/orders', { params }).then((r) => r.data);
export const getOrder = (id) => api.get(`/orders/${id}`).then((r) => r.data.data);
export const getOrderStats = () => api.get('/orders/stats').then((r) => r.data.data);
export const createOrder = (items) => api.post('/orders', { items }).then((r) => r.data.data);
export const updateOrderStatus = (id, status) =>
  api.patch(`/orders/${id}/status`, { status }).then((r) => r.data.data);
