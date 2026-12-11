import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { AuthInput } from "../components/AuthInput";
import { AuthShell } from "../components/AuthShell";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type RegistrationErrors = {
  email?: string;
  password?: string;
  confirmPassword?: string;
};

function validateRegistration(
  email: string,
  password: string,
  confirmPassword: string
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (password.trim().length < 12) {
    errors.password = "Use at least 12 characters for your password.";
  } else if (password.length > 128) {
    errors.password = "Password must be no more than 128 characters.";
  }
  if (password !== confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }
  return errors;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateRegistration(email, password, confirmPassword);
    setErrors(validationErrors);
    setRequestError(null);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password })
      });
      navigate("/login", {
        replace: true,
        state: { notice: "Your account is ready. Sign in to continue." }
      });
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Unable to create your account. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="JOIN EVENTHUB"
      title="Make room for more."
      description="Create your account and start planning the experiences worth looking forward to."
      prompt="Already have an account?"
      linkText="Sign in"
      linkTo="/login"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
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
        <AuthInput
          id="password"
          name="password"
          label="Password"
          type="password"
          icon={LockKeyhole}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          placeholder="At least 12 characters"
          required
          error={errors.password}
        />
        <AuthInput
          id="confirm-password"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          icon={LockKeyhole}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          placeholder="Enter your password again"
          required
          error={errors.confirmPassword}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="group mt-2 inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-700 to-violet-600 px-5 text-[15px] font-semibold text-white shadow-lg shadow-indigo-900/15 transition hover:-translate-y-0.5 hover:shadow-indigo-900/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
        >
          {isSubmitting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight
                aria-hidden="true"
                className="h-[17px] w-[17px] transition-transform group-hover:translate-x-1"
              />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
