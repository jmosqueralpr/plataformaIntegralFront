import { useState, useEffect, useContext, useRef, useMemo, useCallback } from 'react';
import TaskCard from '../components/TaskCard';
import '../styles/taskManager.css';
import AuthContext from '../context/authContext';
import config from '../../src/config';
import Swal from 'sweetalert2';

const notify = (icon, title) =>
  Swal.fire({
    toast: true,
    position: 'top-end',
    icon,
    title,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
  });

const priorityRank = {
  Urgente: 4,
  Alta: 3,
  Media: 2,
  Baja: 1,
};

const VALID_STATUSES = ['No iniciada', 'En proceso', 'Finalizada'];
const TASK_PHOTO_ACCEPT = '.jpg,.jpeg,.png,.webp';

const normalizeStatus = (status) => {
  if (status === 'En curso') return 'En proceso';
  return VALID_STATUSES.includes(status) ? status : 'No iniciada';
};

const getLocalDateString = () => {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const TaskManager = () => {
  const [selectedTask, setSelectedTask] = useState(null);
  const [results, setResults] = useState([]);
  const { authUser } = useContext(AuthContext);
  const [assignedUsers, setAssignedUsers] = useState([]);
  const [assignUserId, setAssignUserId] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [priorityFilter, setPriorityFilter] = useState('Todas');
  const [showCompleted, setShowCompleted] = useState(false);
  const [page, setPage] = useState(1);
  const pageRef = useRef(page);
  pageRef.current = page;
  const pageSize = 20;
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const debounceTimerRef = useRef(null);
  const [photoUrls, setPhotoUrls] = useState({});
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [pendingPhotoUrls, setPendingPhotoUrls] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const taskPhotoInputRef = useRef(null);

  const getDefaultTask = () => ({
    id: null,
    _id: undefined,
    title: '',
    description: '',
    creator: authUser || '',
    assignedTo: [],
    sendWhatsAppOwner: false,
    sendWhatsAppAssignedTo: false,
    notifyAssignedTime: '10:00',
    notifyAssignedDate: getLocalDateString(),
    status: 'No iniciada',
    importance: 'Media',
    photos: [],
  });

  const searchAssignedUsers = async () => {
    try {
      const response = await fetch(`${config.baseURL}/api/find-users`, {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setAssignedUsers((data || []).map((u) => (typeof u === 'string' ? u : u.username)));
    } catch (error) {
      notify('error', 'No se pudieron cargar los usuarios asignables');
      console.error('Error en la búsqueda de usuarios:', error);
    }
  };

  const handleSearch = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(pageRef.current),
        limit: String(pageSize),
        ...(searchQuery && { search: searchQuery }),
        ...(statusFilter !== 'Todos' && { status: statusFilter }),
        ...(priorityFilter !== 'Todas' && { priority: priorityFilter }),
        ...(showCompleted !== undefined && { showCompleted: String(showCompleted) }),
      });

      const response = await fetch(`${config.baseURL}/api/tasks?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setResults(data.tasks || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 0);
    } catch (error) {
      notify('error', 'No se pudieron cargar las tareas');
      console.error('Error al buscar tareas:', error);
    } finally {
      setLoading(false);
    }
  }, [pageSize, searchQuery, statusFilter, priorityFilter, showCompleted]);

  useEffect(() => {
    const fetchData = async () => {
      await handleSearch();
      await searchAssignedUsers();
    };

    fetchData();
  }, [authUser, handleSearch]);

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const timer = setTimeout(() => {
      setPage(1);
      handleSearch();
    }, 300);
    debounceTimerRef.current = timer;
    return () => clearTimeout(timer);
  }, [searchQuery, handleSearch]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, priorityFilter, showCompleted]);

  useEffect(() => {
    handleSearch();
  }, [page, handleSearch]);

  useEffect(() => {
    document.body.classList.toggle('modal-open', Boolean(selectedTask));

    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [selectedTask]);

  useEffect(() => {
    let active = true;
    const objectUrls = [];
    const photos = selectedTask?.photos || [];

    const loadPhotoContent = async () => {
      const entries = await Promise.all(photos.map(async (photo) => {
        try {
          const response = await fetch(
            `${config.baseURL}/api/task/${selectedTask._id}/photos/${photo._id}/content`,
            { credentials: 'include' }
          );
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const objectUrl = URL.createObjectURL(await response.blob());
          objectUrls.push(objectUrl);
          return [photo._id, objectUrl];
        } catch (error) {
          console.error(`No se pudo cargar la imagen ${photo.originalName}:`, error);
          return null;
        }
      }));

      if (active) {
        setPhotoUrls(Object.fromEntries(entries.filter(Boolean)));
        if (entries.some((entry) => !entry)) {
          notify('warning', 'No se pudieron mostrar algunas imágenes de la tarea.');
        }
      } else {
        objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
      }
    };

    setPhotoUrls({});
    if (selectedTask?._id && photos.length) loadPhotoContent();

    return () => {
      active = false;
      objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    };
  }, [selectedTask?._id, selectedTask?.photos]);

  useEffect(() => {
    const objectUrls = pendingPhotos.map((file) => URL.createObjectURL(file));
    setPendingPhotoUrls(objectUrls);
    return () => objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
  }, [pendingPhotos]);

  useEffect(() => {
    if (!selectedPhoto) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedPhoto]);

  const getTaskDueValue = useCallback((task) => {
    if (!task?.notifyAssignedDate) return Number.MAX_SAFE_INTEGER;

    const dueDate = new Date(`${task.notifyAssignedDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return dueDate.getTime() - today.getTime();
  }, []);

  const sortTasks = useCallback((taskList) => {
    return [...taskList].sort((a, b) => {
      const aPriority = priorityRank[a.importance] || 0;
      const bPriority = priorityRank[b.importance] || 0;

      if (bPriority !== aPriority) {
        return bPriority - aPriority;
      }

      return getTaskDueValue(a) - getTaskDueValue(b);
    });
  }, [getTaskDueValue]);

  const myTasks = useMemo(() => sortTasks(
    results.filter((task) => String(task.creator) === String(authUser))
  ), [results, authUser, sortTasks]);

  const assignedTasks = useMemo(() => sortTasks(
    results.filter((task) => String(task.creator) !== String(authUser))
  ), [results, authUser, sortTasks]);

  const isNewTask =
    selectedTask &&
    (selectedTask.id === null || selectedTask._id === undefined || selectedTask._id === null);

  const openModal = (task) => {
    setPendingPhotos([]);
    setSelectedPhoto(null);
    setSelectedTask(
      task
        ? {
            ...task,
            status: normalizeStatus(task.status),
            assignedTo: Array.isArray(task.assignedTo) ? task.assignedTo : [],
            photos: Array.isArray(task.photos) ? task.photos : [],
          }
        : getDefaultTask()
    );
  };

  const closeModal = () => {
    setPendingPhotos([]);
    setSelectedPhoto(null);
    setSelectedTask(null);
  };

  const uploadTaskPhotos = async (taskId, files, showSuccess = true) => {
    const selectedFiles = Array.from(files || []);
    if (!selectedFiles.length) return true;

    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append('photos', file));
    setUploadingPhotos(true);

    try {
      const response = await fetch(`${config.baseURL}/api/task/${taskId}/photos`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudieron guardar las imágenes.');

      setSelectedTask((previous) => (
        previous?._id === taskId ? { ...previous, photos: data.photos } : previous
      ));
      setResults((previous) => previous.map((task) => (
        task._id === taskId ? { ...task, photos: data.photos } : task
      )));
      setPendingPhotos((previous) => previous.filter((file) => !selectedFiles.includes(file)));

      if (data.cleanupWarning) {
        notify('warning', data.cleanupWarning);
      } else if (showSuccess) {
        notify('success', selectedFiles.length === 1 ? 'Imagen cargada correctamente.' : 'Imágenes cargadas correctamente.');
      }
      return true;
    } catch (error) {
      console.error('Error al subir imágenes de la tarea:', error);
      return false;
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleTaskPhotoSelection = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    if (files.length > 10 || (!selectedTask?._id && pendingPhotos.length + files.length > 10)) {
      notify('warning', 'Podés agregar hasta 10 imágenes por vez y hasta 10 antes de crear la tarea.');
      return;
    }

    const invalidFile = files.find((file) => (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      || file.size > 10 * 1024 * 1024
    ));
    if (invalidFile) {
      notify('error', 'Usá imágenes JPG, PNG o WebP de hasta 10 MB cada una.');
      return;
    }

    if (selectedTask?._id) {
      const uploaded = await uploadTaskPhotos(selectedTask._id, files);
      if (!uploaded) {
        setPendingPhotos(files);
        notify('error', 'No se pudieron subir las imágenes. Podés reintentarlo desde la galería.');
      }
      return;
    }

    setPendingPhotos((previous) => [...previous, ...files]);
  };

  const retryPendingPhotoUpload = async () => {
    if (!selectedTask?._id || !pendingPhotos.length) return;
    const uploaded = await uploadTaskPhotos(selectedTask._id, pendingPhotos);
    if (!uploaded) notify('error', 'No se pudieron subir las imágenes. Intentá nuevamente.');
  };

  const addAssignedUser = () => {
    const value = assignUserId?.trim();

    if (!value) return;

    if (!assignedUsers.includes(value)) {
      notify('warning', 'Ese usuario no está disponible para asignar');
      return;
    }

    const currentAssigned = Array.isArray(selectedTask.assignedTo) ? selectedTask.assignedTo : [];

    if (!currentAssigned.includes(value)) {
      setSelectedTask({
        ...selectedTask,
        assignedTo: [...currentAssigned, value],
      });
    }

    setAssignUserId('');
  };

  const createTask = async () => {
    if (!selectedTask.title?.trim() || !selectedTask.description?.trim()) {
      notify('warning', 'Completá el título y la descripción antes de guardar.');
      return;
    }

    try {
      const response = await fetch(`${config.baseURL}/api/task`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: selectedTask.title,
          description: selectedTask.description,
          creator: authUser || selectedTask.creator || '',
          assignedTo: selectedTask.assignedTo || [],
          sendWhatsAppOwner: selectedTask.sendWhatsAppOwner,
          sendWhatsAppAssignedTo: selectedTask.sendWhatsAppAssignedTo,
          notifyAssignedDate: selectedTask.notifyAssignedDate,
          notifyAssignedTime: selectedTask.notifyAssignedTime,
          status: selectedTask.status,
          importance: selectedTask.importance,
        }),
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const newTask = { ...(await response.json()), photos: [] };
      setResults((prevResults) => [newTask, ...prevResults]);
      setSelectedTask(newTask);

      if (pendingPhotos.length) {
        const photosUploaded = await uploadTaskPhotos(newTask._id, pendingPhotos, false);
        if (!photosUploaded) {
          notify('warning', 'La tarea se creó; las imágenes quedaron pendientes. Podés reintentarlo desde la galería.');
          return;
        }
      }

      closeModal();
      notify('success', 'Tarea creada correctamente');
    } catch (error) {
      notify('error', 'No se pudo crear la tarea');
      console.error('Error al crear la tarea:', error);
    }
  };

  const confirmAction = (message) =>
    Swal.fire({
      title: message,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Confirmar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
    }).then((result) => result.isConfirmed);

  const deleteTaskPhoto = async (photo) => {
    const confirmed = await confirmAction(`¿Eliminar la imagen "${photo.originalName}"?`);
    if (!confirmed) return;

    try {
      const response = await fetch(
        `${config.baseURL}/api/task/${selectedTask._id}/photos/${photo._id}`,
        {
          method: 'DELETE',
          credentials: 'include'
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo eliminar la imagen.');

      setSelectedTask((previous) => (
        previous?._id === selectedTask._id ? { ...previous, photos: data.photos } : previous
      ));
      setResults((previous) => previous.map((task) => (
        task._id === selectedTask._id ? { ...task, photos: data.photos } : task
      )));
      setSelectedPhoto((previous) => (previous?._id === photo._id ? null : previous));

      if (data.cleanupWarning) notify('warning', data.cleanupWarning);
      else notify('success', 'Imagen eliminada correctamente.');
    } catch (error) {
      notify('error', error.message || 'No se pudo eliminar la imagen.');
      console.error('Error al eliminar imagen de tarea:', error);
    }
  };

  const updateTask = async () => {
    if (!selectedTask || !selectedTask._id) {
      notify('error', 'No hay una tarea válida para actualizar.');
      return;
    }

    const confirmed = await confirmAction(
      'La información de la tarea cambiará permanentemente. ¿Deseás continuar?'
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${config.baseURL}/api/task/${selectedTask._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: selectedTask.title,
          description: selectedTask.description,
          creator: selectedTask.creator,
          assignedTo: selectedTask.assignedTo || [],
          sendWhatsAppOwner: selectedTask.sendWhatsAppOwner,
          sendWhatsAppAssignedTo: selectedTask.sendWhatsAppAssignedTo,
          notifyAssignedDate: selectedTask.notifyAssignedDate,
          notifyAssignedTime: selectedTask.notifyAssignedTime,
          status: selectedTask.status,
          importance: selectedTask.importance,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || `Error ${response.status}`);
      }

      const updatedTask = await response.json();
      setResults((prevResults) =>
        prevResults.map((task) => (task._id === updatedTask._id ? updatedTask : task))
      );
      setSelectedTask(updatedTask);

      if (pendingPhotos.length) {
        const photosUploaded = await uploadTaskPhotos(updatedTask._id, pendingPhotos, false);
        if (!photosUploaded) {
          notify('warning', 'Los cambios se guardaron; las imágenes siguen pendientes. Podés reintentarlo desde la galería.');
          return;
        }
      }

      closeModal();
      notify('success', 'Tarea actualizada correctamente');
    } catch (error) {
      notify('error', 'No se pudo actualizar la tarea');
      console.error('Error al actualizar la tarea:', error);
    }
  };

  const deleteTask = async (taskId) => {
    const confirmed = await confirmAction(
      'La tarea se eliminará permanentemente. ¿Estás seguro?'
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${config.baseURL}/api/task/${taskId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || `Error ${response.status}`);
      }

      const data = await response.json();
      setResults((prevResults) => prevResults.filter((task) => task._id !== taskId));
      closeModal();
      if (data.cleanupWarning) notify('warning', data.cleanupWarning);
      else notify('success', 'Tarea eliminada');
    } catch (error) {
      notify('error', 'No se pudo eliminar la tarea');
      console.error('Error al eliminar la tarea:', error);
    }
  };

  const handleUpdateCreate = async () => {
    if (isNewTask) {
      await createTask();
      await handleSearch();
      return;
    }

    await updateTask();
    await handleSearch();
  };

  const handleQuickStatusChange = async (task, nextStatus) => {
    if (!task?._id) return;

    try {
      const response = await fetch(`${config.baseURL}/api/task/${task._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...task,
          status: nextStatus,
        }),
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const updatedTask = await response.json();
      setResults((prevResults) =>
        prevResults.map((item) => (item._id === updatedTask._id ? updatedTask : item))
      );
      notify('success', `Estado actualizado a ${nextStatus}`);
    } catch (error) {
      notify('error', 'No se pudo cambiar el estado');
      console.error('Error al cambiar el estado:', error);
    }
  };

  const taskPhotos = Array.isArray(selectedTask?.photos) ? selectedTask.photos : [];
  const selectedPhotoUrl = selectedPhoto?.pendingFile
    ? pendingPhotoUrls[pendingPhotos.indexOf(selectedPhoto.pendingFile)]
    : selectedPhoto
      ? photoUrls[selectedPhoto._id]
      : '';
  const photoActionLabel = uploadingPhotos
    ? 'Subiendo…'
    : selectedTask?._id && pendingPhotos.length
      ? 'Reintentar carga'
      : pendingPhotos.length
        ? 'Agregar más'
        : 'Agregar imágenes';

  return (
    <div className="task-manager-container">
      <header className="task-header">
        <div>
          <p className="eyebrow">Panel operativo</p>
          <h1 className="expiration-title-header">Gestor de tareas</h1>
        </div>
        <button
          type="button"
          className="btn btn-elevated btn-elevated-primary btn-lg"
          onClick={() => openModal(getDefaultTask())}
        >
          + Nueva tarea
        </button>
      </header>

      <div className="task-toolbar">
        <div className="task-search-wrap">
          <span className="task-search-icon">⌕</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tareas, usuarios o estado..."
            className="task-search-input"
          />
        </div>

        <div className="task-filter-group">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="task-filter-select"
          >
            <option value="Todos">Todos los estados</option>
            <option value="No iniciada">No iniciada</option>
            <option value="En proceso">En proceso</option>
            <option value="Finalizada">Finalizada</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="task-filter-select"
          >
            <option value="Todas">Todas las prioridades</option>
            <option value="Urgente">Urgente</option>
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
            <option value="Baja">Baja</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary btn-sm task-clear-filters"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('Todos');
              setPriorityFilter('Todas');
            }}
          >
            Limpiar
          </button>
          <button
            type="button"
            className={`btn btn-secondary btn-sm ${showCompleted ? 'btn-elevated-primary' : ''}`}
            onClick={() => setShowCompleted(!showCompleted)}
          >
            {showCompleted ? 'Ocultar finalizadas' : 'Ver finalizadas'}
          </button>
        </div>

        <div className="task-pagination">
          <span className="task-pagination-info">
            Mostrando {total > 0 ? ((page - 1) * pageSize + 1) : 0}-{Math.min(page * pageSize, total)} de {total}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page === 1 || loading}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page === totalPages || loading}
            onClick={() => setPage(page + 1)}
          >
            Siguiente
          </button>
        </div>
      </div>

      <main className="task-sections">
        <section className="task-section-panel">
          <div className="task-section-header">
            <h3>Tareas propias</h3>
            <span>{myTasks.length}</span>
          </div>

          {loading ? (
            <div className="task-empty-state">Cargando tareas…</div>
          ) : myTasks.length ? (
            <div className="task-manager-main">
              {myTasks.map((task) => (
                <TaskCard
                  key={task._id || task.id}
                  task={task}
                  onClick={() => openModal(task)}
                  onQuickStatusChange={(nextStatus) => handleQuickStatusChange(task, nextStatus)}
                />
              ))}
            </div>
          ) : (
            <div className="task-empty-state">No tenés tareas creadas todavía.</div>
          )}
        </section>

        <section className="task-section-panel">
          <div className="task-section-header">
            <h3>Tareas asignadas</h3>
            <span>{assignedTasks.length}</span>
          </div>

          {assignedTasks.length ? (
            <div className="task-manager-main">
              {assignedTasks.map((task) => (
                <TaskCard
                  key={task._id || task.id}
                  task={task}
                  onClick={() => openModal(task)}
                  onQuickStatusChange={(nextStatus) => handleQuickStatusChange(task, nextStatus)}
                />
              ))}
            </div>
          ) : (
            <div className="task-empty-state">No hay tareas asignadas en este momento.</div>
          )}
        </section>
      </main>

      {selectedTask && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target.classList.contains('modal-overlay')) {
              closeModal();
            }
          }}
        >
          <div className="task-modal-content">
            <div className="task-modal-header">
              <div className="task-modal-header-content">
                <div className="modal-tag">{isNewTask ? 'Nueva' : 'Editar'}</div>
                <h3 className="task-modal-title">{selectedTask.title || 'Nueva tarea'}</h3>
              </div>
              <button
                type="button"
                className="task-modal-close"
                onClick={closeModal}
                aria-label="Cerrar"
                disabled={uploadingPhotos}
              >
                ×
              </button>
            </div>

            <div className="task-modal-body">
              <div className="task-modal-summary">
                <div className="task-modal-summary-item">
                  <span className="task-modal-summary-label">Creador</span>
                  <strong>{selectedTask.creator || authUser || 'Sin creador'}</strong>
                </div>
                <div className="task-modal-summary-item">
                  <span className="task-modal-summary-label">Asignados</span>
                  <strong>{(selectedTask.assignedTo || []).length ? selectedTask.assignedTo.join(', ') : 'Sin asignados'}</strong>
                </div>
                <div className="task-modal-summary-item">
                  <span className="task-modal-summary-label">Recordatorio</span>
                  <strong>
                    {selectedTask.notifyAssignedDate
                      ? `${selectedTask.notifyAssignedDate}${selectedTask.notifyAssignedTime ? ` · ${selectedTask.notifyAssignedTime}` : ''}`
                      : 'Sin fecha'}
                  </strong>
                </div>
              </div>

              <div className="modal-form-grid">
                <label className="field-wrap field-full">
                  <span>Título</span>
                  <input
                    type="text"
                    className="modal-text-box"
                    placeholder="Agregar título"
                    value={selectedTask.title}
                    onChange={(e) => setSelectedTask({ ...selectedTask, title: e.target.value })}
                  />
                </label>

                <label className="field-wrap field-full">
                  <span>Descripción</span>
                  <textarea
                    className="modal-text-box modal-textarea"
                    placeholder="Agregar descripción"
                    maxLength="1200"
                    rows="6"
                    value={selectedTask.description}
                    onChange={(e) => setSelectedTask({ ...selectedTask, description: e.target.value })}
                  />
                </label>

                <div className="field-row">
                  <label className="field-wrap">
                    <span>Estado</span>
                    <select
                      className="modal-text-box state-select"
                      value={selectedTask.status}
                      onChange={(e) => setSelectedTask({ ...selectedTask, status: e.target.value })}
                    >
                      <option value="No iniciada">No iniciada</option>
                      <option value="En proceso">En proceso</option>
                      <option value="Finalizada">Finalizada</option>
                    </select>
                  </label>

                  <label className="field-wrap">
                    <span>Importancia</span>
                    <select
                      className={`modal-text-box importance-${(selectedTask.importance || 'media').toLowerCase()}`}
                      value={selectedTask.importance}
                      onChange={(e) => setSelectedTask({ ...selectedTask, importance: e.target.value })}
                    >
                      <option value="Urgente">Urgente</option>
                      <option value="Alta">Alta</option>
                      <option value="Media">Media</option>
                      <option value="Baja">Baja</option>
                    </select>
                  </label>
                </div>

                <div className="toggle-row">
                  <label className="toggle-field">
                    <input
                      type="checkbox"
                      checked={selectedTask.sendWhatsAppOwner}
                      onChange={(e) =>
                        setSelectedTask({ ...selectedTask, sendWhatsAppOwner: e.target.checked })
                      }
                    />
                    <span>Notificar al creador</span>
                  </label>

                  <label className="toggle-field">
                    <input
                      type="checkbox"
                      checked={selectedTask.sendWhatsAppAssignedTo}
                      onChange={(e) =>
                        setSelectedTask({ ...selectedTask, sendWhatsAppAssignedTo: e.target.checked })
                      }
                    />
                    <span>Notificar a asignados</span>
                  </label>
                </div>

                <label className="field-wrap field-full">
                  <span>Recordatorio</span>
                  <div className="date-time-container">
                    <input
                      type="date"
                      className="modal-date-time-input"
                      value={selectedTask.notifyAssignedDate || ''}
                      onChange={(e) =>
                        setSelectedTask({ ...selectedTask, notifyAssignedDate: e.target.value })
                      }
                    />
                    <input
                      type="time"
                      className="modal-date-time-input"
                      value={selectedTask.notifyAssignedTime || ''}
                      onChange={(e) =>
                        setSelectedTask({ ...selectedTask, notifyAssignedTime: e.target.value })
                      }
                    />
                  </div>
                </label>

                <div className="field-wrap field-full">
                  <span>Asignado a</span>
                  <div className="assigned-list">
                    {(selectedTask.assignedTo || []).map((user) => (
                      <span key={user} className="assigned-pill">
                        {user}
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (selectedTask.assignedTo || []).filter((u) => u !== user);
                            setSelectedTask({ ...selectedTask, assignedTo: updated });
                          }}
                          aria-label={`Quitar a ${user}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="assigned-input-wrap">
                    <select
                      className="modal-text-box"
                      value={assignUserId}
                      onChange={(e) => setAssignUserId(e.target.value)}
                    >
                      <option value="">Seleccionar usuario...</option>
                      {assignedUsers
                        .filter((user) => !(selectedTask.assignedTo || []).includes(user))
                        .map((user) => (
                          <option key={user} value={user}>{user}</option>
                        ))}
                    </select>
                    <button type="button" className="btn btn-elevated btn-elevated-primary btn-sm" onClick={addAssignedUser}>
                      Agregar
                    </button>
                  </div>
                </div>

                <section className="task-photo-gallery field-full" aria-label="Galería de imágenes de la tarea">
                  <div className="task-photo-gallery-header">
                    <div>
                      <h4>Imágenes adjuntas</h4>
                      <span>{taskPhotos.length + pendingPhotos.length} {taskPhotos.length + pendingPhotos.length === 1 ? 'imagen' : 'imágenes'}</span>
                    </div>
                    <input
                      ref={taskPhotoInputRef}
                      className="task-photo-file-input"
                      type="file"
                      accept={TASK_PHOTO_ACCEPT}
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handleTaskPhotoSelection}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => (
                        selectedTask?._id && pendingPhotos.length
                          ? retryPendingPhotoUpload()
                          : taskPhotoInputRef.current?.click()
                      )}
                      disabled={uploadingPhotos}
                    >
                      {photoActionLabel}
                    </button>
                  </div>
                  <p className="task-photo-gallery-hint">
                    JPG, PNG o WebP; hasta 10 MB por imagen.
                    {!selectedTask?._id && ' Se cargarán al crear la tarea.'}
                  </p>

                  <div className="task-photo-grid">
                    {taskPhotos.map((photo) => (
                      <article className="task-photo-item" key={photo._id}>
                        <button
                          type="button"
                          className="task-photo-thumbnail"
                          onClick={() => setSelectedPhoto(photo)}
                          disabled={!photoUrls[photo._id]}
                          aria-label={`Ver imagen: ${photo.originalName}`}
                        >
                          {photoUrls[photo._id]
                            ? <img src={photoUrls[photo._id]} alt={photo.originalName} />
                            : <span>Cargando…</span>}
                        </button>
                        <span className="task-photo-name" title={photo.originalName}>{photo.originalName}</span>
                        <button
                          type="button"
                          className="task-photo-remove"
                          onClick={() => deleteTaskPhoto(photo)}
                          aria-label={`Eliminar imagen ${photo.originalName}`}
                          disabled={uploadingPhotos}
                        >
                          ×
                        </button>
                      </article>
                    ))}

                    {pendingPhotos.map((file, index) => (
                      <article className="task-photo-item is-pending" key={`${file.name}-${index}`}>
                        <button
                          type="button"
                          className="task-photo-thumbnail"
                          onClick={() => setSelectedPhoto({ originalName: file.name, pendingFile: file })}
                          disabled={!pendingPhotoUrls[index]}
                          aria-label={`Ver imagen pendiente: ${file.name}`}
                        >
                          {pendingPhotoUrls[index]
                            ? <img src={pendingPhotoUrls[index]} alt={file.name} />
                            : <span>Preparando…</span>}
                        </button>
                        <span className="task-photo-name" title={file.name}>{file.name}</span>
                        <button
                          type="button"
                          className="task-photo-remove"
                          onClick={() => setPendingPhotos((previous) => previous.filter((_, photoIndex) => photoIndex !== index))}
                          aria-label={`Quitar imagen pendiente ${file.name}`}
                          disabled={uploadingPhotos}
                        >
                          ×
                        </button>
                      </article>
                    ))}

                    {!taskPhotos.length && !pendingPhotos.length && (
                      <div className="task-photo-empty">Todavía no hay imágenes adjuntas.</div>
                    )}
                  </div>
                </section>
              </div>
            </div>

            <div className="task-modal-footer">
              <button
                type="button"
                className="btn btn-elevated btn-elevated-secondary"
                onClick={closeModal}
                disabled={uploadingPhotos}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-elevated btn-elevated-success"
                onClick={handleUpdateCreate}
                disabled={uploadingPhotos}
              >
                {uploadingPhotos ? 'Subiendo imágenes…' : isNewTask ? 'Crear tarea' : 'Guardar cambios'}
              </button>
              {selectedTask?._id && (
                <button
                  type="button"
                  className="btn btn-elevated btn-elevated-danger"
                  onClick={() => deleteTask(selectedTask._id)}
                  disabled={uploadingPhotos}
                >
                  Eliminar tarea
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedPhoto && (
        <div
          className="task-photo-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`Imagen ${selectedPhoto.originalName}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedPhoto(null);
          }}
        >
          <div className="task-photo-viewer-content">
            <div className="task-photo-viewer-header">
              <span title={selectedPhoto.originalName}>{selectedPhoto.originalName}</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setSelectedPhoto(null)}
                aria-label="Cerrar imagen"
              >
                ×
              </button>
            </div>
            <img src={selectedPhotoUrl} alt={selectedPhoto.originalName} />
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskManager;