import { LogOut, Sparkles } from "lucide-react";
import { useAuth } from "../auth/useAuth";

export function AccountPage() {
  const { session, logout } = useAuth();

  return (
    <main className="min-h-screen bg-[#f7f8fc]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <span className="inline-flex items-center gap-3 font-bold tracking-tight text-slate-900">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
              <Sparkles aria-hidden="true" className="h-5 w-5" />
            </span>
            eventhub
          </span>
          <div className="flex items-center gap-4">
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
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
          YOUR EVENTHUB
        </p>
        <h1 className="text-4xl font-semibold tracking-[-0.05em] text-[#17213d]">
          You're signed in.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-slate-500">
          Your account is ready. Event discovery and booking tools will appear here soon.
        </p>
      </div>
    </main>
  );
}
