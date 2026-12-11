import Head from 'next/head';
import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { FiChevronDown, FiGrid, FiLogOut, FiMenu, FiSearch, FiSettings, FiType, FiUser, FiX } from 'react-icons/fi';
import { getFirebaseAuth } from '../lib/firebase-client';

export default function AdminLayout({ user, title, children, contentClassName = 'admin-content', activeSection = 'overview' }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const name = user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email.split('@')[0];
  const picture = user.picture || user.photoURL || '';

  const logout = async () => {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    await signOut(getFirebaseAuth());
    window.location.href = '/admin/login';
  };

  return (
    <>
      <Head>
        <title>{title} — Font Showroom Admin</title>
        <meta name="robots" content="noindex, nofollow" />
        <link rel="icon" type="image/png" href="/avatar.png" />
      </Head>
      <main className="admin-dashboard">
        <aside className={`admin-sidebar ${menuOpen ? 'open' : ''}`}>
          <a className="admin-brand" href="/" aria-label="Font Showroom home"><img src="/font-showroom-logo.svg" alt="Font Showroom" /></a>
          <nav className="admin-nav" aria-label="Admin navigation">
            <span>Workspace</span>
            <a className={activeSection === 'overview' ? 'active' : ''} href={user.role === 'admin' ? '/admin' : '/member/profile'}><FiGrid /> Overview</a>
            {user.role === 'admin' && <a className={activeSection === 'fonts' ? 'active' : ''} href="/admin/fonts"><FiType /> Font collection</a>}
          </nav>
          <div className="admin-sidebar-bottom">
            <a href="/"><FiSettings /> View website</a>
            <button type="button" onClick={logout} disabled={signingOut}><FiLogOut /> {signingOut ? 'Signing out…' : 'Sign out'}</button>
          </div>
        </aside>
        {menuOpen && <button className="admin-overlay" type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

        <section className="admin-main">
          <header className="admin-topbar">
            <button className="admin-menu-button" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle navigation">
              {menuOpen ? <FiX /> : <FiMenu />}
            </button>
            <label className="admin-search"><FiSearch /><input type="search" placeholder="Search the workspace" /></label>
            <div className="admin-user">
              <div className="admin-user-copy"><strong>{name}</strong><span>{user.email}</span></div>
              <button className="admin-avatar-button" type="button" onClick={() => setUserMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={userMenuOpen}>
                {picture ? <img src={picture} alt="" /> : <span className="admin-user-initial">{name.slice(0, 1).toUpperCase()}</span>}
                <FiChevronDown />
              </button>
              {userMenuOpen && (
                <div className="admin-user-dropdown" role="menu">
                  <div><strong>{name}</strong><span>{user.email}</span></div>
                  <a href="/member/profile" role="menuitem"><FiUser /> Profile</a>
                  <a href="/member/settings" role="menuitem"><FiSettings /> Account settings</a>
                  <button type="button" role="menuitem" onClick={logout}><FiLogOut /> Sign out</button>
                </div>
              )}
            </div>
          </header>

          <div className={contentClassName}>{children}</div>
          <footer className="admin-footer">
            <span>Font Showroom workspace</span>
            <span>Secure account session</span>
          </footer>
        </section>
      </main>
    </>
  );
}
