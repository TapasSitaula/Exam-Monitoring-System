import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

const StudentRoute = () => {
  const { userInfo } = useSelector((state) => state.auth);
  if (userInfo?.role === 'student') return <Outlet />;
  return <Navigate to={userInfo?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
};

export default StudentRoute;
