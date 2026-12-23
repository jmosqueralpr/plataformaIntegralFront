import { useEffect, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PropTypes from 'prop-types';
import {
  FiArrowLeft,
  FiCloud,
  FiDatabase,
  FiDownload,
  FiEdit2,
  FiExternalLink,
  FiFileText,
  FiFolder,
  FiGlobe,
  FiHeadphones,
  FiLock,
  FiMapPin,
  FiMonitor,
  FiMove,
  FiPlus,
  FiSettings,
  FiShield,
  FiShoppingCart,
  FiTool,
  FiTruck,
  FiWifi,
  FiX,
} from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import config from '../../config';
import '../../styles/enlaces.css';
import '../../styles/manageResourceLinks.css';
import { confirmAction, notify } from '../../utils/swal';

const ICON_OPTIONS = [
  { value: 'cloud', label: 'Nube', component: FiCloud },
  { value: 'download', label: 'Descarga', component: FiDownload },
  { value: 'shoppingCart', label: 'Compras', component: FiShoppingCart },
  { value: 'lock', label: 'Seguridad', component: FiLock },
  { value: 'headphones', label: 'Soporte', component: FiHeadphones },
  { value: 'globe', label: 'Web', component: FiGlobe },
  { value: 'wifi', label: 'Redes', component: FiWifi },
  { value: 'fileText', label: 'Documentos', component: FiFileText },
  { value: 'folder', label: 'Carpetas', component: FiFolder },
  { value: 'settings', label: 'Configuración', component: FiSettings },
  { value: 'tool', label: 'Herramientas', component: FiTool },
  { value: 'database', label: 'Datos', component: FiDatabase },
  { value: 'truck', label: 'Logística', component: FiTruck },
  { value: 'shield', label: 'Protección', component: FiShield },
  { value: 'monitor', label: 'Sistema', component: FiMonitor },
  { value: 'mapPin', label: 'Ubicación', component: FiMapPin },
];

const INTERNAL_DESTINATIONS = [
  { value: '/DropboxBackup', label: 'Backups en Dropbox' },
  { value: '/Gestionar', label: 'Gestionar' },
  { value: '/comprasDYB', label: 'Compras DYB' },
  { value: '/comprasVNA', label: 'Compras VNA' },
  { value: '/comprasEmepa', label: 'Compras Emepa' },
  { value: '/comprasHidrovia', label: 'Compras Hidrovia' },
  { value: '/GestorDeContraseñas', label: 'Gestor de contraseñas' },
  { value: '/earsTicketera', label: 'Ticketera Ears' },
];

const EMPTY_FORM = {
  title: '',
  description: '',
  category: '',
  external: true,
  to: '',
  icon: 'globe',
  destinations: [],
  note: '',
};

const readResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Error ${response.status}: no se pudo completar la operación.`);
  }
  return data;
};

const SortableLinkRow = ({ item, onEdit, onToggleActive }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item._id });
  const Icon = ICON_OPTIONS.find((option) => option.value === item.icon)?.component || FiGlobe;
  const isCollection = item.destinations?.length > 0;

  return (
    <article
      ref={setNodeRef}
      className={`resource-link-row ${item.active ? '' : 'is-inactive'} ${isDragging ? 'is-dragging' : ''}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <button
        type="button"
        className="resource-link-drag-handle"
        {...attributes}
        {...listeners}
        aria-label={`Arrastrar para cambiar el orden de ${item.title}`}
        title="Arrastrá para cambiar el orden predeterminado"
      >
        <FiMove aria-hidden="true" />
      </button>
      <span className="resource-link-row-icon" aria-hidden="true"><Icon /></span>
      <div className="resource-link-row-copy">
        <div className="resource-link-row-title">
          <h2>{item.title}</h2>
          <span className={`resource-link-status ${item.active ? 'is-active' : ''}`}>
            {item.active ? 'Activo' : 'Oculto'}
          </span>
        </div>
        <p>{item.description}</p>
        <div className="resource-link-row-meta">
          <span>{item.category}</span>
          {isCollection ? (
            <span>{item.destinations.length} URL asociadas</span>
          ) : item.external ? (
            <a href={item.to} target="_blank" rel="noopener noreferrer">
              <FiExternalLink aria-hidden="true" /> Enlace externo
            </a>
          ) : (
            <span>Ruta interna: {item.to}</span>
          )}
        </div>
      </div>
      <div className="resource-link-row-actions">
        <button type="button" className="btn btn-secondary" onClick={() => onEdit(item)}>
          <FiEdit2 aria-hidden="true" /> Editar
        </button>
        <button
          type="button"
          className={`btn ${item.active ? 'btn-danger' : 'btn-success'}`}
          onClick={() => onToggleActive(item)}
        >
          {item.active ? 'Desactivar' : 'Activar'}
        </button>
      </div>
    </article>
  );
};

