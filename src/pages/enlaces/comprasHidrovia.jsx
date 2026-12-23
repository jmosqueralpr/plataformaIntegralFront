import EnlacesAccessPage from '../../components/EnlacesAccessPage';

const ComprasHidrovia = () => (
  <EnlacesAccessPage
    eyebrow="Compras · Hidrovia"
    title="Sistema de compras Hidrovia"
    description="Accedé al sistema de compras de Hidrovia o a su área administrativa."
    links={[
      {
        label: 'Acceso al sistema de compras',
        description: 'Ingresar como usuario.',
        href: 'https://gbacompras-hidrovia.com.ar/hidrovia/index.php',
      },
      {
        label: 'Acceso de administrador',
        description: 'Herramientas de administración del sistema.',
        href: 'https://gbacompras-hidrovia.com.ar/hidrovia/adm/index.php',
      },
    ]}
    note="Plataforma interna para administrar proveedores, solicitudes de compra, aprobaciones y seguimiento de facturas."
  />
);

export default ComprasHidrovia;
