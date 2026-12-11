import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";

type AuthInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon: LucideIcon;
  error?: string;
};

export function AuthInput({
  label,
  icon: Icon,
  error,
  id,
  type = "text",
  ...inputProps
}: AuthInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id ?? inputProps.name;
  const isPassword = type === "password";

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold text-slate-800">
        {label}
      </label>
      <div
        className={`flex h-[54px] items-center gap-3 rounded-xl border bg-white px-4 transition focus-within:ring-4 ${
          error
            ? "border-rose-300 focus-within:border-rose-400 focus-within:ring-rose-100"
            : "border-slate-200 focus-within:border-indigo-400 focus-within:ring-indigo-100"
        }`}
      >
        <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input
          {...inputProps}
          id={inputId}
          type={isPassword && showPassword ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="rounded-md p-1 text-slate-400 transition hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="h-[18px] w-[18px]" />
            ) : (
              <Eye aria-hidden="true" className="h-[18px] w-[18px]" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
