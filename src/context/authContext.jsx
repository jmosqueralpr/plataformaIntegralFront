//Llamo las herramientas necesarias para crear un contexto.
import { createContext, useState, useEffect, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { DEFAULT_USER_PREFERENCES } from '../constants/userPreferences';

//Creo el contexto para pasar datos sin necesidad de props.
const AuthContext = createContext();
const SESSION_EXPIRED_EVENT = 'dyb:session-expired';

//Proveo el contexto
export const AuthProvider = ({ children }) => {
  //Provee el nombre del usuario conectado.
  const [authUser, setAuthUser] = useState('invitado');
  //Provee una flag por si el usuario esta conectado o no.
  const [isAuthenticated, setIsAutenticated] = useState(false);
  const [userAvatar, setUserAvatar] = useState('');
  const [preferences, setPreferences] = useState(DEFAULT_USER_PREFERENCES);
  const [sessionExpired, setSessionExpired] = useState(false);
  //Provee el resumen de vencimientos del usuario (vencidos y próximos).
  const [expirationSummary, setExpirationSummary] = useState(null);
  //Indica si el usuario cerró el aviso flotante de vencimientos en esta sesión de login.
  const [dismissedExpirationNotice, setDismissedExpirationNotice] = useState(false);
  const isAuthenticatedRef = useRef(false);

  useEffect(() => {
    const savedAvatar = localStorage.getItem('dyb-user-avatar') || '';
    if (savedAvatar) {
      setUserAvatar(savedAvatar);
    }

    // Lee si el usuario ya descartó el aviso de vencimiento en una sesión previa.
    const dismissed = localStorage.getItem('dyb-dismissed-expiration-notice') === 'true';
    setDismissedExpirationNotice(dismissed);
  }, []);

  const clearSessionData = useCallback(() => {
    setUserAvatar('');
    setPreferences(DEFAULT_USER_PREFERENCES);
    setExpirationSummary(null);
    setDismissedExpirationNotice(false);
    localStorage.removeItem('dyb-user-avatar');
    localStorage.removeItem('dyb-dismissed-expiration-notice');
  }, []);

  const login = useCallback(() => {
    isAuthenticatedRef.current = true;
    setSessionExpired(false);
    setIsAutenticated(true);
  }, []);

  const logout = useCallback(() => {
    isAuthenticatedRef.current = false;
    setIsAutenticated(false);
    setSessionExpired(false);
    clearSessionData();
  }, [clearSessionData]);

  const expireSession = useCallback(() => {
    if (!isAuthenticatedRef.current) return;
    logout();
    setAuthUser('invitado');
    setSessionExpired(true);
  }, [logout]);

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), []);

  useEffect(() => {
    const originalFetch = window.fetch;
    const handleSessionExpired = () => expireSession();
    const interceptedFetch = async (input, init) => {
      const response = await originalFetch.call(window, input, init);
      const requestUrl = input instanceof Request ? input.url : input;
      const requestPath = new URL(requestUrl, window.location.origin).pathname.toLowerCase();

      if (
        response.status === 401
        && isAuthenticatedRef.current
        && requestPath.startsWith('/api/')
        && requestPath !== '/api/login'
        && requestPath !== '/api/logout'
      ) {
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }

      return response;
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    window.fetch = interceptedFetch;

    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
      if (window.fetch === interceptedFetch) window.fetch = originalFetch;
    };
  }, [expireSession]);

  return (
    //Este es el componente que provee los valores a los componentes hijos.
    <AuthContext.Provider value={{ authUser, setAuthUser, isAuthenticated, login, logout, userAvatar, setUserAvatar, preferences, setPreferences, expirationSummary, setExpirationSummary, dismissedExpirationNotice, setDismissedExpirationNotice, sessionExpired, dismissSessionExpired }}>
      {children}
    </AuthContext.Provider>
  );
};

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export default AuthContext;




