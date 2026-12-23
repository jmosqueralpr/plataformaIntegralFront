import { useContext, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import AuthContext from '../context/authContext';
import config from '../config';

/**
 * Componente que protege rutas verificando:
 * 1. Que el usuario esté autenticado
 * 2. Que el usuario tenga isActive = true
 * 3. Que el usuario tenga acceso a la página específica (pageAccess)
 */
const ProtectedRoute = ({ element, pageKey, allowedRoles }) => {
  const { isAuthenticated } = useContext(AuthContext);
  const [pageAccess, setPageAccess] = useState({});
  const [isActive, setIsActive] = useState(true);
  const [role, setRole] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [accessExpired, setAccessExpired] = useState(false);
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

        const data = await response.json();
        if (response.ok) {
          setPageAccess(data.pageAccess || {});
          setIsActive(data.isActive !== false);
          setRole(data.role || null);
        } else {
          setMustChangePassword(data.mustChangePassword === true);
          setSessionExpired(response.status === 401);
          setAccessExpired(data.accessExpired === true);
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

  if (sessionExpired) {
    return <Navigate to="/" replace />;
  }

  if (mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  if (accessExpired) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <h2>Período de acceso vencido</h2>
        <p>Contactá a un administrador para solicitar una extensión del acceso.</p>
      </div>
    );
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

  // Si la ruta requiere roles específicos y el usuario no los cumple, denegar acceso
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const normalizedRole = String(role || '').toLowerCase().replace(/[_\s]+/g, '');
    const allowed = allowedRoles.some(
      (r) => String(r || '').toLowerCase().replace(/[_\s]+/g, '') === normalizedRole
    );

    if (!allowed) {
      return (
        <div style={{ padding: '40px', textAlign: 'center' }}>
          <h2>Acceso denegado</h2>
          <p>Esta página está restringida y no tenés permisos para verla.</p>
          <p>Contactá al administrador para solicitar acceso.</p>
        </div>
      );
    }
  }

  // Si no hay pageKey (ruta pública), permitir acceso
  if (!pageKey) {
    return element;
  }

  // Verificar acceso a la página específica
  const pagePermission = pageAccess[pageKey];
  const hasAccess = pagePermission === undefined
    || (typeof pagePermission === 'object'
      ? pagePermission?.access !== false
      : pagePermission !== false);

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

ProtectedRoute.propTypes = {
  element: PropTypes.node.isRequired,
  pageKey: PropTypes.string,
  allowedRoles: PropTypes.arrayOf(PropTypes.string),
};

export default ProtectedRoute;