import { NavLink, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useUserState } from "../state/StateContext";

const linkClass = ({ isActive }) =>
  `px-3 py-2 rounded-full text-sm transition ${
    isActive
      ? "bg-pink-100 text-pink-700"
      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
  }`;

export default function Navbar() {
  const { isAuthed, user, logout } = useAuth();
  const { state } = useUserState();

  // aceeași sursă ca în Profile (DB -> state.profile.avatarDataUrl)
  const avatar = state?.profile?.avatarDataUrl || "";
  const displayName =
    (state?.profile?.displayName || "").trim() ||
    (user?.name || "").trim() ||
    (user?.email || "Utilizator").trim();

  const initial = (displayName?.[0] || "U").toUpperCase();

  return (
    <header className="sticky top-0 z-50 bg-white/70 backdrop-blur border-b border-slate-100">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <NavLink to="/" className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-full bg-pink-100 border border-pink-200 flex items-center justify-center overflow-hidden">
            <img
              src="/home/LOGO.png"
              alt="SkinMatrix"
              className="h-10 w-10 rounded-full"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="leading-tight">
            <div className="font-semibold text-slate-900">SkinMatrix</div>
            <div className="text-xs text-slate-500"> • Simplitate • Frumusețe • Eleganță • Sănătate • </div>
          </div>
        </NavLink>

        {/* Navigatie */}
        <nav className="hidden md:flex items-center gap-2">
          <NavLink to="/products" className={linkClass}>
            Produse
          </NavLink>

          <NavLink to="/recommendations" className={linkClass}>
            Recomandări
          </NavLink>

          {isAuthed && (
            <>
              <NavLink to="/routine" className={linkClass}>
                Rutină
              </NavLink>
              <NavLink to="/journal" className={linkClass}>
                Jurnal
              </NavLink>
              <NavLink to="/messages" className={linkClass}>
                Mesaje
              </NavLink>
              <NavLink to="/profile" className={linkClass}>
                Profil
              </NavLink>
            </>
          )}
        </nav>

        {/* Auth buttons / user */}
        <div className="flex items-center gap-2">
          {!isAuthed ? (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
              >
                Login
              </Link>

              <Link
                to="/register"
                className="px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
              >
                Începe
              </Link>
            </>
          ) : (
            <>
              {/* Avatar + nume (folosește poza din DB prin state.profile.avatarDataUrl) */}
              <NavLink
                to="/profile"
                className="hidden sm:inline-flex items-center gap-2 mr-2 px-2 py-1 rounded-full hover:bg-slate-100 transition"
                title="Profil"
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt="avatar"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 bg-white"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 border border-slate-200">
                    {initial}
                  </div>
                )}

                <span className="text-sm text-slate-600">{displayName}</span>
              </NavLink>

              {/* Mobile: doar avatar, ca să nu aglomereze */}
              <NavLink
                to="/profile"
                className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-slate-100 transition"
                aria-label="Profil"
                title="Profil"
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt="avatar"
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-white"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 border border-slate-200">
                    {initial}
                  </div>
                )}
              </NavLink>

              <button
                onClick={logout}
                className="px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              >
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
