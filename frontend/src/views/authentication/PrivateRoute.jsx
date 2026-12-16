import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

const PrivateRoute = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const isAllowedRole = userInfo?.role === 'teacher' || userInfo?.role === 'admin';
  return isAllowedRole ? <Outlet /> : <Navigate to="/auth/login" replace />;
};
export default PrivateRoute;
