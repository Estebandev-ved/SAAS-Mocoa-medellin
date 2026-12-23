import { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LogoMark } from '../../../components/Logo';
import './AdminLayout.css';

const navItems = [
  { path: '/admin/resumen', icon: 'home', label: 'Resumen' },
  { path: '/admin/inteligencia', icon: 'trend', label: 'Inteligencia' },
  { path: '/admin/negocios', icon: 'business', label: 'Negocios' },
  { path: '/admin/ventas', icon: 'card', label: 'Ventas de caja' },
  { path: '/admin/whatsapps', icon: 'whatsapp', label: 'WhatsApps' },
  { path: '/admin/prospectos', icon: 'whatsapp', label: 'Prospectos' },
  { path: '/admin/suscripciones', icon: 'card', label: 'Suscripciones' },
  { path: '/admin/cobros', icon: 'card', label: 'Cobros Efipay' },
  { path: '/admin/avisos', icon: 'bell', label: 'Avisos' },
  { path: '/admin/logs', icon: 'list', label: 'Logs' },
  { path: '/admin/config', icon: 'gear', label: 'Planes y precios' }
];

const Icons = ({ name }) => {
  const icons = {
    home: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>,
    business: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01"/></svg>,
    trend: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
    whatsapp: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>,
    card: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
    bell: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>,
    list: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
    gear: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
    logout: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
  };
  return icons[name] || null;
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarExpanded] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState(false); // solo celular: el menú es un cajón

  // Marca las pantallas de admin para que sigan el tema claro u oscuro (ver legacy.css).
  useEffect(() => {
    document.documentElement.classList.add('admin-scope');
    return () => document.documentElement.classList.remove('admin-scope');
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="admin-layout">
      <header className="admin-topbar">
        <button className="admin-menu-btn" onClick={() => setMenuAbierto(true)} aria-label="Abrir menú">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <span className="admin-topbar-title">antigravity · admin</span>
      </header>
      {menuAbierto && <div className="admin-overlay" onClick={() => setMenuAbierto(false)} />}
      <aside className={`admin-sidebar ${sidebarExpanded ? 'expanded' : 'collapsed'} ${menuAbierto ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-logo">
            <LogoMark size={32} />
            {sidebarExpanded && <span>antigravity</span>}
          </div>
          <span className="admin-badge">ADMIN</span>
        </div>

        <nav className="admin-nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/admin/resumen'}
              onClick={() => setMenuAbierto(false)}
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="admin-nav-icon">
                <Icons name={item.icon} />
              </span>
              {sidebarExpanded && <span className="admin-nav-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <button className="admin-logout-btn" onClick={() => navigate('/dashboard')}>
            <Icons name="home" />
            {sidebarExpanded && <span>Mi Dashboard</span>}
          </button>
          {user && sidebarExpanded && (
            <div className="admin-user">
              <div className="admin-user-avatar">{user.nombre?.charAt(0) || 'A'}</div>
              <div className="admin-user-info">
                <span className="admin-user-name">{user.nombre}</span>
                <span className="admin-user-email">{user.email}</span>
              </div>
            </div>
          )}
          <button className="admin-logout-btn" onClick={handleLogout}>
            <Icons name="logout" />
            {sidebarExpanded && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
