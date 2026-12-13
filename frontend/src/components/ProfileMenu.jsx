import { memo, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, User } from 'lucide-react'
import ConfirmDialog from './ConfirmDialog.jsx'
import { useProfile } from '../context/ProfileContext.jsx'
import { getInitials } from '../utils/format.js'

const ProfileMenu = memo(function ProfileMenu({ onNavigate }) {
  const navigate = useNavigate()
  const { profile, signOut } = useProfile()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const containerRef = useRef(null)

  const displayName = profile?.full_name || 'Kavya'
  const designation = profile?.job_title || 'AI Research Analyst'
  const initials = getInitials(displayName)

  useEffect(() => {
    if (!dropdownOpen) return undefined
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('pointerdown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [dropdownOpen])

  const handleGoToProfile = () => {
    setDropdownOpen(false)
    if (onNavigate) onNavigate()
    navigate('/profile')
  }

  const handleOpenSignOut = () => {
    setDropdownOpen(false)
    setConfirmOpen(true)
  }

  const handleConfirmSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      setConfirmOpen(false)
      if (onNavigate) onNavigate()
      navigate('/login', { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div ref={containerRef} className="p-gutter-md border-t border-light-outline-variant relative">
      {dropdownOpen && (
        <div
          role="menu"
          aria-label="Profile options"
          className="absolute bottom-full left-gutter-md right-gutter-md mb-2 bg-light-surface border border-light-outline-variant rounded-md shadow-lg p-1.5 flex flex-col gap-1 z-30"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleGoToProfile}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change text-left"
          >
            <User className="w-4 h-4 text-light-on-surface-variant shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>My Profile</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleOpenSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded font-label text-label-lg text-light-error hover:bg-light-error-container transition-colors duration-state-change text-left"
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setDropdownOpen((prev) => !prev)}
        aria-expanded={dropdownOpen}
        aria-haspopup="menu"
        className="w-full flex items-center justify-between p-2 rounded hover:bg-light-surface-container-low transition-colors duration-state-change text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-light-primary-container text-light-primary flex items-center justify-center font-title text-title-md shrink-0">
            {initials}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md text-light-on-surface leading-tight truncate">
              {displayName}
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant truncate">
              {designation}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-light-on-surface-variant shrink-0 transition-transform duration-state-change ${
            dropdownOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      <ConfirmDialog
        open={confirmOpen}
        title="Sign out of Talent Market Scout?"
        description="Your active session will be cleared and you will be redirected to the sign-in screen."
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        confirming={signingOut}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
})

export default ProfileMenu
