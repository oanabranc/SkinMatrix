import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      await login(email, password);
      nav("/");
    } catch (e2) {
      setErr(e2?.response?.data?.message || "Login eșuat");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-7">
        <h1 className="text-2xl font-semibold text-slate-900">Login</h1>
        <p className="mt-2 text-sm text-slate-600">
          Intră în cont ca să ai Rutina, Jurnalul și Profilul tău.
        </p>

        {err && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {err}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-6 grid gap-3">
          <input
            className="w-full px-4 py-3 rounded-2xl border border-slate-200"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <input
            className="w-full px-4 py-3 rounded-2xl border border-slate-200"
            placeholder="Parolă"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />

          <button
            disabled={loading}
            className="mt-2 px-5 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? "Se conectează..." : "Conectează-te"}
          </button>
        </form>

        <div className="mt-5 text-sm text-slate-600">
          Nu ai cont?{" "}
          <Link className="text-pink-700 hover:underline" to="/register">
            Înregistrează-te
          </Link>
        </div>
      </div>
    </div>
  );
}
