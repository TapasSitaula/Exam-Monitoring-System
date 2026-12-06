import axios from 'axios';
import store from './store';
import { logout } from './slices/authSlice';

const API_URL = process.env.REACT_APP_BACKEND_URL || '';
console.log(API_URL);

const axiosInstance = axios.create({
  baseURL: API_URL,
  // you can add other defaults here if needed
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && store.getState().auth?.userInfo) {
      store.dispatch(logout());
    }
    return Promise.reject(error);
  },
);

export default axiosInstance;
