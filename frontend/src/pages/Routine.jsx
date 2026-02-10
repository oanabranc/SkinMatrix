import { useMemo, useState } from "react";
import { useUserState } from "../state/StateContext";
import { useAuth } from "../auth/AuthContext";

function Chip({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs border border-slate-200 bg-white text-slate-700">
      {children}
    </span>
  );
}

function ProductItem({ p, onRemove }) {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500">{p.category}</div>
          <h3 className="mt-1 font-semibold text-slate-900">{p.name}</h3>
        </div>
        <div className="text-sm font-semibold text-slate-900">{p.priceRon} RON</div>
      </div>

      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
        {p.details ? `${p.details.slice(0, 120)}${p.details.length > 120 ? "…" : ""}` : "—"}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {(p.skinTypes || []).slice(0, 2).map((x) => (
          <Chip key={"st-" + p._id + x}>{x}</Chip>
        ))}
        {(p.concerns || []).slice(0, 2).map((x) => (
          <Chip key={"c-" + p._id + x}>{x}</Chip>
        ))}
      </div>

      <button
        onClick={() => onRemove(p)}
        className="mt-4 px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
      >
        Elimină din rutină
      </button>
    </div>
  );
}

function RoutineSummaryList({ items }) {
  if (!items?.length) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
        Încă nu ai produse în această rutină.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden">
      <div className="max-h-[340px] overflow-auto">
        {items.map((p, idx) => (
          <div
            key={p._id}
            className={
              "px-4 py-3 flex items-start justify-between gap-3 " +
              (idx !== 0 ? "border-t border-slate-100" : "")
            }
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-pink-700 bg-pink-50 border border-pink-100 px-2 py-0.5 rounded-full">
                  {idx + 1}
                </span>
                <span className="text-[11px] text-slate-500">{p.category}</span>
              </div>

              <div className="mt-1 text-sm font-medium text-slate-900 truncate">{p.name}</div>

              <div className="mt-1 flex flex-wrap gap-1.5">
                {(p.skinTypes || []).slice(0, 2).map((x) => (
                  <span
                    key={"st-" + p._id + x}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 border border-slate-100 text-slate-600"
                  >
                    {x}
                  </span>
                ))}
                {(p.concerns || []).slice(0, 2).map((x) => (
                  <span
                    key={"c-" + p._id + x}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 border border-slate-100 text-slate-600"
                  >
                    {x}
                  </span>
                ))}
              </div>
            </div>

            <div className="shrink-0 text-sm font-semibold text-slate-900">{p.priceRon} RON</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function UserBadge({ avatar, name }) {
  const initial = (name?.[0] || "U").toUpperCase();

  return (
    <div className="mt-4 inline-flex items-center gap-3 px-3 py-2 rounded-full bg-white border border-slate-100 shadow-sm">
      {avatar ? (
        <img
          src={avatar}
          alt="avatar"
          className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-white"
          loading="lazy"
        />
      ) : (
        <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 border border-slate-200">
          {initial}
        </div>
      )}
      <div className="text-sm font-medium text-slate-800">{name}</div>
    </div>
  );
}

export default function Routine() {
  const [tab, setTab] = useState("AM");

  const { user } = useAuth();
  const { state, loading: stateLoading, saving: stateSaving, setRoutine } = useUserState();

  const routine = state?.routine || { AM: [], PM: [] };

  // Aceeași sursă ca la Profile/Navbar (din DB)
  const avatar = state?.profile?.avatarDataUrl || "";
  const displayName =
    (state?.profile?.displayName || "").trim() ||
    (user?.name || "").trim() ||
    (user?.email || "Utilizator").trim();

  async function persist(next) {
    // salvează în DB (MongoDB per user)
    await setRoutine(next);
  }

  async function removeProduct(p) {
    const next = {
      ...routine,
      [tab]: (routine[tab] || []).filter((x) => x._id !== p._id),
    };
    await persist(next);
  }

  async function resetTab() {
    if (!confirm(`Ștergi rutina ${tab}?`)) return;
    await persist({ ...routine, [tab]: [] });
  }

  const totalPrice = useMemo(() => {
    const list = routine[tab] || [];
    return list.reduce((sum, p) => sum + Number(p.priceRon || 0), 0);
  }, [routine, tab]);

  const exportText = useMemo(() => {
    const list = routine[tab] || [];
    if (!list.length) return "—";
    return list
      .map((p, i) => `${i + 1}. ${p.name} (${p.category}) – ${p.priceRon} RON`)
      .join("\n");
  }, [routine, tab]);

  if (stateLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-8 text-slate-700">
          Se încarcă rutina contului…
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-100 bg-gradient-to-br from-pink-50 via-white to-white p-8">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-pink-100 text-pink-700 text-xs font-medium">
              Rutina zilnică • AM / PM
            </div>

            <h1 className="mt-4 text-3xl md:text-4xl font-semibold text-slate-900">
              Rutina de îngrijire
            </h1>

            
            <UserBadge avatar={avatar} name={displayName} />

            <p className="mt-3 text-slate-600 leading-relaxed">
              O rutină bine organizată ajută pielea să se echilibreze și să se regenereze. Aici poți vedea și
              ajusta produsele folosite dimineața și seara.
            </p>

            {stateSaving ? (
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-pink-700 text-sm">
                Se salvează în cont…
              </div>
            ) : null}
          </div>

          {/* Decorative visuals */}
          <div className="rounded-3xl bg-white/70 border border-slate-100 shadow-sm p-6">
            <div className="text-sm font-medium text-slate-900">Inspirație & echilibru</div>
            <p className="mt-1 text-sm text-slate-600">Spațiu dedicat rutinei de îngrijire și calmare.</p>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <img
                  src="/home/rutina1.jpg"
                  alt="Recomandare skincare 1"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/rutina3.jpg"
                  alt="Recomandare skincare 2"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/rutina2.jpg"
                  alt="Recomandare skincare 3"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-2">
        {["AM", "PM"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "px-6 py-2 rounded-full text-sm font-medium border transition " +
              (tab === t
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50")
            }
          >
            {t === "AM" ? "Dimineața" : "Seara"}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="mt-6 grid lg:grid-cols-3 gap-6">
        {/* Products */}
        <div className="lg:col-span-2">
          {(routine[tab] || []).length === 0 ? (
            <div className="rounded-3xl border border-slate-100 bg-white p-6 text-slate-600">
              Nu ai produse în rutina {tab === "AM" ? "de dimineață" : "de seară"}. Adaugă produse din paginile
              Produse sau Recomandări.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {(routine[tab] || []).map((p) => (
                <ProductItem key={p._id} p={p} onRemove={removeProduct} />
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-6">
          <div className="text-sm font-semibold text-slate-900">
            Rezumat rutină {tab === "AM" ? "Dimineața" : "Seara"}
          </div>

          <div className="mt-3">
            <RoutineSummaryList items={routine[tab] || []} />
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-sm text-slate-600">Preț total rutină</div>
            <div className="text-base font-semibold text-slate-900">{totalPrice} RON</div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              onClick={() => navigator.clipboard.writeText(exportText)}
              className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
            >
              Copiază rutina
            </button>

            <button
              onClick={resetTab}
              className="px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              Resetează rutina
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
