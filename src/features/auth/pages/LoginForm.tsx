import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import TurnstileWidget from "@/components/common/TurnstileWidget";
import { useLoginForm } from "../hooks/useLoginForm";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Fingerprint,
  LockKeyhole,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const reduceMotion = useReducedMotion();

  const {
    register,
    handleSubmit,
    errors,
    isSubmitting,
    generalError,
    setTurnstileToken,
    turnstileWidgetKey,
    TURNSTILE_SITE_KEY,
  } = useLoginForm();

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-900">
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[1fr_0.92fr]">
        {/* Left Hero Section */}
        <section className="relative flex min-h-[320px] flex-col justify-between overflow-hidden bg-[#e8f5ff] px-6 py-7 sm:px-10 sm:py-9 lg:min-h-screen lg:px-16 lg:py-12">
          {/* Soft ambient sky orbs & subtle grid */}
          <div
            className="sky-orb sky-orb-one pointer-events-none absolute -top-24 -left-20 h-80 w-80 rounded-full bg-sky-200/50 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="sky-orb sky-orb-two pointer-events-none absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="sky-grid pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(14, 116, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 116, 184, 0.06) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
            aria-hidden="true"
          />

          <Link
            to="/login"
            className="relative z-10 inline-flex w-fit items-center gap-3 rounded-full border border-white/80 bg-white/75 px-3.5 py-2.5 shadow-sm backdrop-blur-sm"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-sky-600 text-white">
              <Fingerprint size={17} />
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              northstar<span className="text-sky-600">.</span>
            </span>
          </Link>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative z-10 my-10 max-w-xl lg:my-0"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-200/80 bg-white/70 px-3 py-1.5 text-xs font-medium text-sky-800 shadow-sm backdrop-blur">
              <Sparkles size={13} /> A calmer way to get work done
            </div>

            <h1 className="max-w-lg text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-slate-900 sm:text-5xl lg:text-[clamp(3rem,5vw,4.8rem)]">
              Your workday,
              <br />
              <span className="text-sky-700">in good hands.</span>
            </h1>

            <p className="mt-5 max-w-md text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              One secure place for your team to check in, stay aligned, and keep
              great work moving forward.
            </p>

            <div className="mt-8 flex items-center gap-3 text-sm text-slate-700">
              <div className="flex -space-x-2" aria-hidden="true">
                <span className="avatar-chip inline-flex size-8 items-center justify-center rounded-full border-2 border-[#e8f5ff] bg-[#f7c7a8] text-[11px] font-semibold text-slate-800">
                  AM
                </span>
                <span className="avatar-chip inline-flex size-8 items-center justify-center rounded-full border-2 border-[#e8f5ff] bg-[#b7d9f3] text-[11px] font-semibold text-slate-800">
                  JL
                </span>
                <span className="avatar-chip inline-flex size-8 items-center justify-center rounded-full border-2 border-[#e8f5ff] bg-[#d9c7f3] text-[11px] font-semibold text-slate-800">
                  SK
                </span>
                <span className="avatar-chip inline-flex size-8 items-center justify-center rounded-full border-2 border-[#e8f5ff] bg-white text-[11px] font-semibold text-sky-800">
                  +8
                </span>
              </div>
              <span>
                <strong className="font-semibold text-slate-900">
                  Your team
                </strong>{" "}
                is already here
              </span>
            </div>
          </motion.div>

          <div className="relative z-10 hidden items-center gap-2 text-xs text-slate-500 lg:flex">
            <ShieldCheck size={15} className="text-sky-700" /> Protected
            workspace · Built for your team
          </div>

          <span
            className="pointer-events-none absolute -bottom-8 -right-8 hidden select-none text-[17rem] font-semibold leading-none tracking-[-0.12em] text-sky-900/[0.035] lg:block"
            aria-hidden="true"
          >
            N
          </span>
        </section>

        {/* Right Form Section */}
        <section
          id="login"
          className="relative flex min-h-[calc(100vh-320px)] items-center justify-center bg-white px-5 py-12 sm:px-10 lg:min-h-screen lg:px-12"
        >
          <div className="absolute right-8 top-8 hidden items-center gap-2 text-xs text-slate-400 sm:flex">
            <span className="size-2 rounded-full bg-emerald-400" /> All systems
            operational
          </div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
            className="w-full max-w-[410px]"
          >
            <div className="mb-8">
              <div className="mb-5 flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-100">
                <LockKeyhole size={20} />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.17em] text-sky-700">
                Team workspace
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-slate-900">
                Welcome back
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Sign in with your work account to continue.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-col gap-5"
            >
              {/* Phone Input */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="phone"
                  className="text-sm font-medium text-slate-700"
                >
                  Phone number
                </label>
                <div className="relative">
                  <Phone
                    size={17}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="e.g. 017XXXXXXXX"
                    required
                    {...register("phone")}
                    className="min-h-12 w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-[#a0acb8] transition-[border-color,box-shadow] duration-150 ease-out hover:border-slate-300 focus:border-[#5aa6d7] focus:outline-none focus:shadow-[0_0_0_3px_rgba(94,170,219,0.17)]"
                  />
                </div>
                {errors?.phone ? (
                  <p role="alert" className="text-xs text-red-600">
                    {errors.phone.message}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">
                    Use the number associated with your account.
                  </p>
                )}
              </div>

              {/* Password Input */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="password"
                    className="text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-sky-700 transition hover:text-sky-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <LockKeyhole
                    size={17}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    {...register("password")}
                    className="min-h-12 w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-12 text-sm text-slate-900 placeholder:text-[#a0acb8] transition-[border-color,box-shadow] duration-150 ease-out hover:border-slate-300 focus:border-[#5aa6d7] focus:outline-none focus:shadow-[0_0_0_3px_rgba(94,170,219,0.17)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {errors?.password && (
                  <p role="alert" className="text-xs text-red-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Cloudflare Turnstile */}
              {TURNSTILE_SITE_KEY && (
                <div className="flex justify-center py-1">
                  <TurnstileWidget
                    key={turnstileWidgetKey}
                    siteKey={TURNSTILE_SITE_KEY}
                    action="user_login"
                    onVerify={(token: string) => setTurnstileToken(token)}
                    onSuccess={(token: string) => setTurnstileToken(token)}
                    onExpire={() => setTurnstileToken("")}
                    onError={() => setTurnstileToken("")}
                  />
                </div>
              )}

              {generalError && (
                <p
                  role="alert"
                  className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm leading-5 text-sky-800"
                >
                  {generalError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group mt-1 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(14,116,184,0.22)] transition hover:-translate-y-0.5 hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Signing in..." : "Sign in to your workspace"}{" "}
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </button>
            </form>

            <div className="my-7 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-slate-100" />
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Secure access
              </span>
              <span className="h-px flex-1 bg-slate-100" />
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-sky-700" />
              <p className="text-xs leading-5 text-slate-500">
                Authorized team members only. Your sign-in is protected and
                monitored for your security.
              </p>
            </div>

            <p className="mt-8 text-center text-xs text-slate-400">
              Need access?{" "}
              <a
                href="mailto:hr@example.com"
                className="font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-sky-700"
              >
                Contact your administrator
              </a>
            </p>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
