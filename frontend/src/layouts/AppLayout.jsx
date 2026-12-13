import { memo, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  BarChart3,
  Clock,
  DollarSign,
  FileText,
  HelpCircle,
  LayoutGrid,
  Menu,
  Search,
  Settings,
  X,
} from 'lucide-react'
import ProfileMenu from '../components/ProfileMenu.jsx'

const WORKSPACE_LINKS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/search', label: 'New Market Search', icon: Search },
  { to: '/reports', label: 'Market Reports', icon: FileText },
  { to: '/workflow', label: 'Search History', icon: Clock },
]

const INTELLIGENCE_LINKS = [
  { to: '/skills', label: 'Skills Intelligence', icon: BarChart3 },
  { to: '/salaries', label: 'Salary Insights', icon: DollarSign },
]

const SYSTEM_LINKS = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help & Documentation', icon: HelpCircle },
]

function BrandLogo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-light-surface-container-low transition-colors duration-state-change"
    >
      <div className="w-9 h-9 rounded bg-light-primary flex items-center justify-center shrink-0">
        <svg
          className="w-5 h-5 text-light-on-primary"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
          <path d="M12 3v2.5M21 12h-2.5" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-title text-title-md text-light-on-surface leading-tight">
          Talent Market Scout
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
          AI TALENT INTELLIGENCE
        </span>
      </div>
    </Link>
  )
}

function SidebarNavSection({ title, items, onNavigate }) {
  const location = useLocation()
  return (
    <div className="flex flex-col gap-1">
      <span className="px-2.5 pb-1 font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
        {title}
      </span>
      {items.map((item) => {
        const Icon = item.icon
        const isSearchActive =
          item.to === '/search' && location.pathname.startsWith('/clarification')
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) => {
              const active = isActive || isSearchActive
              return active
                ? 'flex items-center gap-2.5 px-2.5 py-2 rounded bg-light-primary-container text-light-primary font-label text-label-lg transition-colors duration-state-change'
                : 'flex items-center gap-2.5 px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change'
            }}
          >
            <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        )
      })}
    </div>
  )
}

const SidebarContent = memo(function SidebarContent({ onNavigate }) {
  return (
    <div className="h-full flex flex-col justify-between bg-light-surface">
      <div className="p-gutter-md flex flex-col gap-gutter-lg">
        <BrandLogo />
        <nav aria-label="Main navigation" className="flex flex-col gap-gutter-lg">
          <SidebarNavSection title="Workspace" items={WORKSPACE_LINKS} onNavigate={onNavigate} />
          <SidebarNavSection title="Intelligence" items={INTELLIGENCE_LINKS} onNavigate={onNavigate} />
          <SidebarNavSection title="System" items={SYSTEM_LINKS} onNavigate={onNavigate} />
        </nav>
      </div>

      <ProfileMenu onNavigate={onNavigate} />
    </div>
  )
})

export default function AppLayout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface-variant">
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-light-surface border-b border-light-outline-variant sticky top-0 z-30">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant bg-light-surface text-light-on-surface"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-light-on-surface/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[260px] max-w-[82vw] h-full bg-light-surface border-r border-light-outline-variant z-50 overflow-y-auto">
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      <aside className="hidden lg:flex w-[250px] shrink-0 min-h-screen bg-light-surface border-r border-light-outline-variant flex-col sticky top-0 h-screen overflow-y-auto">
        <SidebarContent />
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-gutter-xl">
        {children}
      </main>
    </div>
  )
}
