import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { FiImage, FiTrash2, FiUpload, FiX } from 'react-icons/fi';
import config from '../../config';
import { confirmAction, notify } from '../../utils/swal';
import '../../styles/baseAISPhotoGallery.css';

const REQUIRED_PHOTO_CATEGORIES = [
  { key: 'transmitter', label: 'Transmisor' },
  { key: 'receiver', label: 'Receptor' },
  { key: 'transmitter_antenna', label: 'Antena del transmisor' },
  { key: 'receiver_antenna', label: 'Antena del receptor' },
  { key: 'meteo', label: 'Meteo' },
  { key: 'base', label: 'Base' }
];

const PHOTO_ACCEPT = '.jpg,.jpeg,.png,.webp';

const PhotoGallery = ({ baseId }) => {
  const [photos, setPhotos] = useState([]);
  const [photoUrls, setPhotoUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [uploadingCategory, setUploadingCategory] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const fileInputs = useRef({});

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${config.baseURL}/api/base/${baseId}/photos`, {
        credentials: 'include'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudieron cargar las fotos.');
      setPhotos(data);
    } catch (error) {
      console.error('Error al cargar la galería de la base:', error);
      notify('error', error.message || 'No se pudieron cargar las fotos de la base.');
    } finally {
      setLoading(false);
    }
  }, [baseId]);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  useEffect(() => {
    let active = true;
    const objectUrls = [];

    const loadPhotoContent = async () => {
      const entries = await Promise.all(photos.map(async (photo) => {
        try {
          const response = await fetch(
            `${config.baseURL}/api/base/${baseId}/photos/${photo._id}/content`,
            { credentials: 'include' }
          );
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const objectUrl = URL.createObjectURL(await response.blob());
          objectUrls.push(objectUrl);
          return [photo._id, objectUrl];
        } catch (error) {
          console.error(`No se pudo cargar la foto ${photo.originalName}:`, error);
          return null;
        }
      }));

      if (active) {
        setPhotoUrls(Object.fromEntries(entries.filter(Boolean)));
        if (entries.some((entry) => !entry)) {
          notify('error', 'No se pudieron mostrar algunas fotos de la galería.');
        }
      } else {
        objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
      }
    };

    setPhotoUrls({});
    if (photos.length) loadPhotoContent();

    return () => {
      active = false;
      objectUrls.forEach((objectUrl) => URL.revokeObjectURL(objectUrl));
    };
  }, [baseId, photos]);

  useEffect(() => {
    if (!selectedPhoto) return undefined;

    document.body.classList.add('modal-open');
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedPhoto]);

  const uploadPhotos = async (category, fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const formData = new FormData();
    files.forEach((file) => formData.append('photos', file));
    setUploadingCategory(category);

    try {
      const response = await fetch(
        `${config.baseURL}/api/base/${baseId}/photos/${category}`,
        {
          method: 'POST',
          credentials: 'include',
          body: formData
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudieron guardar las fotos.');

      setPhotos(data.photos);
      setSelectedPhoto(null);
      if (data.cleanupWarning) {
        notify('warning', data.cleanupWarning);
      } else {
        notify('success', files.length === 1 ? 'Foto cargada correctamente.' : 'Fotos cargadas correctamente.');
      }
    } catch (error) {
      console.error('Error al subir fotos de la base:', error);
      notify('error', error.message || 'No se pudieron guardar las fotos.');
    } finally {
      setUploadingCategory('');
    }
  };

  const deletePhoto = async (photo) => {
    const confirmed = await confirmAction(`¿Eliminar la foto "${photo.originalName}"?`);
    if (!confirmed) return;

    try {
      const response = await fetch(
        `${config.baseURL}/api/base/${baseId}/photos/${photo._id}`,
        {
          method: 'DELETE',
          credentials: 'include'
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo eliminar la foto.');

      setPhotos((current) => current.filter((item) => item._id !== photo._id));
      setSelectedPhoto(null);
      if (data.cleanupWarning) {
        notify('warning', data.cleanupWarning);
      } else {
        notify('success', 'Foto eliminada correctamente.');
      }
    } catch (error) {
      console.error('Error al eliminar foto de la base:', error);
      notify('error', error.message || 'No se pudo eliminar la foto.');
    }
  };

  const renderPhotoCard = (category, photo) => (
    <article className="base-photo-card" key={category.key}>
      <h4>{category.label}</h4>
      {photo ? (
        <button
          type="button"
          className="base-photo-thumbnail"
          onClick={() => setSelectedPhoto(photo)}
          disabled={!photoUrls[photo._id]}
          aria-label={`Ver foto: ${category.label}`}
        >
          {photoUrls[photo._id] ? (
            <img src={photoUrls[photo._id]} alt={category.label} />
          ) : (
            <span className="base-photo-loading">Cargando foto…</span>
          )}
        </button>
      ) : (
        <div className="base-photo-empty">
          <FiImage aria-hidden="true" />
          <span>Sin foto</span>
        </div>
      )}
      <input
        ref={(element) => { fileInputs.current[category.key] = element; }}
        className="base-photo-file-input"
        type="file"
        accept={PHOTO_ACCEPT}
        onChange={(event) => {
          uploadPhotos(category.key, event.target.files);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => fileInputs.current[category.key]?.click()}
        disabled={uploadingCategory === category.key}
      >
        <FiUpload aria-hidden="true" />
        {uploadingCategory === category.key ? 'Subiendo…' : photo ? 'Reemplazar foto' : 'Cargar foto'}
      </button>
    </article>
  );

  const additionalPhotos = photos.filter((photo) => photo.category === 'other');

  return (
    <section className="base-photo-gallery">
      <div className="base-photo-gallery-header">
        <div>
          <span className="base-photo-gallery-eyebrow">Registro visual</span>
          <h3>Galería de fotos</h3>
          <p>Fotos de los equipos, antenas, estación Meteo y la base. Seleccioná una miniatura para verla ampliada. JPG, PNG o WebP; hasta 10 MB por foto.</p>
        </div>
      </div>

      {loading ? (
        <div className="base-photo-gallery-empty">Cargando fotos…</div>
      ) : (
        <>
          <div className="base-photo-grid">
            {REQUIRED_PHOTO_CATEGORIES.map((category) => (
              renderPhotoCard(
                category,
                photos.find((photo) => photo.category === category.key)
              )
            ))}
          </div>

          <div className="base-photo-additional">
            <div className="base-photo-additional-header">
              <div>
                <h4>Fotos varias</h4>
                <span>{additionalPhotos.length} {additionalPhotos.length === 1 ? 'foto' : 'fotos'}</span>
              </div>
              <input
                ref={(element) => { fileInputs.current.other = element; }}
                className="base-photo-file-input"
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                onChange={(event) => {
                  uploadPhotos('other', event.target.files);
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => fileInputs.current.other?.click()}
                disabled={uploadingCategory === 'other'}
              >
                <FiUpload aria-hidden="true" />
                {uploadingCategory === 'other' ? 'Subiendo…' : 'Agregar fotos'}
              </button>
            </div>

            {additionalPhotos.length ? (
              <div className="base-photo-grid additional">
                {additionalPhotos.map((photo) => (
                  <article className="base-photo-card" key={photo._id}>
                    <button
                      type="button"
                      className="base-photo-thumbnail"
                      onClick={() => setSelectedPhoto(photo)}
                      disabled={!photoUrls[photo._id]}
                      aria-label={`Ver foto: ${photo.originalName}`}
                    >
                      {photoUrls[photo._id] ? (
                        <img src={photoUrls[photo._id]} alt={photo.originalName} />
                      ) : (
                        <span className="base-photo-loading">Cargando foto…</span>
                      )}
                    </button>
                    <span className="base-photo-filename" title={photo.originalName}>{photo.originalName}</span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="base-photo-gallery-empty">Todavía no hay fotos adicionales.</div>
            )}
          </div>
        </>
      )}

      {selectedPhoto && (
        <div
          className="base-photo-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto ${selectedPhoto.originalName}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedPhoto(null);
          }}
        >
          <div className="base-photo-modal">
            <div className="base-photo-modal-header">
              <span title={selectedPhoto.originalName}>{selectedPhoto.originalName}</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => setSelectedPhoto(null)}
                aria-label="Cerrar foto"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>
            {photoUrls[selectedPhoto._id] ? (
              <img
                className="base-photo-modal-image"
                src={photoUrls[selectedPhoto._id]}
                alt={selectedPhoto.originalName}
              />
            ) : (
              <div className="base-photo-gallery-empty">Cargando foto…</div>
            )}
            <div className="base-photo-modal-actions">
              <button type="button" className="btn btn-danger btn-sm" onClick={() => deletePhoto(selectedPhoto)}>
                <FiTrash2 aria-hidden="true" />
                Eliminar foto
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

PhotoGallery.propTypes = {
  baseId: PropTypes.string.isRequired
};

export default PhotoGallery;
