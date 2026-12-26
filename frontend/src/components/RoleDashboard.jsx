import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import TeacherDashboard from '../views/teacher/TeacherDashboard';
import ExamPage from '../views/student/ExamPage';

const RoleDashboard = () => {
  const role = useSelector((state) => state.auth.userInfo?.role);
  if (role === 'admin') return <Navigate to="/admin" replace />;
  return role === 'student' ? <ExamPage /> : <TeacherDashboard />;
};

export default RoleDashboard;
