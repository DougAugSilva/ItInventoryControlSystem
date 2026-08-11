import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Equipment from './pages/Equipment';
import ItemAspects from './pages/ItemAspects';
import Purchases from './pages/Purchases';
import Users from './pages/Users';
import DeleteUserConfirm from './pages/DeleteUserConfirm';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/register" element={<Home />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route
            path="/item-aspects"
            element={
              <AdminRoute>
                <ItemAspects />
              </AdminRoute>
            }
          />
          <Route
            path="/purchases"
            element={
              <AdminRoute>
                <Purchases />
              </AdminRoute>
            }
          />
          <Route
            path="/users"
            element={
              <AdminRoute>
                <Users />
              </AdminRoute>
            }
          />
          <Route
            path="/users/:id/delete"
            element={
              <AdminRoute>
                <DeleteUserConfirm />
              </AdminRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
