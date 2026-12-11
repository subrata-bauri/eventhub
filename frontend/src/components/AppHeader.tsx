import { LogOut, Sparkles } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

const navigationClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${
    isActive
      ? "bg-violet-50 text-violet-800"
      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
  }`;

export function AppHeader() {
  const { session, logout } = useAuth();

  return (
    <header className="border-b border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link
          to="/app"
          aria-label="EventHub home"
          className="inline-flex items-center gap-3 font-bold tracking-tight text-slate-900"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
            <Sparkles aria-hidden="true" className="h-5 w-5" />
          </span>
          eventhub
        </Link>

        <nav aria-label="Main navigation" className="order-3 flex w-full gap-1 md:order-none md:w-auto">
          <NavLink to="/app" end className={navigationClass}>
            Events
          </NavLink>
          <NavLink to="/app/bookings" className={navigationClass}>
            My bookings
          </NavLink>
          {session?.user.role === "ADMIN" && (
            <NavLink to="/app/admin" className={navigationClass}>
              Manage events
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <span className="hidden text-sm text-slate-600 sm:inline">{session?.user.email}</span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
