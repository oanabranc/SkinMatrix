import { createContext, useContext, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";

const ToastContext = createContext(null);

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function fireConfettiBurst() {
  if (prefersReducedMotion()) return;

  const origin = { x: 0.5, y: 0.35 };

  // Burst central
  confetti({
    particleCount: 90,
    spread: 70,
    startVelocity: 45,
    gravity: 1.1,
    ticks: 180,
    origin,
  });

  // Valuri laterale (mai “exploziv”)
  confetti({
    particleCount: 45,
    angle: 60,
    spread: 55,
    startVelocity: 40,
    gravity: 1.05,
    ticks: 170,
    origin: { x: 0.25, y: 0.35 },
  });

  confetti({
    particleCount: 45,
    angle: 120,
    spread: 55,
    startVelocity: 40,
    gravity: 1.05,
    ticks: 170,
    origin: { x: 0.75, y: 0.35 },
  });
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  function hide() {
    setToast((t) => (t ? { ...t, open: false } : null));
    setTimeout(() => setToast(null), 250);
  }

  function show({ type = "info", title = "", message = "", duration = 2400 } = {}) {
    if (timerRef.current) clearTimeout(timerRef.current);

    const id = uid();
    setToast({ id, type, title, message, duration, open: true });

    timerRef.current = setTimeout(() => hide(), duration);
  }

  const api = useMemo(
    () => ({
      show,
      hide,

      success: (message, opts) => {
        fireConfettiBurst();
        show({
          type: "success",
          title: "Succes",
          message,
          duration: 3000,
          ...(opts || {}),
        });
      },

      error: (message, opts) =>
        show({
          type: "error",
          title: "Eroare",
          message,
          duration: 3200,
          ...(opts || {}),
        }),

      info: (message, opts) =>
        show({
          type: "info",
          title: "Info",
          message,
          duration: 2400,
          ...(opts || {}),
        }),
    }),
    []
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastOverlay toast={toast} onClose={hide} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/** Iconuri simple, fără emoji */
function Icon({ type }) {
  const common = "w-5 h-5";
  if (type === "success")
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M20 6L9 17l-5-5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (type === "error")
    return (
      <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 9v4m0 4h.01M10.3 3.6h3.4L22 19.2H2L10.3 3.6z"
          stroke="currentColor"
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  return (
    <svg className={common} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 8h.01M11 12h1v5m-7 3h14"
        stroke="currentColor"
        strokeWidth="2.0"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Tone(type) {
  if (type === "success")
    return "border-emerald-200 bg-emerald-50 text-emerald-950";
  if (type === "error") return "border-rose-200 bg-rose-50 text-rose-950";
  return "border-slate-200 bg-white text-slate-950";
}

function ToastOverlay({ toast, onClose }) {
  if (!toast) return null;
  const open = toast.open;

  return (
    <div
      className={
        "fixed inset-0 z-[300] flex items-center justify-center p-4 transition " +
        (open ? "pointer-events-auto" : "pointer-events-none")
      }
      aria-live="polite"
      aria-atomic="true"
    >
      {/* overlay fade + blur */}
      <div
        className={
          "absolute inset-0 bg-black/35 transition-opacity duration-200 " +
          (open ? "opacity-100" : "opacity-0")
        }
        style={{ backdropFilter: "blur(6px)" }}
        onClick={onClose}
      />

      {/* toast card */}
      <div
        className={
          "relative w-full max-w-sm rounded-3xl border shadow-2xl " +
          "transition-all duration-200 " +
          Tone(toast.type) +
          " " +
          (open
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-2 scale-[0.98]")
        }
        style={{
          // “pop” mai plăcut (fără să fie agresiv)
          animation: open ? "toastPop 320ms cubic-bezier(.2,.9,.2,1)" : undefined,
        }}
      >
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 opacity-80">
              <Icon type={toast.type} />
            </div>

            <div className="min-w-0">
              <div className="text-sm font-semibold">{toast.title || "Mesaj"}</div>
              <div className="mt-1 text-sm text-slate-700">{toast.message}</div>
            </div>

            <button
              onClick={onClose}
              className="ml-auto text-slate-500 hover:text-slate-900 rounded-xl px-2 py-1"
              title="Închide"
              type="button"
            >
              ✕
            </button>
          </div>

          <div className="mt-4 h-1 rounded-full bg-black/5 overflow-hidden">
            <div
              className="h-full bg-black/20"
              style={{
                animation: `toastbar ${(toast.duration || 2400) / 1000}s linear forwards`,
              }}
            />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes toastbar {
          from { transform: translateX(-100%); }
          to { transform: translateX(0%); }
        }
        @keyframes toastPop {
          0% { transform: translateY(6px) scale(0.98); opacity: 0; filter: blur(0.6px); }
          60% { transform: translateY(0px) scale(1.01); opacity: 1; filter: blur(0px); }
          100% { transform: translateY(0px) scale(1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce){
          * { animation: none !important; transition: none !important; }
        }
      `}</style>
    </div>
  );
}
