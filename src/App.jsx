import { lazy, Suspense, useContext, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import Header from './components/header/header';
import Footer from './components/footer';
import Sidebar from './components/sidebar';
import AuthContext, { AuthProvider } from './context/authContext'; //El contexto para usuarios.
import RouteChangeListener from './components/routeChangeListener';
import ScrollToTop from './components/scrollToTop';
import ProtectedRoute from './components/ProtectedRoute';

//PAGES
import Login from './pages/login';
import Dashboard from './pages/dashboard';
import Configuration from './pages/configuration';
import ComprasDyb from './pages/enlaces/comprasDYB';
import ComprasVna from './pages/enlaces/comprasVNA';
import ComprasEmepa from './pages/enlaces/comprasEmepa';
import ComprasHidrovia from './pages/enlaces/comprasHidrovia';
import GestorDeContraseñas from './pages/gestorDeContraseñas';
import TaskManager from './pages/taskManager';
import ExpirationTracker from './pages/expirationTracker';
import SearchSolutions from './pages/searchSolutions';
import SearchSolutionsNew from './pages/searchSolutionsNew';
import Gestionar from './pages/enlaces/gestionar';
import EarsTicketera from './pages/enlaces/earsTicketera';
import TelegramMessages from './pages/telegramMessages';
import AsistenteTelegram from './pages/asistenteTelegram';
import HerramientasAIS from './pages/herramientasAIS/herramientasAIS';
import VerificadorMGE8 from './pages/herramientasAIS/verificadorMGE8';
import GPSConverter from './pages/herramientasAIS/gpsConverter';
import DropboxBackup from './pages/enlaces/dropboxBackup';
import DashboardBaseAIS from './pages/dashboardBaseAIS';
import BaseAIS from './pages/baseAIS';
import UserManagement from './pages/userManagement';
import PaginaPrueba from './pages/paginaPrueba';
import RequiredPasswordChange from './pages/requiredPasswordChange';

const AisLive = lazy(() => import('./pages/herramientasAIS/aisLive'));
const DashEnlaces = lazy(() => import('./pages/enlaces/dashEnlaces'));
const ManageResourceLinks = lazy(() => import('./pages/enlaces/manageResourceLinks'));
const ResourceLinkDestinations = lazy(() => import('./pages/enlaces/resourceLinkDestinations'));

const user = { name: 'Nuevo Usuario', loggedIn: 'True' };

const AppLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionExpired, dismissSessionExpired } = useContext(AuthContext);
  const sessionExpiredModalShown = useRef(false);
  const isLoginRoute = location.pathname === '/';
  const isPasswordChangeRoute = location.pathname === '/change-password';
  const showChrome = !isLoginRoute && !isPasswordChangeRoute;

  useEffect(() => {
    if (!sessionExpired || sessionExpiredModalShown.current) return;
    sessionExpiredModalShown.current = true;
    navigate('/', { replace: true });

    Swal.fire({
      icon: 'warning',
      title: 'La sesión se cerró',
      text: 'Tu sesión venció. Volvé al login para ingresar nuevamente.',
      confirmButtonText: 'Volver al login',
      confirmButtonColor: '#2563eb',
      allowOutsideClick: false,
      allowEscapeKey: false
    }).then(() => {
      dismissSessionExpired();
      sessionExpiredModalShown.current = false;
      navigate('/', { replace: true });
    });
  }, [sessionExpired, dismissSessionExpired, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {showChrome && <Header userName={user.name} />}
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {showChrome && <Sidebar />}
        <main className={showChrome ? 'app-main with-sidebar' : 'login-main-container'} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/change-password" element={<RequiredPasswordChange />} />
            <Route path="/dashboard" element={<ProtectedRoute pageKey="dashboard" element={<Dashboard />} />} />
            <Route path="/asistenteTelegram" element={<ProtectedRoute pageKey="asistenteTelegram" element={<AsistenteTelegram />} />} />
            <Route path="/telegramMessages" element={<ProtectedRoute pageKey="telegramMessages" element={<TelegramMessages />} />} />
            <Route path="/configuration" element={<ProtectedRoute element={<Configuration />} />} />
            <Route path="/userManagement" element={<ProtectedRoute element={<UserManagement />} />} />
            <Route path="/paginaPrueba" element={<ProtectedRoute allowedRoles={['superAdmin']} pageKey="paginaPrueba" element={<PaginaPrueba />} />} />

            <Route path="/gestorDeContraseñas" element={<ProtectedRoute pageKey="gestorDeContraseñas" element={<GestorDeContraseñas />} />} />

            <Route path="/taskManager" element={<ProtectedRoute pageKey="taskManager" element={<TaskManager />} />} />
            <Route path="/expirationTracker" element={<ProtectedRoute pageKey="expirationTracker" element={<ExpirationTracker />} />} />
            <Route path="/searchSolutions" element={<ProtectedRoute pageKey="searchSolutions" element={<SearchSolutions />} />} />
            <Route path="/searchSolutionsNew" element={<ProtectedRoute pageKey="searchSolutions" element={<SearchSolutionsNew />} />} />
            {/* Herramientas AIS */}
            <Route path="/herramientasAIS" element={<ProtectedRoute element={<HerramientasAIS />} />} />
            <Route path="/verificadorMGE8" element={<ProtectedRoute pageKey="verificadorMGE8" element={<VerificadorMGE8 />} />} />
            <Route
              path="/aisLive"
              element={(
                <Suspense fallback={<div role="status">Cargando monitor AIS…</div>}>
                  <ProtectedRoute pageKey="aisLive" element={<AisLive />} />
                </Suspense>
              )}
            />
            <Route path="/gpsConverter" element={<ProtectedRoute pageKey="gpsConverter" element={<GPSConverter />} />} />
            {/* Accesos y Enlaces */}
            <Route
              path="/dashEnlaces"
              element={(
                <Suspense fallback={<div role="status">Cargando accesos…</div>}>
                  <ProtectedRoute pageKey="dashEnlaces" element={<DashEnlaces />} />
                </Suspense>
              )}
            />
            <Route
              path="/manageResourceLinks"
              element={(
                <Suspense fallback={<div role="status">Cargando administración de enlaces…</div>}>
                  <ProtectedRoute
                    allowedRoles={['admin', 'superAdmin']}
                    element={<ManageResourceLinks />}
                  />
                </Suspense>
              )}
            />
            <Route
              path="/resourceLinks/:id"
              element={(
                <Suspense fallback={<div role="status">Cargando opciones…</div>}>
                  <ProtectedRoute pageKey="dashEnlaces" element={<ResourceLinkDestinations />} />
                </Suspense>
              )}
            />
            <Route path="/Gestionar" element={<ProtectedRoute pageKey="gestionar" element={<Gestionar />} />} />
            <Route path="/earsTicketera" element={<ProtectedRoute pageKey="earsTicketera" element={<EarsTicketera />} />} />
            <Route path="/comprasDYB" element={<ProtectedRoute pageKey="comprasDYB" element={<ComprasDyb />} />} />
            <Route path="/comprasVNA" element={<ProtectedRoute pageKey="comprasVNA" element={<ComprasVna />} />} />
            <Route path="/comprasEmepa" element={<ProtectedRoute pageKey="comprasEmepa" element={<ComprasEmepa />} />} />
            <Route path="/comprasHidrovia" element={<ProtectedRoute pageKey="comprasHidrovia" element={<ComprasHidrovia />} />} />
            <Route path="/DropboxBackup" element={<ProtectedRoute pageKey="dropboxBackup" element={<DropboxBackup />} />} />

            <Route path="/DashboardBaseAIS" element={<ProtectedRoute pageKey="dashboardBaseAIS" element={<DashboardBaseAIS />} />} />
            <Route path="/BaseAIS/:baseId" element={<ProtectedRoute pageKey="dashboardBaseAIS" element={<BaseAIS />} />} />
          </Routes>
          <RouteChangeListener />
        </main>
      </div>
      {showChrome && <Footer />}
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <AppLayout />
        <ScrollToTop />
      </Router>
    </AuthProvider>
  );
};

export default App;