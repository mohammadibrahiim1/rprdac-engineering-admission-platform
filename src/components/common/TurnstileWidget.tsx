import { useEffect, useState, useRef } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { ShieldCheck, Lock, AlertCircle, Loader2 } from "lucide-react";

interface TurnstileWidgetProps {
  siteKey: string;
  action: string;
  onSuccess?: (token: string) => void;
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
  label?: string;
}

type VerificationStatus =
  | "idle"
  | "verifying"
  | "verified"
  | "error"
  | "expired";

const TurnstileWidget = ({
  siteKey,
  action,
  onSuccess,
  onVerify,
  onExpire,
  onError,
  label = "Human verification",
}: TurnstileWidgetProps) => {
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [status, setStatus] = useState<VerificationStatus>("verifying");

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "";

  const isLocalNetwork =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    /^192\.168\.\d+\.\d+$/.test(hostname);

  const isTurnstileRequired = isOnline && !isLocalNetwork;

  useEffect(() => {
    if (!isTurnstileRequired) {
      const bypassToken = "OFFLINE_BYPASS_TOKEN_FOR_LOCAL_DEV";
      setStatus("verified");
      onVerify(bypassToken);
      onSuccess?.(bypassToken);
    } else {
      setStatus("verifying");
    }
  }, [isTurnstileRequired, onVerify, onSuccess]);

  const normalizedSiteKey = siteKey?.trim();

  // Offline / Local IP bypass UI styled like a clean form field
  if (!isTurnstileRequired) {
    return (
      <div className="w-full space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">{label}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200/70">
            <Lock className="h-3 w-3" />
            Local / Offline
          </span>
        </div>

        <div className="flex min-h-11.5 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Security verification bypassed for local/offline mode</span>
          </span>
          <span className="text-[11px] font-medium text-emerald-700">
            Ready
          </span>
        </div>
      </div>
    );
  }

  if (!normalizedSiteKey) {
    return (
      <div className="w-full space-y-1.5">
        <span className="block text-xs font-medium text-slate-700">
          {label}
        </span>
        <div className="flex min-h-11.5 w-full items-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-600">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Security verification is not configured.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-1.5">
      {/* Input-like Top Label & Status */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        {status === "verifying" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Loader2 className="h-3 w-3 animate-spin" />
            Checking...
          </span>
        )}
        {status === "verified" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified
          </span>
        )}
        {status === "expired" && (
          <span className="text-[11px] font-medium text-amber-600">
            Expired — please re-verify
          </span>
        )}
        {status === "error" && (
          <span className="text-[11px] font-medium text-red-600">
            Verification failed
          </span>
        )}
      </div>

      {/* Form-input-like Styled Container */}
      <div
        className={`flex min-h-17 w-full items-center justify-center overflow-hidden rounded-xl border px-2 py-1.5 transition-all duration-150 ${
          status === "verified"
            ? "border-emerald-300/90 bg-emerald-50/35 ring-2 ring-emerald-500/10"
            : status === "error" || status === "expired"
              ? "border-red-300 bg-red-50/30 ring-2 ring-red-500/10"
              : "border-slate-200 bg-slate-50/70 focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/15"
        }`}
      >
        <Turnstile
          ref={turnstileRef}
          siteKey={normalizedSiteKey}
          options={{
            action,
            theme: "light",
            size: "flexible",
            appearance: "always",
          }}
          onSuccess={(token) => {
            setStatus("verified");
            onVerify(token);
            onSuccess?.(token);
          }}
          onExpire={() => {
            setStatus("expired");
            onExpire?.();
          }}
          onError={() => {
            setStatus("error");
            onError?.();
          }}
        />
      </div>
    </div>
  );
};

export default TurnstileWidget;
