import { useContext, useEffect, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PropTypes from 'prop-types';
import {
  FiArrowUpRight,
  FiCloud,
  FiDatabase,
  FiDownload,
  FiFileText,
  FiFolder,
  FiGlobe,
  FiHeadphones,
  FiLink,
  FiLock,
  FiMapPin,
  FiMonitor,
  FiMove,
  FiSettings,
  FiShield,
  FiShoppingCart,
  FiTool,
  FiTruck,
  FiWifi,
} from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import AuthContext from '../../context/authContext';
import config from '../../config';
import '../../styles/enlaces.css';
import { notify } from '../../utils/swal';

const LINK_ICONS = {
  cloud: FiCloud,
  download: FiDownload,
  shoppingCart: FiShoppingCart,
  lock: FiLock,
  headphones: FiHeadphones,
  globe: FiGlobe,
  wifi: FiWifi,
  fileText: FiFileText,
  folder: FiFolder,
  settings: FiSettings,
  tool: FiTool,
  database: FiDatabase,
  truck: FiTruck,
  shield: FiShield,
  monitor: FiMonitor,
  mapPin: FiMapPin,
};

const getOrderStorageKey = (username) => `dyb-resource-links-order:${username || 'guest'}`;

const loadAccessLinksOrder = (username, links) => {
  try {
    const savedOrder = JSON.parse(localStorage.getItem(getOrderStorageKey(username)) || 'null');
    if (!Array.isArray(savedOrder)) return links;

    const linksById = new Map(links.map((link) => [link._id, link]));
    const idByDestination = new Map(
      links.flatMap((link) => [
        [link.to, link._id],
        ...(link.legacyTo ? [[link.legacyTo, link._id]] : []),
      ])
    );
    const orderedIds = [...new Set(savedOrder
      .map((savedId) => (linksById.has(savedId) ? savedId : idByDestination.get(savedId)))
      .filter(Boolean))];
    const orderedIdSet = new Set(orderedIds);

    return [
      ...orderedIds.map((id) => linksById.get(id)),
      ...links.filter((link) => !orderedIdSet.has(link._id)),
    ];
  } catch (error) {
    console.error('Error al cargar el orden de los accesos:', error);
    return links;
  }
};

const SortableAccessCard = ({ item }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item._id });
  const transformStyle = CSS.Transform.toString(transform);
  const CardLink = item.external ? 'a' : Link;
  const Icon = LINK_ICONS[item.icon] || FiLink;
  const cardLinkProps = item.external
    ? { href: item.to, target: '_blank', rel: 'noopener noreferrer' }
    : { to: item.to };

  return (
    <article
      ref={setNodeRef}
      className={`enlaces-sortable-card ${isDragging ? 'is-dragging' : ''}`}
      style={{
        transform: isDragging && transformStyle ? `${transformStyle} scale(1.025)` : transformStyle,
        transition,
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <CardLink className="enlaces-portal-card" {...cardLinkProps}>
        <span className="enlaces-portal-card-top">
          <span className="enlaces-portal-icon"><Icon aria-hidden="true" /></span>
          <span className="enlaces-portal-category">{item.category}</span>
        </span>
        <h2>{item.title}</h2>
        <p>{item.description}</p>
        <span className="enlaces-portal-card-cta">
          {item.isCollection ? 'Ver opciones' : 'Abrir recurso'} <FiArrowUpRight aria-hidden="true" />
        </span>
      </CardLink>
      <button
        type="button"
        className="enlaces-card-drag-handle"
        {...attributes}
        {...listeners}
        aria-label={`Arrastrar para reordenar: ${item.title}`}
        title="Arrastrá para reordenar"
      >
        <FiMove aria-hidden="true" />
      </button>
    </article>
  );
};

SortableAccessCard.propTypes = {
  item: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    external: PropTypes.bool.isRequired,
    icon: PropTypes.string.isRequired,
    isCollection: PropTypes.bool,
    title: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
  }).isRequired,
};