SortableLinkRow.propTypes = {
  item: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    active: PropTypes.bool.isRequired,
    category: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    external: PropTypes.bool.isRequired,
    icon: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
    destinations: PropTypes.arrayOf(PropTypes.shape({
      label: PropTypes.string.isRequired,
      description: PropTypes.string,
      url: PropTypes.string.isRequired,
    })),
  }).isRequired,
  onEdit: PropTypes.func.isRequired,
  onToggleActive: PropTypes.func.isRequired,
};

const ManageResourceLinks = () => {
  const navigate = useNavigate();
  const [links, setLinks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingError, setLoadingError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    let isCurrent = true;

    const fetchLinks = async () => {
      setIsLoading(true);
      setLoadingError('');
      try {
        const response = await fetch(`${config.baseURL}/api/admin/resource-links`, {
          credentials: 'include',
        });
        const data = await readResponse(response);
        if (!Array.isArray(data)) {
          throw new Error('La respuesta del catálogo de enlaces no es válida.');
        }
        const normalizedLinks = data.map((link) => ({ ...link, _id: String(link._id) }));
        if (isCurrent) setLinks(normalizedLinks);
      } catch (error) {
        console.error('Error al cargar los enlaces administrables:', error);
        if (isCurrent) setLoadingError(error.message || 'No se pudo cargar el catálogo de enlaces.');
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    fetchLinks();
    return () => {
      isCurrent = false;
    };
  }, [reloadKey]);

  const openNewLinkForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIsFormOpen(true);
  };

  const openEditForm = (link) => {
    setEditingId(link._id);
    setForm({
      title: link.title,
      description: link.description,
      category: link.category,
      external: link.external,
      to: link.to,
      icon: link.icon,
      destinations: (link.destinations || []).map((destination) => ({ ...destination })),
      note: link.note || '',
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    if (name === 'linkType') {
      setForm((current) => {
        if (value === 'multiple') {
          return {
            ...current,
            external: false,
            to: '',
            destinations: current.destinations.length
              ? current.destinations
              : [{ label: '', description: '', url: '' }],
          };
        }
        return {
          ...current,
          external: value === 'external',
          to: value === 'external' ? '' : INTERNAL_DESTINATIONS[0].value,
          destinations: [],
          note: '',
        };
      });
      return;
    }
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleDestinationChange = (index, field, value) => {
    setForm((current) => ({
      ...current,
      destinations: current.destinations.map((destination, destinationIndex) => (
        destinationIndex === index
          ? { ...destination, [field]: value }
          : destination
      )),
    }));
  };

  const addDestination = () => {
    setForm((current) => {
      if (current.destinations.length >= 20) return current;
      return {
        ...current,
        destinations: [...current.destinations, { label: '', description: '', url: '' }],
      };
    });
  };

  const removeDestination = (index) => {
    setForm((current) => {
      if (current.destinations.length <= 1) return current;
      return {
        ...current,
        destinations: current.destinations.filter((_, destinationIndex) => destinationIndex !== index),
      };
    });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const url = editingId
        ? `${config.baseURL}/api/admin/resource-links/${editingId}`
        : `${config.baseURL}/api/admin/resource-links`;
      const response = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          category: form.category,
          external: form.destinations.length ? false : form.external,
          to: form.destinations.length ? '' : form.to,
          icon: form.icon,
          destinations: form.destinations,
          note: form.note,
        }),
      });
      const data = await readResponse(response);
      const savedLink = { ...data.link, _id: String(data.link._id) };

      setLinks((current) => {
        if (editingId) {
          return current.map((link) => (link._id === editingId ? savedLink : link));
        }
        return [...current, savedLink].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      notify('success', editingId ? 'Enlace actualizado correctamente.' : 'Enlace agregado correctamente.');
      setIsFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (error) {
      console.error('Error al guardar el enlace:', error);
      notify('error', error.message || 'No se pudo guardar el enlace.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (link) => {
    if (link.active) {
      const confirmed = await confirmAction(
        `El enlace "${link.title}" dejará de mostrarse a los usuarios. Podés volver a activarlo más adelante.`
      );
      if (!confirmed) return;
    }

    try {
      const response = await fetch(`${config.baseURL}/api/admin/resource-links/${link._id}/active`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !link.active }),
      });
      const data = await readResponse(response);
      const updatedLink = { ...data.link, _id: String(data.link._id) };
      setLinks((current) => current.map((item) => (item._id === link._id ? updatedLink : item)));
      notify('success', updatedLink.active ? 'Enlace activado.' : 'Enlace desactivado.');
    } catch (error) {
      console.error('Error al cambiar el estado del enlace:', error);
      notify('error', error.message || 'No se pudo cambiar el estado del enlace.');
    }
  };

  const handleDragEnd = async ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIndex = links.findIndex((link) => link._id === String(active.id));
    const newIndex = links.findIndex((link) => link._id === String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;

    const previousLinks = links;
    const nextLinks = arrayMove(links, oldIndex, newIndex);
    setLinks(nextLinks);
    try {
      const response = await fetch(`${config.baseURL}/api/admin/resource-links/order`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: nextLinks.map((link) => link._id) }),
      });
      const data = await readResponse(response);
      setLinks(data.links.map((link) => ({ ...link, _id: String(link._id) })));
    } catch (error) {
      console.error('Error al guardar el orden predeterminado:', error);
      setLinks(previousLinks);
      notify('error', error.message || 'No se pudo guardar el orden predeterminado.');
    }
  };

  return (
    <div className="resource-link-admin-page">
      <main className="resource-link-admin-content">
        <button type="button" className="resource-link-back" onClick={() => navigate('/dashEnlaces')}>
          <FiArrowLeft aria-hidden="true" /> Volver a accesos y enlaces
        </button>

        <header className="resource-link-admin-header">
          <div>
            <span className="enlaces-eyebrow">Centro de recursos</span>
            <h1>Administrar enlaces</h1>
            <p>Agregá, editá, ordená u ocultá las tarjetas que se muestran en Accesos y enlaces.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openNewLinkForm}>
            <FiPlus aria-hidden="true" /> Nuevo enlace
          </button>
        </header>

        <section className="resource-link-admin-list" aria-label="Catálogo de enlaces">
          <div className="resource-link-admin-list-heading">
            <h2>Catálogo</h2>
            <span>Arrastrá las tarjetas para cambiar el orden predeterminado.</span>
          </div>

          {isLoading && <p className="resource-link-admin-message" role="status">Cargando catálogo...</p>}
          {!isLoading && loadingError && (
            <div className="resource-link-admin-message is-error" role="alert">
              <span>{loadingError}</span>
              <button type="button" className="btn btn-secondary" onClick={() => setReloadKey((key) => key + 1)}>
                Reintentar
              </button>
            </div>
          )}
          {!isLoading && !loadingError && links.length === 0 && (
            <p className="resource-link-admin-message">El catálogo no tiene enlaces.</p>
          )}
          {!isLoading && !loadingError && links.length > 0 && (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={links.map((link) => link._id)} strategy={verticalListSortingStrategy}>
                <div className="resource-link-admin-rows">
                  {links.map((link) => (
                    <SortableLinkRow
                      key={link._id}
                      item={link}
                      onEdit={openEditForm}
                      onToggleActive={handleToggleActive}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </section>
      </main>

      {isFormOpen && (
        <div
          className="resource-link-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section className="resource-link-modal" role="dialog" aria-modal="true" aria-labelledby="resource-link-form-title">
            <header className="resource-link-modal-header">
              <div>
                <span className="enlaces-eyebrow">Catálogo</span>
                <h2 id="resource-link-form-title">{editingId ? 'Editar enlace' : 'Nuevo enlace'}</h2>
              </div>
              <button type="button" className="resource-link-modal-close" onClick={closeForm} aria-label="Cerrar">
                ×
              </button>
            </header>
            <form className="resource-link-form" onSubmit={handleSave}>
              <label>
                <span>Título</span>
                <input name="title" value={form.title} onChange={handleFormChange} maxLength="80" required />
              </label>
              <label>
                <span>Descripción</span>
                <textarea name="description" value={form.description} onChange={handleFormChange} maxLength="240" rows="3" required />
              </label>
              <label>
                <span>Categoría</span>
                <input name="category" value={form.category} onChange={handleFormChange} maxLength="40" required />
              </label>
              <fieldset className="resource-link-icon-fieldset">
                <legend>Ícono de la tarjeta</legend>
                <p>Seleccioná el ícono que se verá junto al título del enlace.</p>
                <div className="resource-link-icon-options">
                  {ICON_OPTIONS.map(({ value, label, component: Icon }) => (
                    <button
                      type="button"
                      key={value}
                      className={`resource-link-icon-option ${form.icon === value ? 'is-selected' : ''}`}
                      onClick={() => setForm((current) => ({ ...current, icon: value }))}
                      aria-pressed={form.icon === value}
                      aria-label={`Usar ícono ${label}`}
                      title={label}
                    >
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                <span>Tipo de destino</span>
                <select
                  name="linkType"
                  value={form.destinations.length ? 'multiple' : form.external ? 'external' : 'internal'}
                  onChange={handleFormChange}
                >
                  <option value="external">Enlace externo</option>
                  <option value="internal">Página de la plataforma</option>
                  <option value="multiple">Varios enlaces URL</option>
                </select>
              </label>
              {form.destinations.length > 0 ? (
                <div className="resource-link-destination-editor">
                  <div className="resource-link-destination-heading">
                    <div>
                      <strong>URLs de esta tarjeta</strong>
                      <p>Al abrir la tarjeta, el usuario podrá elegir uno de estos destinos.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={addDestination}
                      disabled={form.destinations.length >= 20}
                    >
                      <FiPlus aria-hidden="true" /> Agregar URL
                    </button>
                  </div>
                  {form.destinations.map((destination, index) => (
                    <fieldset className="resource-link-destination-fields" key={`destination-${index}`}>
                      <legend>Opción {index + 1}</legend>
                      <button
                        type="button"
                        className="resource-link-destination-remove"
                        onClick={() => removeDestination(index)}
                        disabled={form.destinations.length <= 1}
                        aria-label={`Quitar opción ${index + 1}`}
                        title="Quitar esta URL"
                      >
                        <FiX aria-hidden="true" />
                      </button>
                      <label>
                        <span>Nombre de la opción</span>
                        <input
                          value={destination.label}
                          onChange={(event) => handleDestinationChange(index, 'label', event.target.value)}
                          maxLength="80"
                          required
                        />
                      </label>
                      <label>
                        <span>Descripción (opcional)</span>
                        <input
                          value={destination.description || ''}
                          onChange={(event) => handleDestinationChange(index, 'description', event.target.value)}
                          maxLength="240"
                        />
                      </label>
                      <label>
                        <span>URL</span>
                        <input
                          type="url"
                          value={destination.url}
                          onChange={(event) => handleDestinationChange(index, 'url', event.target.value)}
                          placeholder="https://sitio.ejemplo.com"
                          maxLength="500"
                          required
                        />
                      </label>
                    </fieldset>
                  ))}
                  <label>
                    <span>Nota de la página de opciones (opcional)</span>
                    <textarea name="note" value={form.note} onChange={handleFormChange} maxLength="500" rows="2" />
                  </label>
                </div>
              ) : form.external ? (
                <label>
                  <span>URL</span>
                  <input
                    type="url"
                    name="to"
                    value={form.to}
                    onChange={handleFormChange}
                    placeholder="https://sitio.ejemplo.com"
                    required
                  />
                </label>
              ) : (
                <label>
                  <span>Página</span>
                  <select name="to" value={form.to} onChange={handleFormChange} required>
                    {INTERNAL_DESTINATIONS.map((destination) => (
                      <option key={destination.value} value={destination.value}>{destination.label}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="resource-link-form-actions">
                <button type="button" className="btn btn-secondary" onClick={closeForm} disabled={isSaving}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  {isSaving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear enlace'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default ManageResourceLinks;
