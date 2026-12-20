import Studio from '../components/Studio';
import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Navigate } from 'react-router-dom';
import AdminDashboard from './dashboards/AdminDashboard';
import TrainerDashboard from './dashboards/TrainerDashboard';
import StudentDashboard from './dashboards/StudentDashboard';
import Navbar from '../components/Navbar';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { refreshData } = useData();

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  if (!user) return <Navigate to="/" />;

  return (
    <div className="app-container">
      <Navbar />
      <div className="page-container">
        {user.role === 'admin' && <AdminDashboard />}
        {user.role === 'trainer' && <><Studio/><TrainerDashboard /></>}
        {user.role === 'student' && <StudentDashboard />}
      </div>
    </div>
  );
};

export default Dashboard;
