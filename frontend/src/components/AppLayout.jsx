import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FileSearch,
  History,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AppLayout({ children, title, subtitle }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/analyze', label: 'Analyze Job', icon: FileSearch },
    { to: '/history', label: 'History', icon: History },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard', icon: BarChart3 }] : []),
    { to: '/about', label: 'About & SVM', icon: Info },
  ];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slatebg flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-700/80 px-5">
          <Link to="/" className="flex items-center gap-2.5 text-white hover:opacity-90">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 border border-white/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="block text-base font-bold leading-tight tracking-tight">JobShield</span>
              <span className="block text-[10px] uppercase tracking-widest text-navy-200">SVM Recruitment Guard</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-navy-200 hover:bg-navy-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-navy-100 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-navy-700/80 p-4">
          <div className="mb-3 flex items-center gap-2.5 rounded-lg bg-navy-800/80 px-3 py-2.5">
            <UserCircle2 className="h-8 w-8 shrink-0 text-navy-200" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user?.full_name || 'Guest'}</p>
              <p className="truncate text-xs text-navy-200 capitalize">{user?.role || 'visitor'}</p>
            </div>
          </div>
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-navy-600 px-3 py-2 text-sm font-medium text-navy-100 transition hover:bg-navy-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="flex w-full items-center justify-center rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900 transition hover:bg-navy-50"
            >
              Sign In
            </Link>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-gray-200 p-2 text-navy-800 hover:bg-gray-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-navy-900 sm:text-xl">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-navy-500 sm:block">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/analyze" className="btn-primary py-2 text-xs sm:text-sm">
              <FileSearch className="h-4 w-4" />
              <span>Analyze Job</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
