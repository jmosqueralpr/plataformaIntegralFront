import { useEffect, useState } from 'react';
import { FiArrowLeft } from 'react-icons/fi';
import { Link, useParams } from 'react-router-dom';
import config from '../../config';
import EnlacesAccessPage from '../../components/EnlacesAccessPage';
import '../../styles/enlaces.css';

const ResourceLinkDestinations = () => {
  const { id } = useParams();
  const [resource, setResource] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isCurrent = true;

    const fetchResource = async () => {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await fetch(`${config.baseURL}/api/resource-links/${id}`, {
          credentials: 'include',
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'No se pudieron cargar las opciones.');
        }
        if (!Array.isArray(data.destinations) || data.destinations.length === 0) {
          throw new Error('Este enlace no tiene opciones disponibles.');
        }
        if (isCurrent) setResource(data);
      } catch (error) {
        console.error('Error al cargar las opciones del enlace:', error);
        if (isCurrent) setErrorMessage(error.message || 'No se pudieron cargar las opciones.');
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    fetchResource();
    return () => {
      isCurrent = false;
    };
  }, [id]);

  if (isLoading || errorMessage) {
    return (
      <div className="enlaces-page">
        <main className="enlaces-content">
          <Link className="enlaces-back-link" to="/dashEnlaces">
            <FiArrowLeft aria-hidden="true" /> Todos los accesos
          </Link>
          <section className="enlaces-page-hero">
            <span className="enlaces-eyebrow">Centro de recursos</span>
            <h1>{isLoading ? 'Cargando opciones...' : 'No se pudo abrir este enlace'}</h1>
            {errorMessage && <p role="alert">{errorMessage}</p>}
          </section>
        </main>
      </div>
    );
  }

  return (
    <EnlacesAccessPage
      eyebrow={`${resource.category} · Opciones`}
      title={resource.title}
      description={resource.description}
      links={resource.destinations.map((destination) => ({
        label: destination.label,
        description: destination.description,
        href: destination.url,
      }))}
      note={resource.note}
    />
  );
};

export default ResourceLinkDestinations;
