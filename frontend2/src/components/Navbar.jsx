import { useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { FiMenu, FiX } from 'react-icons/fi'

const LINKS = [
  { path: '/home',    label: 'Dashboard' },
  { path: '/predict', label: 'Score Engine' },
  // { path: '/users',   label: 'Users' },
  { path: '/about',   label: 'About' },
  { path: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [open,     setOpen]     = useState(false)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  const active = (p) => location.pathname === p

  return (
    <nav className={`fixed top-0 w-full z-50 transition-all duration-500 ${
      scrolled ? 'bg-gray-950/90 backdrop-blur-xl shadow-lg border-b border-gray-800' : 'bg-transparent'
    }`}>
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center text-white">
        {/* Logo */}
        <button onClick={() => navigate('/')}
          className="text-xl font-black tracking-tight"
          style={{ fontFamily: 'Syne, sans-serif' }}>
          <span className="text-blue-400">DARCRAYS</span>
        </button>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-8 text-sm">
          {LINKS.map(l => (
            <li key={l.path}>
              <button onClick={() => navigate(l.path)}
                className={`transition duration-200 font-mono ${
                  active(l.path) ? 'text-blue-400' : 'text-gray-400 hover:text-white'
                }`}>
                {l.label}
              </button>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <button onClick={() => navigate('/predict')}
          className="hidden md:block px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition hover:scale-105">
          Score Engine
        </button>

        {/* Mobile toggle */}
        <button className="md:hidden text-xl text-gray-400" onClick={() => setOpen(!open)}>
          {open ? <FiX /> : <FiMenu />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden bg-gray-950/95 border-t border-gray-800 px-6 py-4 flex flex-col gap-4">
          {LINKS.map(l => (
            <button key={l.path} onClick={() => { navigate(l.path); setOpen(false) }}
              className={`text-left text-sm font-mono transition ${
                active(l.path) ? 'text-blue-400' : 'text-gray-400 hover:text-white'
              }`}>
              {l.label}
            </button>
          ))}
        </div>
      )}
    </nav>
  )
}