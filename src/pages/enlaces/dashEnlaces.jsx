import { useContext, useEffect, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PropTypes from 'prop-types';
import { FiArrowUpRight, FiCloud, FiDownload, FiGlobe, FiHeadphones, FiLock, FiMove, FiShoppingCart, FiWifi } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import AuthContext from '../../context/authContext';
import '../../styles/enlaces.css';
import { notify } from '../../utils/swal';

const accessLinks = [
  {
    title: 'Backups en Dropbox',
    category: 'Archivos',
    description: 'Cargá fotos, derrotas y logs, o consultá las carpetas de cada embarcación.',
    to: '/DropboxBackup',
    icon: FiCloud,
  },
  {
    title: 'Gestionar',
    category: 'Descargas',
    description: 'Accedé a las opciones de descarga e instalación del sistema.',
    to: '/Gestionar',
    icon: FiDownload,
  },
  {
    title: 'Compras DYB',
    category: 'Compras',
    description: 'Ingresá al sistema de compras de DYB y a sus herramientas administrativas.',
    to: '/comprasDYB',
    icon: FiShoppingCart,
  },
  {
    title: 'Compras VNA',
    category: 'Compras',
    description: 'Ingresá al sistema de compras de VNA y a sus herramientas administrativas.',
    to: '/comprasVNA',
    icon: FiShoppingCart,
  },
  {
    title: 'Compras Emepa',
    category: 'Compras',
    description: 'Ingresá al sistema de compras de Emepa y a sus herramientas administrativas.',
    to: '/comprasEmepa',
    icon: FiShoppingCart,
  },
  {
    title: 'Compras Hidrovia',
    category: 'Compras',
    description: 'Ingresá al sistema de compras de Hidrovia y a sus herramientas administrativas.',
    to: '/comprasHidrovia',
    icon: FiShoppingCart,
  },
  {
    title: 'Gestor de contraseñas',
    category: 'Seguridad',
    description: 'Abrí Bitwarden para guardar y administrar tus accesos.',
    to: '/GestorDeContraseñas',
    icon: FiLock,
  },
  {
    title: 'Ticketera Ears',
    category: 'Soporte técnico',
    description: 'Mesa de ayuda del servicio de outsourcing para el personal técnico.',
    to: '/earsTicketera',
    icon: FiHeadphones,
  },
  {
    title: 'Plataforma Kyte',
    category: 'Movistar',
    description: 'Accedé a la plataforma Kyte de Movistar Argentina.',
    to: 'https://kiteplatform-movistar-ar.telefonica.com/#/',
    external: true,
    icon: FiGlobe,
  },
  {
    title: 'Portal Instant On',
    category: 'Redes',
    description: 'Ingresá al portal de HPE Instant On para administrar tus redes y dispositivos.',
    to: 'https://portal.instant-on.hpe.com/login',
    external: true,
    icon: FiWifi,
  },
];

const getOrderStorageKey = (username) => `dyb-resource-links-order:${username || 'guest'}`;

const loadAccessLinksOrder = (username) => {
  try {
    const savedOrder = JSON.parse(localStorage.getItem(getOrderStorageKey(username)) || 'null');
    if (!Array.isArray(savedOrder)) return accessLinks;

    const linksByPath = new Map(accessLinks.map((link) => [link.to, link]));
    const orderedPaths = [...new Set(savedOrder.filter((path) => linksByPath.has(path)))];
    const orderedPathSet = new Set(orderedPaths);

    return [
      ...orderedPaths.map((path) => linksByPath.get(path)),
      ...accessLinks.filter((link) => !orderedPathSet.has(link.to)),
    ];
  } catch (error) {
    console.error('Error al cargar el orden de los accesos:', error);
    return accessLinks;
  }
};

const SortableAccessCard = ({ item }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.to });
  const transformStyle = CSS.Transform.toString(transform);
  const CardLink = item.external ? 'a' : Link;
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
          <span className="enlaces-portal-icon"><item.icon aria-hidden="true" /></span>
          <span className="enlaces-portal-category">{item.category}</span>
        </span>
        <h2>{item.title}</h2>
        <p>{item.description}</p>
        <span className="enlaces-portal-card-cta">
          Abrir recurso <FiArrowUpRight aria-hidden="true" />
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
    category: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    external: PropTypes.bool,
    icon: PropTypes.elementType.isRequired,
    title: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
  }).isRequired,
};

const DashEnlaces = () => {
  const { authUser } = useContext(AuthContext);
  const [orderedLinks, setOrderedLinks] = useState(() => loadAccessLinksOrder(authUser));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    setOrderedLinks(loadAccessLinksOrder(authUser));
  }, [authUser]);

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;

    const oldIndex = orderedLinks.findIndex((link) => link.to === active.id);
    const newIndex = orderedLinks.findIndex((link) => link.to === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const nextOrder = arrayMove(orderedLinks, oldIndex, newIndex);
    setOrderedLinks(nextOrder);

    try {
      localStorage.setItem(
        getOrderStorageKey(authUser),
        JSON.stringify(nextOrder.map((link) => link.to))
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
          <div className="enlaces-portal-meta" aria-label={`${accessLinks.length} accesos disponibles`}>
            <strong>{accessLinks.length}</strong>
            <span>accesos disponibles</span>
          </div>
        </section>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={orderedLinks.map((link) => link.to)} strategy={rectSortingStrategy}>
            <section className="enlaces-card-grid" aria-label="Herramientas y accesos">
              {orderedLinks.map((item) => (
                <SortableAccessCard key={item.to} item={item} />
              ))}
            </section>
          </SortableContext>
        </DndContext>
      </main>
    </div>
  );
};

export default DashEnlaces;
