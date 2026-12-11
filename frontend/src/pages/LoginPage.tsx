import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell";
import { AuthInput } from "../components/AuthInput";
import { useAuth } from "../auth/useAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type LoginErrors = {
  email?: string;
  password?: string;
};

type LoginLocationState = {
  from?: unknown;
  notice?: unknown;
};

function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (password.trim().length < 12) {
    errors.password = "Use at least 12 characters for your password.";
  } else if (password.length > 128) {
    errors.password = "Password must be no more than 128 characters.";
  }
  return errors;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as LoginLocationState | null;
  const notice = typeof locationState?.notice === "string" ? locationState.notice : null;
  const returnPath =
    typeof locationState?.from === "string" && locationState.from.startsWith("/")
      ? locationState.from
      : "/app";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateLogin(email, password);
    setErrors(validationErrors);
    setRequestError(null);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(returnPath, { replace: true });
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Unable to sign in. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title="Welcome back"
      description="Sign in to pick up where your next great experience begins."
      prompt="New to EventHub?"
      linkText="Create an account"
      linkTo="/register"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {notice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}
        {requestError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {requestError}
          </div>
        )}

        <AuthInput
          id="email"
          name="email"
          label="Email address"
          type="email"
          icon={Mail}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email}
        />
        <div>
          <AuthInput
            id="password"
            name="password"
            label="Password"
            type="password"
            icon={LockKeyhole}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password}
          />
          <div className="mt-2 text-right">
            <span className="text-xs font-medium text-slate-400">
              Your sign-in details are not saved after you leave this page.
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="group mt-2 inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-700 to-violet-600 px-5 text-[15px] font-semibold text-white shadow-lg shadow-indigo-900/15 transition hover:-translate-y-0.5 hover:shadow-indigo-900/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {isSubmitting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight
                aria-hidden="true"
                className="h-[17px] w-[17px] transition-transform group-hover:translate-x-1"
              />
            </>
          )}
        </button>
        <p className="pt-1 text-center text-sm text-slate-500">
          New around here?{" "}
          <Link to="/register" className="font-semibold text-indigo-700 hover:text-violet-700">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
