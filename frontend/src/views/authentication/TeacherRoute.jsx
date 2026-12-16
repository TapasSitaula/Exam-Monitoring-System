import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

const TeacherRoute = () => {
  const { userInfo } = useSelector((state) => state.auth);
  if (userInfo?.role === 'teacher') return <Outlet />;
  return <Navigate to={userInfo?.role === 'admin' ? '/admin' : '/auth/login'} replace />;
};
export default TeacherRoute;
