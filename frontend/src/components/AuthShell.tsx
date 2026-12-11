import { ArrowUpRight, CalendarDays, Music2, Sparkles, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import type { PropsWithChildren } from "react";

function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="EventHub home"
      className={`inline-flex items-center gap-3 font-bold tracking-tight ${
        light ? "text-white" : "text-slate-900"
      }`}
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-lg shadow-indigo-950/20">
        <Ticket aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="text-[19px]">eventhub</span>
    </Link>
  );
}

type AuthShellProps = PropsWithChildren<{
  eyebrow: string;
  title: string;
  description: string;
  prompt: string;
  linkText: string;
  linkTo: string;
}>;

export function AuthShell({
  eyebrow,
  title,
  description,
  prompt,
  linkText,
  linkTo,
  children
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1.06fr)_minmax(460px,0.94fr)]">
      <aside className="relative hidden min-h-screen flex-col overflow-hidden bg-[#111735] px-12 py-10 text-white lg:flex xl:px-[72px]">
        <div className="pointer-events-none absolute -right-40 -top-36 h-[34rem] w-[34rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 h-[32rem] w-[32rem] rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_22%,rgba(139,92,246,0.2),transparent_35%)]" />

        <div className="relative z-10">
          <BrandMark light />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[540px] flex-1 flex-col justify-center py-16">
          <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 text-[12px] font-semibold tracking-wide text-indigo-100">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-violet-300" />
            MAKE ROOM FOR THE MOMENT
          </div>
          <h2 className="max-w-[510px] text-[clamp(2.6rem,4vw,4.35rem)] font-semibold leading-[1.05] tracking-[-0.055em] text-white">
            Your next great night starts here.
          </h2>
          <p className="mt-6 max-w-[430px] text-[16px] leading-7 text-indigo-100/70">
            Find the shows, gatherings and little adventures you'll be talking
            about long after the lights come up.
          </p>

          <div className="relative mt-12 max-w-[440px] rounded-[26px] border border-white/15 bg-white/[0.08] p-5 shadow-2xl shadow-black/20 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-100/65">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                YOUR PLANS, ONE PLACE
              </span>
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-indigo-100/60" />
            </div>
            <div className="mt-7 flex items-center gap-4">
              <div className="grid h-[58px] w-[58px] shrink-0 place-items-center rounded-[18px] bg-gradient-to-br from-fuchsia-400 to-violet-600 shadow-lg shadow-purple-950/30">
                <Music2 aria-hidden="true" className="h-7 w-7 text-white" />
              </div>
              <div>
                <p className="text-[18px] font-semibold tracking-tight text-white">
                  More nights out.
                </p>
                <p className="mt-1 text-sm text-indigo-100/65">
                  Less time searching.
                </p>
              </div>
            </div>
            <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-indigo-100/60">
              <span className="inline-flex items-center gap-2">
                <CalendarDays aria-hidden="true" className="h-4 w-4" />
                Made for memorable plans
              </span>
              <Ticket aria-hidden="true" className="h-4 w-4" />
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-indigo-100/45">
          Discover more. Experience together.
        </p>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-5 py-8 sm:px-8 lg:px-12 lg:py-14">
        <div className="absolute right-8 top-8 hidden items-center gap-2 text-sm text-slate-500 lg:flex">
          <span>{prompt}</span>
          <Link
            to={linkTo}
            className="font-semibold text-indigo-700 transition hover:text-violet-700"
          >
            {linkText}
          </Link>
        </div>

        <div className="w-full max-w-[440px]">
          <div className="mb-12 flex items-center justify-between lg:hidden">
            <BrandMark />
            <Link
              to={linkTo}
              className="text-sm font-semibold text-indigo-700 transition hover:text-violet-700"
            >
              {linkText}
            </Link>
          </div>

          <div className="mb-8">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
              {eyebrow}
            </p>
            <h1 className="text-[2.4rem] font-semibold leading-[1.12] tracking-[-0.055em] text-[#17213d] sm:text-[2.75rem]">
              {title}
            </h1>
            <p className="mt-3 max-w-[390px] text-[15px] leading-6 text-slate-500">
              {description}
            </p>
          </div>

          {children}

          <p className="mt-9 text-center text-xs leading-5 text-slate-400">
            By continuing, you agree to our{" "}
            <span className="font-medium text-slate-500">Terms of Service</span>{" "}
            and <span className="font-medium text-slate-500">Privacy Policy</span>.
          </p>
        </div>
      </main>
    </div>
  );
}