const DashEnlaces = () => {
  const { authUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [orderedLinks, setOrderedLinks] = useState([]);
  const [canManageLinks, setCanManageLinks] = useState(false);
  const [isLoadingLinks, setIsLoadingLinks] = useState(true);
  const [linksError, setLinksError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    let isCurrent = true;

    const fetchLinks = async () => {
      setIsLoadingLinks(true);
      setLinksError('');
      try {
        const response = await fetch(`${config.baseURL}/api/resource-links`, {
          credentials: 'include',
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'No se pudieron cargar los accesos.');
        }
        if (!Array.isArray(data)) {
          throw new Error('La respuesta del catálogo de enlaces no es válida.');
        }

        const links = data.map((link) => ({ ...link, _id: String(link._id) }));
        if (isCurrent) setOrderedLinks(loadAccessLinksOrder(authUser, links));
      } catch (error) {
        console.error('Error al cargar los accesos:', error);
        if (isCurrent) setLinksError(error.message || 'No se pudieron cargar los accesos.');
      } finally {
        if (isCurrent) setIsLoadingLinks(false);
      }
    };

    fetchLinks();
    return () => {
      isCurrent = false;
    };
  }, [authUser, reloadKey]);

  useEffect(() => {
    let isCurrent = true;

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${config.baseURL}/api/profile`, {
          credentials: 'include',
        });
        if (!response.ok) {
          throw new Error('No se pudo consultar el perfil del usuario.');
        }
        const profile = await response.json();
        const role = String(profile.role || '').toLowerCase().replace(/[_\s]+/g, '');
        if (isCurrent) setCanManageLinks(role === 'admin' || role === 'superadmin');
      } catch (error) {
        console.error('Error al consultar el perfil para administrar enlaces:', error);
        if (isCurrent) setCanManageLinks(false);
      }
    };

    fetchProfile();
    return () => {
      isCurrent = false;
    };
  }, [authUser]);

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;

    const oldIndex = orderedLinks.findIndex((link) => link._id === String(active.id));
    const newIndex = orderedLinks.findIndex((link) => link._id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const nextOrder = arrayMove(orderedLinks, oldIndex, newIndex);
    setOrderedLinks(nextOrder);

    try {
      localStorage.setItem(
        getOrderStorageKey(authUser),
        JSON.stringify(nextOrder.map((link) => link._id))
      );
    } catch (error) {
      console.error('Error al guardar el orden de los accesos:', error);
      notify('warning', 'No se pudo guardar el orden de los accesos en este navegador.');
    }
  };

  return (
    <div className="enlaces-page enlaces-portal">
      <main className="enlaces-content enlaces-main">
        <section className="enlaces-portal-hero">
          <div className="enlaces-portal-hero-copy">
            <span className="enlaces-eyebrow">Centro de recursos</span>
            <h1>Accesos y enlaces</h1>
            <p>Encontrá en un solo lugar las herramientas, descargas y carpetas que usás en tu trabajo diario.</p>
          </div>
          <div className="enlaces-portal-actions">
            <div className="enlaces-portal-meta" aria-label={`${orderedLinks.length} accesos disponibles`}>
              <strong>{orderedLinks.length}</strong>
              <span>accesos disponibles</span>
            </div>
            {canManageLinks && (
              <button
                type="button"
                className="btn btn-primary enlaces-admin-button"
                onClick={() => navigate('/manageResourceLinks')}
              >
                Administrar enlaces
              </button>
            )}
          </div>
        </section>

        {isLoadingLinks && <p className="enlaces-status" role="status">Cargando accesos...</p>}
        {!isLoadingLinks && linksError && (
          <div className="enlaces-status enlaces-status-error" role="alert">
            <span>{linksError}</span>
            <button type="button" className="btn btn-secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Reintentar
            </button>
          </div>
        )}
        {!isLoadingLinks && !linksError && orderedLinks.length === 0 && (
          <p className="enlaces-status">No hay enlaces activos disponibles.</p>
        )}
        {!isLoadingLinks && !linksError && orderedLinks.length > 0 && (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={orderedLinks.map((link) => link._id)} strategy={rectSortingStrategy}>
              <section className="enlaces-card-grid" aria-label="Herramientas y accesos">
                {orderedLinks.map((item) => (
                  <SortableAccessCard key={item._id} item={item} />
                ))}
              </section>
            </SortableContext>
          </DndContext>
        )}
      </main>
    </div>
  );
};

export default DashEnlaces;
