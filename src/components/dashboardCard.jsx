import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import PropTypes from 'prop-types';
import config from '../config';

const toPageKey = (link = '') => {
  if (!link) return '';
  return link.charAt(0).toLowerCase() + link.slice(1);
};

// Misma lógica que userManagement.jsx: pageAccess[pageKey] es { access, order }
const getPageAccess = (pageAccess, pageKey) => {
  if (!pageAccess) return true;
  let entry;
  if (typeof pageAccess.get === 'function') {
    entry = pageAccess.get(pageKey);
  } else {
    entry = pageAccess[pageKey];
  }
  return entry && typeof entry === 'object' ? entry.access !== false : entry !== false;
};

export function DashboardCard({ title = 'titleXD', link = 'linkXD', text = 'textXD', icon: Icon }) {
  const navigate = useNavigate();
  const [hasAccess, setHasAccess] = useState(true);
  const [showAccessModal, setShowAccessModal] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const pageKey = toPageKey(link);

    const checkAccess = async () => {
      try {
        // 1) Identificar al usuario actual (igual que fetchCurrentUser en userManagement)
        const profileRes = await fetch(`${config.baseURL}/api/profile`, {
          method: 'GET',
          credentials: 'include',
        });
        if (!profileRes.ok) return;
        const profile = await profileRes.json();

        // 2) Cargar los usuarios con sus pageAccess (igual que loadUsers en userManagement)
        let pageAccess = profile.pageAccess || {};
        const usersRes = await fetch(`${config.baseURL}/api/admin/users`, {
          method: 'GET',
          credentials: 'include',
        });

        if (usersRes.ok) {
          const users = await usersRes.json();
          const currentUser = (users || []).find(
            (u) => String(u.id) === String(profile.id)
          );
          if (currentUser) {
            pageAccess = currentUser.pageAccess || {};
          }
        }

        // 3) Comparar el acceso a la ruta (igual que getPageAccess en userManagement)
        const allowed = getPageAccess(pageAccess, pageKey);
        if (isMounted) setHasAccess(allowed);
      } catch (error) {
        console.error('Error al verificar acceso de la tarjeta:', error);
      }
    };

    checkAccess();

    return () => {
      isMounted = false;
    };
  }, [link]);

  const handleNavigation = () => {
    if (!hasAccess) {
      setShowAccessModal(true);
      return;
    }
    navigate('/' + link);
  };

  const overlayStyle = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  };

  const modalStyle = {
    background: 'var(--color-bg-secondary, #1f2937)',
    color: 'var(--color-text-primary, #f9fafb)',
    borderRadius: 'var(--radius-lg, 12px)',
    padding: '24px 28px',
    maxWidth: '420px',
    width: '90%',
    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.4)',
    textAlign: 'center',
  };

  return (
    <>
      <div
        onClick={handleNavigation}
        className="section-box"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && handleNavigation()}
      >
        <div className="card-top-row">
          <div className="card-title-group">
            {Icon && <Icon className="card-icon" />}
            <h2 className="title-card">{title}</h2>
          </div>
          <FiArrowUpRight className="card-arrow" />
        </div>
        <p className="text-card" style={hasAccess ? undefined : { color: '#ef4444' }}>{text}</p>
      </div>

      {showAccessModal && (
        <div
          style={overlayStyle}
          onClick={(e) => {
            e.stopPropagation();
            setShowAccessModal(false);
          }}
        >
          <div
            style={modalStyle}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0, color: '#ef4444' }}>Acceso denegado</h3>
            <p>No tenés permisos para acceder a {title}.</p>
            <p>Solicitá acceso al administrador para poder ingresar a esta página.</p>
            <button
              type="button"
              onClick={() => setShowAccessModal(false)}
              style={{
                marginTop: '12px',
                padding: '8px 20px',
                background: 'var(--color-primary, #2563eb)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius-lg, 8px)',
                cursor: 'pointer',
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}

DashboardCard.propTypes = {
  title: PropTypes.string,
  link: PropTypes.string,
  text: PropTypes.string,
  icon: PropTypes.elementType,
};