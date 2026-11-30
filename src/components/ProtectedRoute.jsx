import { useContext, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import AuthContext from '../context/authContext';
import config from '../config';

/**
 * Componente que protege rutas verificando:
 * 1. Que el usuario esté autenticado
 * 2. Que el usuario tenga isActive = true
 * 3. Que el usuario tenga acceso a la página específica (pageAccess)
 */
const ProtectedRoute = ({ element, pageKey }) => {
  const { isAuthenticated, authUser } = useContext(AuthContext);
  const [pageAccess, setPageAccess] = useState({});
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserPermissions = async () => {
      if (!isAuthenticated) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${config.baseURL}/api/profile`, {
          method: 'GET',
          credentials: 'include',
        });

        if (response.ok) {
          const data = await response.json();
          setPageAccess(data.pageAccess || {});
          setIsActive(data.isActive !== false);
        } else {
          setPageAccess({});
          setIsActive(false);
        }
      } catch (error) {
        console.error('Error al cargar permisos de usuario:', error);
        setPageAccess({});
        setIsActive(false);
      } finally {
        setLoading(false);
      }
    };

    fetchUserPermissions();
  }, [isAuthenticated]);

  // Si aún se están cargando los permisos, mostrar loading
  if (loading) {
    return null; // O un spinner si se prefiere
  }

  // Si no está autenticado, redirigir al login
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Si el usuario está deshabilitado, mostrar mensaje de acceso denegado
  if (isActive === false) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#ef4444' }}>
        <h2>Cuenta deshabilitada</h2>
        <p>Tu cuenta ha sido deshabilitada por el administrador.</p>
        <p>Contactá al soporte para solicitar la reactivación.</p>
      </div>
    );
  }

  // Si no hay pageKey (ruta pública), permitir acceso
  if (!pageKey) {
    return element;
  }

  // Verificar acceso a la página específica
  const hasAccess = pageAccess[pageKey] !== false;

  if (!hasAccess) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <h2>Acceso denegado</h2>
        <p>No tenés permisos para acceder a esta página.</p>
        <p>Contactá al administrador para solicitar acceso.</p>
      </div>
    );
  }

  return element;
};

export default ProtectedRoute;