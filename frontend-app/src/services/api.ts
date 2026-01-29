import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Match backend route structure
export const scheduleEmail = (data: any) => api.post('/api/schedule-email', data);
export const bulkSchedule = (formData: FormData) => api.post('/api/bulk-schedule', formData, {
  headers: {
    'Content-Type': 'multipart/form-data',
  },
});
export const getJobs = () => api.get('/api/jobs');
export const getSenders = () => api.get('/api/senders');
export const createSender = (data: any) => api.post('/api/senders', data);

export default api;
