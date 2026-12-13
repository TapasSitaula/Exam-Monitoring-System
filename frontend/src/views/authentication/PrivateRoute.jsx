import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

const PrivateRoute = () => {
  const { userInfo } = useSelector((state) => state.auth);
  return userInfo?.role === 'admin'
    ? <Outlet />
    : <Navigate to="/auth/admin-login" replace />;
};
export default PrivateRoute;
