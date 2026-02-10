import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/client";
import { useUserState } from "../state/StateContext";
import { useToast } from "../ui/ToastContext.jsx";
import { useAuth } from "../auth/AuthContext";

function Chip({ children, tone = "default", onClick }) {
  const toneCls =
    tone === "pink"
      ? "border-pink-200 bg-pink-50 text-pink-700"
      : tone === "slate"
      ? "border-slate-200 bg-slate-50 text-slate-700"
      : "border-slate-200 bg-white text-slate-700";

  return (
    <span
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={
        "inline-flex items-center px-2 py-1 rounded-full text-xs border " +
        toneCls +
        (onClick ? " cursor-pointer hover:opacity-90" : "")
      }
    >
      {children}
    </span>
  );
}

function PillButton({ active, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "px-3 py-2 rounded-full text-sm border transition " +
        (active
          ? "bg-pink-100 border-pink-200 text-pink-700"
          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50")
      }
    >
      {children}
    </button>
  );
}

function Section({ title, subtitle, children, right }) {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-base font-semibold text-slate-900">{title}</div>
          {subtitle && <div className="mt-1 text-sm text-slate-600">{subtitle}</div>}
        </div>
        {right}
      </div>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function toDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function formatDateLabel(isoDate) {
  try {
    const d = new Date(isoDate + "T00:00:00");
    return d.toLocaleDateString();
  } catch {
    return isoDate;
  }
}

function normalizeText(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^\w\săîâșț-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractKeywords(text) {
  const stop = new Set([
    "este",
    "sunt",
    "am",
    "si",
    "sau",
    "dar",
    "pentru",
    "cand",
    "care",
    "cu",
    "din",
    "la",
    "pe",
    "in",
    "de",
    "mai",
    "foarte",
    "cam",
    "imi",
    "mi",
    "se",
    "tot",
    "doar",
    "uneori",
    "mereu",
    "aproape",
    "asa",
    "aceasta",
    "acest",
    "o",
    "un",
    "una",
    "eu",
    "tu",
    "ea",
    "el",
  ]);

  return normalizeText(text)
    .split(" ")
    .filter((w) => w.length >= 4 && !stop.has(w))
    .slice(0, 30);
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

/* ---------------- AI-LIKE SCORING (Explainable) ---------------- */
function scoreProduct(product, intent) {
  const reasons = [];

  const st = (product.skinTypes || []).map((x) => normalizeText(x));
  const concerns = (product.concerns || []).map((x) => normalizeText(x));
  const conditions = (product.conditions || []).map((x) => normalizeText(x));
  const ingredients = (product.ingredients || []).map((x) => normalizeText(x));
  const details = normalizeText(product.details || "");
  const name = normalizeText(product.name || "");
  const category = normalizeText(product.category || "");

  let score = 0;

  if (intent.skinType) {
    const ok = st.includes(normalizeText(intent.skinType));
    if (ok) {
      score += 8;
      reasons.push(`Potrivit pentru tipul tău de ten: ${intent.skinType}`);
    }
  }

  for (const s of intent.symptoms) {
    const token = normalizeText(s);
    const hit =
      concerns.includes(token) ||
      conditions.includes(token) ||
      details.includes(token) ||
      name.includes(token);

    if (hit) {
      score += 6;
      reasons.push(`Țintește „${s}”`);
    }
  }

  for (const kw of intent.tokens) {
    const k = normalizeText(kw);
    const inName = name.includes(k);
    const inConcerns = concerns.includes(k);
    const inConditions = conditions.includes(k);
    const inIngredients = ingredients.includes(k);
    const inDetails = details.includes(k);
    const inCategory = category.includes(k);

    if (inName || inConcerns || inConditions || inIngredients || inDetails || inCategory) {
      let add = 0;
      if (inName) add += 4;
      if (inConcerns || inConditions) add += 4;
      if (inIngredients) add += 3;
      if (inCategory) add += 1;
      if (inDetails) add += 1;
      score += add;
    }
  }

  const hitIngr = intent.tokens
    .map((t) => normalizeText(t))
    .filter((t) => ingredients.some((i) => i.includes(t)))
    .slice(0, 3);

  if (hitIngr.length) reasons.push(`Ingrediente relevante: ${hitIngr.join(", ")}`);

  return { score, reasons: uniq(reasons).slice(0, 4) };
}

/* ---------------- UI CARDS ---------------- */
function FavoriteCard({ p, onRemove, onAddToRoutine, onOpen }) {
  const shortDetails =
    (p.details || "").length > 120 ? p.details.slice(0, 120) + "…" : p.details || "";

  return (
    <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500">{p.category || "product"}</div>
          <h3 className="mt-1 font-semibold text-slate-900 leading-snug">{p.name}</h3>
        </div>
        <div className="shrink-0 text-sm font-semibold text-slate-900">{p.priceRon} RON</div>
      </div>

      <p className="mt-3 text-sm text-slate-600 leading-relaxed">{shortDetails}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {(p.skinTypes || []).slice(0, 2).map((x) => (
          <Chip key={"st-" + p._id + x}>{x}</Chip>
        ))}
        {(p.concerns || []).slice(0, 2).map((x) => (
          <Chip key={"c-" + p._id + x}>{x}</Chip>
        ))}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          onClick={() => onRemove(p)}
          className="px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
        >
          ✖ Elimină
        </button>
        <button
          onClick={() => onAddToRoutine(p)}
          className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
        >
          ➕ Rutina
        </button>
        <button
          onClick={() => onOpen(p)}
          className="ml-auto px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
        >
          Detalii
        </button>
      </div>
    </div>
  );
}

function ProductModal({ open, product, onClose }) {
  if (!open || !product) return null;
  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl rounded-3xl bg-white shadow-lg border border-slate-100 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500">{product.category}</div>
              <h3 className="mt-1 text-xl font-semibold text-slate-900">{product.name}</h3>
            </div>
            <div className="text-sm font-semibold text-slate-900">{product.priceRon} RON</div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(product.skinTypes || []).map((x) => (
              <Chip key={"st-" + x}>{x}</Chip>
            ))}
            {(product.concerns || []).map((x) => (
              <Chip key={"c-" + x}>{x}</Chip>
            ))}
            {(product.ingredients || []).map((x) => (
              <Chip key={"i-" + x}>{x}</Chip>
            ))}
          </div>

          <div className="mt-4">
            <div className="text-sm font-medium text-slate-900">Detalii</div>
            <p className="mt-2 text-sm text-slate-700 whitespace-pre-line">{product.details}</p>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
            >
              Închide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderRow({ label, value, onChange }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-slate-800">{label}</div>
        <div className="text-sm font-semibold text-slate-900">{value}/10</div>
      </div>
      <input
        type="range"
        min="0"
        max="10"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full"
      />
      <div className="mt-1 flex justify-between text-[11px] text-slate-400">
        <span>0</span>
        <span>5</span>
        <span>10</span>
      </div>
    </div>
  );
}

function MiniLineChart({ points, height = 140 }) {
  if (!points?.length) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-8 text-sm text-slate-600">
        Nu ai încă date pentru grafic. Adaugă un “check-in”.
      </div>
    );
  }

  const w = 520;
  const h = height;
  const pad = 18;

  const minY = 0;
  const maxY = 10;

  const stepX = points.length === 1 ? 0 : (w - pad * 2) / (points.length - 1);

  const toXY = (idx, y) => {
    const x = pad + idx * stepX;
    const t = (y - minY) / (maxY - minY);
    const yy = h - pad - t * (h - pad * 2);
    return { x, y: yy };
  };

  const coords = points.map((p, i) => toXY(i, p.y));
  const d = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 overflow-hidden">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
        {[0, 2, 4, 6, 8, 10].map((v) => {
          const y = toXY(0, v).y;
          return (
            <g key={v}>
              <line x1={pad} y1={y} x2={w - pad} y2={y} stroke="rgba(15,23,42,0.06)" />
              <text x={6} y={y + 4} fontSize="10" fill="rgba(15,23,42,0.45)">
                {v}
              </text>
            </g>
          );
        })}

        <path d={d} fill="none" stroke="rgba(15,23,42,0.85)" strokeWidth="2.5" />
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r="4" fill="rgba(236,72,153,0.9)" />
        ))}
      </svg>

      <div className="mt-3 flex justify-between text-[11px] text-slate-500">
        {points.map((p, idx) => (
          <span key={idx} className="truncate max-w-[70px]">
            {p.xLabel}
          </span>
        ))}
      </div>
    </div>
  );
}

function ProductSearchPicker({ selectedIds, setSelectedIds, title = "Caută produse", onProductsLoaded }) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);

  async function search() {
    const query = q.trim();
    if (!query) return;
    setLoading(true);
    try {
      const res = await api.get("/products", { params: { q: query, limit: 30 } });
      const data = res.data || [];
      setResults(data);
      onProductsLoaded?.(data);
    } finally {
      setLoading(false);
    }
  }

  function toggle(id) {
    if (selectedIds.includes(id)) setSelectedIds(selectedIds.filter((x) => x !== id));
    else setSelectedIds([...selectedIds, id]);
  }

  return (
    <div className="rounded-3xl border border-slate-100 bg-slate-50 p-4">
      <div className="text-xs font-medium text-slate-700">{title}</div>

      <div className="mt-2 flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ex: acnee, niacinamide, retinol, cleanser…"
          className="flex-1 px-4 py-2 rounded-2xl border border-slate-200 bg-white"
        />
        <button onClick={search} className="px-4 py-2 rounded-2xl bg-slate-900 text-white text-sm hover:bg-slate-800">
          Caută
        </button>
      </div>

      {loading && <div className="mt-3 text-sm text-slate-600">Caut…</div>}

      {!loading && results.length > 0 && (
        <div className="mt-3 grid gap-2">
          {results.map((p) => {
            const active = selectedIds.includes(p._id);
            return (
              <button
                key={p._id}
                type="button"
                onClick={() => toggle(p._id)}
                className={
                  "w-full text-left rounded-2xl border px-4 py-3 transition " +
                  (active ? "bg-pink-100 border-pink-200" : "bg-white border-slate-100 hover:bg-slate-50")
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">{p.category}</div>
                    <div className="text-sm font-medium text-slate-900 truncate">{p.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(p.concerns || []).slice(0, 2).map((x) => (
                        <span
                          key={x}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-slate-50 border border-slate-100 text-slate-600"
                        >
                          {x}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-sm font-semibold text-slate-900">{p.priceRon} RON</div>
                </div>
                <div className="mt-2 text-xs text-slate-600">{active ? "✅ Selectat" : "Selectează"}</div>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 text-xs text-slate-500">
        Selectate: <span className="font-medium text-slate-700">{selectedIds.length}</span>
      </div>
    </div>
  );
}

function SuggestionCard({ item, isSelected, onToggleSelect, onAddToRoutine, onSaveFavorite, onOpen }) {
  const p = item.product;
  const shortDetails = (p.details || "").length > 120 ? p.details.slice(0, 120) + "…" : p.details || "";

  return (
    <div
      className={
        "rounded-3xl border bg-white shadow-sm p-5 cursor-pointer transition " +
        (isSelected ? "border-pink-200 bg-pink-50/40" : "border-slate-100 hover:bg-slate-50")
      }
      onClick={() => onToggleSelect(p)}
      role="button"
      tabIndex={0}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500">{p.category}</div>
          <div className="mt-1 font-semibold text-slate-900 flex items-center gap-2">
            {p.name}
            {isSelected ? (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-pink-100 border border-pink-200 text-pink-700">
                Selectat
              </span>
            ) : null}
          </div>
        </div>
        <div className="text-sm font-semibold text-slate-900">{p.priceRon} RON</div>
      </div>

      <div className="mt-3 text-sm text-slate-600">{shortDetails}</div>

      {item.reasons?.length ? (
        <div className="mt-4 rounded-2xl border border-pink-100 bg-pink-50 px-4 py-3">
          <div className="text-xs font-medium text-pink-700">De ce îl sugerăm</div>
          <ul className="mt-2 text-xs text-slate-700 list-disc pl-4 space-y-1">
            {item.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 flex gap-2" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => onSaveFavorite(p)}
          className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
        >
          ❤️ Salvează
        </button>
        <button
          onClick={() => onAddToRoutine(p)}
          className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
        >
          ➕ Rutina
        </button>
        <button
          onClick={() => onOpen(p)}
          className="ml-auto px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
        >
          Detalii
        </button>
      </div>

      <div className="mt-3 text-xs text-slate-500">Click pe card = adaugă/șterge din “Produse folosite”</div>
    </div>
  );
}

/* ---------------- NOTES TAGGING (Auto-tagging) ---------------- */
function autoTagsFromNote(text) {
  const t = normalizeText(text);
  const tags = [];

  const map = [
    { tag: "acnee", keys: ["acnee", "cos", "comed", "pustul", "punct negru"] },
    { tag: "roseata", keys: ["roseat", "roș", "rosu", "inflamat", "iritat"] },
    { tag: "hidratare", keys: ["uscat", "usc", "deshidrat", "hidrata", "barier", "ceramid"] },
    { tag: "sebum", keys: ["gras", "sebum", "ulei", "pori", "lucios"] },
    { tag: "spf", keys: ["spf", "soare", "uv", "sunscreen"] },
    { tag: "retinoid", keys: ["retinol", "retinal", "tretinoin", "adapalene", "retinoid"] },
    { tag: "exfoliere", keys: ["aha", "bha", "acid", "glicolic", "lactic", "salicilic", "exfol"] },
    { tag: "calmare", keys: ["calm", "sensibil", "panthenol", "centella", "cica"] },
    { tag: "bariera", keys: ["barier", "ceramide", "cholesterol", "fatty"] },
  ];

  for (const m of map) {
    if (m.keys.some((k) => t.includes(normalizeText(k)))) tags.push(m.tag);
  }

  const kws = extractKeywords(text).slice(0, 4);
  kws.forEach((k) => {
    if (k.length >= 5) tags.push(k);
  });

  return uniq(tags).slice(0, 8);
}

/* ---------------- INGREDIENT CONFLICT CHECKER (AI-like) ---------------- */
function detectConflicts(products) {
  const text = normalizeText(
    products
      .map((p) => [p.name, p.category, ...(p.ingredients || []), ...(p.concerns || []), p.details || ""].join(" "))
      .join(" ")
  );

  const has = (kw) => text.includes(normalizeText(kw));
  const conflicts = [];

  const hasRetinoid = has("retinol") || has("retinal") || has("tretinoin") || has("adapalene") || has("retinoid");
  const hasAha =
    has("aha") || has("glycolic") || has("glicolic") || has("lactic") || has("mandelic") || has("acid exfol");
  const hasBha = has("bha") || has("salicylic") || has("salicilic");
  const hasBpo = has("benzoyl") || has("peroxid") || has("benzoyl peroxide");
  const hasVitC = has("vitamin c") || has("ascorbic") || has("ascorbic acid") || has("l-ascorbic");
  const hasStrongFragrance = has("parfum") || has("fragrance");

  if (hasRetinoid && (hasAha || hasBha)) {
    conflicts.push({
      level: "medium",
      title: "Retinoid + exfolianți (AHA/BHA)",
      msg:
        "Împreună pot irita (în special pe ten sensibil). De obicei se alternează: retinoid în seri diferite față de AHA/BHA.",
    });
  }

  if (hasRetinoid && hasBpo) {
    conflicts.push({
      level: "high",
      title: "Retinoid + Benzoyl Peroxide",
      msg:
        "Combinația poate crește iritația. O abordare mai blândă: alternează zilele sau folosește unul dimineața și altul seara (dacă tolerezi).",
    });
  }

  if ((hasAha || hasBha) && hasVitC) {
    conflicts.push({
      level: "low",
      title: "Exfolianți (AHA/BHA) + Vitamina C",
      msg:
        "Pentru unele persoane poate fi prea activ într-o singură rutină. Dacă apare usturime, separă: Vit C dimineața, exfoliant seara (rar).",
    });
  }

  if (hasStrongFragrance && (hasRetinoid || hasAha || hasBha)) {
    conflicts.push({
      level: "low",
      title: "Parfum + active puternice",
      msg:
        "Parfumul poate fi un iritant suplimentar când folosești active. Dacă ai roșeață/usturime, preferă formule fără parfum.",
    });
  }

  return conflicts;
}

/* ---------------- SMART ROUTINE COACH ---------------- */
function buildCoachTips({ acne, redness, dryness, oil }, conflicts) {
  const tips = [];

  if (dryness >= 7) {
    tips.push(
      "Focus pe barieră: cleanser blând + cremă cu ceramide/panthenol; evită exfolierea 2-3 zile."
    );
  } else if (dryness >= 5) {
    tips.push("Hidratare extra: adaugă un serum hidratant și aplică cremă pe pielea ușor umedă.");
  }

  if (redness >= 7) {
    tips.push("Calmare: produse cu centella/cica/panthenol; redu numărul de active în aceeași zi.");
  } else if (redness >= 5) {
    tips.push("Ten sensibil azi: păstrează rutina simplă și evită mixuri puternice.");
  }

  if (acne >= 7) {
    tips.push("Acnee activă: țintește 1 activ principal (ex: BHA sau retinoid) și menține SPF zilnic.");
  } else if (acne >= 5) {
    tips.push("Menține consistența: curățare blândă + un activ ușor + hidratant non-comedogenic.");
  }

  if (oil >= 7) {
    tips.push("Sebum mare: gel-cleanser, texturi light, niacinamide/zinc; evită supracurățarea.");
  } else if (oil >= 5) {
    tips.push("Pori încărcați: adaugă ocazional BHA (1-2x/săptămână) dacă nu ești sensibilă.");
  }

  if (!tips.length) tips.push("Arată bine azi 🌸 Menține o rutină simplă și consistentă (SPF, hidratare, blândețe).");

  if (conflicts?.length) {
    tips.push("Observ: ai o combinație care poate irita — vezi avertizările și încearcă alternarea activelor.");
  }

  return tips.slice(0, 4);
}

/* ---------------- WEEKLY INSIGHTS ---------------- */
function avg(arr) {
  if (!arr.length) return null;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

function getWeekInsights(checkins) {
  const sorted = [...checkins].sort((a, b) => (a.date > b.date ? 1 : -1));
  const last7 = sorted.slice(-7);
  const prev7 = sorted.slice(Math.max(0, sorted.length - 14), Math.max(0, sorted.length - 7));

  const getMetricAvg = (list, key) => avg(list.map((c) => Number(c.metrics?.[key] ?? 0)));

  const a1 = getMetricAvg(last7, "acne");
  const r1 = getMetricAvg(last7, "redness");
  const d1 = getMetricAvg(last7, "dryness");
  const o1 = getMetricAvg(last7, "oil");

  const a0 = getMetricAvg(prev7, "acne");
  const r0 = getMetricAvg(prev7, "redness");
  const d0 = getMetricAvg(prev7, "dryness");
  const o0 = getMetricAvg(prev7, "oil");

  const hasPrev = prev7.length >= 3 && last7.length >= 3;

  const deltas = hasPrev
    ? {
        acne: a1 - a0,
        redness: r1 - r0,
        dryness: d1 - d0,
        oil: o1 - o0,
      }
    : null;

  const best = deltas ? Object.entries(deltas).sort((a, b) => a[1] - b[1])[0] : null;
  const worst = deltas ? Object.entries(deltas).sort((a, b) => b[1] - a[1])[0] : null;

  return {
    hasPrev,
    last7Count: last7.length,
    prev7Count: prev7.length,
    averages: { acne: a1, redness: r1, dryness: d1, oil: o1 },
    deltas,
    best,
    worst,
  };
}

/* ---------------- HERO USER BADGE (avatar + nume ca în Navbar/Profile) ---------------- */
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

/* ---------------- MAIN PAGE ---------------- */
export default function Journal() {
  const { user } = useAuth();

  const {
    state,
    loading: stateLoading,
    saving: stateSaving,
    setFavorites: saveFavorites,
    setRoutine: saveRoutine,
    setJournalPhotos: saveJournalPhotos,
    setJournalNotes: saveJournalNotes,
    setCheckins: saveCheckins,
    setProductCache: saveProductCache,
  } = useUserState();

  const toast = useToast();

  const favorites = state?.favorites || [];
  const routine = state?.routine || { AM: [], PM: [] };
  const photos = state?.journalPhotos || [];
  const notes = state?.journalNotes || [];
  const checkins = state?.checkins || [];
  const productCache = state?.productCache || {};

  // Din DB (aceeași sursă ca la Profile/Navbar)
  const avatar = state?.profile?.avatarDataUrl || "";
  const displayName =
    (state?.profile?.displayName || "").trim() ||
    (user?.name || "").trim() ||
    (user?.email || "Utilizator").trim();

  const [openProduct, setOpenProduct] = useState(null);

  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoDate, setPhotoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [photoUsedIds, setPhotoUsedIds] = useState([]);

  const [noteTitle, setNoteTitle] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteFilter, setNoteFilter] = useState(""); // NEW
  const [tagFilter, setTagFilter] = useState(null); // NEW

  const [checkinDate, setCheckinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mAcne, setMAcne] = useState(3);
  const [mRedness, setMRedness] = useState(3);
  const [mDryness, setMDryness] = useState(3);
  const [mOil, setMOil] = useState(3);
  const [checkinNote, setCheckinNote] = useState("");
  const [checkinUsedIds, setCheckinUsedIds] = useState([]);
  const [metricView, setMetricView] = useState("acne");

  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [lastSuggestQuery, setLastSuggestQuery] = useState("");

  const productCacheRef = useRef(productCache);
  useEffect(() => {
    productCacheRef.current = productCache;
  }, [productCache]);

  function persistFavorites(next) {
    return saveFavorites(next);
  }
  function persistRoutine(next) {
    return saveRoutine(next);
  }
  function persistPhotos(next) {
    return saveJournalPhotos(next);
  }
  function persistNotes(next) {
    return saveJournalNotes(next);
  }
  function persistCheckins(next) {
    return saveCheckins(next);
  }

  function cacheProducts(list) {
    if (!Array.isArray(list) || list.length === 0) return;
    const next = { ...productCacheRef.current };
    let changed = false;

    for (const p of list) {
      if (!p?._id) continue;
      if (!next[p._id]) {
        next[p._id] = {
          _id: p._id,
          name: p.name,
          category: p.category,
          priceRon: p.priceRon,
          ingredients: p.ingredients || [],
          concerns: p.concerns || [],
          details: p.details || "",
        };
        changed = true;
      } else {
        const cur = next[p._id];
        const enriched = {
          ...cur,
          name: cur.name || p.name,
          category: cur.category || p.category,
          priceRon: cur.priceRon ?? p.priceRon,
          ingredients: (cur.ingredients?.length ? cur.ingredients : p.ingredients) || [],
          concerns: (cur.concerns?.length ? cur.concerns : p.concerns) || [],
          details: cur.details || p.details || "",
        };
        if (JSON.stringify(enriched) !== JSON.stringify(cur)) {
          next[p._id] = enriched;
          changed = true;
        }
      }
    }

    if (changed) {
      // Salvăm cache-ul în DB (state per user)
      saveProductCache(next);
    }
  }

  if (stateLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-8 text-slate-700">
          Se încarcă datele contului…
        </div>
      </div>
    );
  }

  /* ---------------- Favorites ---------------- */
  function removeFavorite(p) {
    persistFavorites(favorites.filter((x) => x._id !== p._id));
  }
  function saveFavorite(p) {
    cacheProducts([p]);
    const next = [...favorites.filter((x) => x._id !== p._id), p];
    persistFavorites(next);
    toast.success("Produs salvat ✅");
  }

  function addToRoutine(p) {
    cacheProducts([p]);
    const existing = routine;
    const times = p?.usage?.time?.length ? p.usage.time : ["PM"];
    const next = { ...existing };

    times.forEach((t) => {
      if (!next[t]) next[t] = [];
      if (!next[t].some((x) => x._id === p._id)) next[t].push(p);
    });

    persistRoutine(next);
    toast.success("Adăugat în rutină ✅");
  }

  /* ---------------- Photos + AI Photo Assistant ---------------- */
  function onPickPhotoFiles(e) {
    const files = Array.from(e.target.files || []).slice(0, 3);
    setPhotoFiles(files);
  }

  function findCheckinByDate(date) {
    return checkins.find((c) => c.date === date) || null;
  }

  function getProductNameById(id) {
    return productCache[id]?.name || "Produs";
  }

  function aiSuggestPhotoCaption() {
    const day = findCheckinByDate(photoDate);
    const usedNames = photoUsedIds.slice(0, 5).map(getProductNameById);

    const lines = [];
    lines.push(`Astăzi am făcut un mic check-in ✨ (${formatDateLabel(photoDate)}).`);

    if (day) {
      const { acne, redness, dryness, oil } = day.metrics || {};
      lines.push(`Scoruri: acnee ${acne}/10, roșeață ${redness}/10, uscăciune ${dryness}/10, sebum ${oil}/10.`);
      if (day.note) lines.push(`Observație: ${day.note}`);
    } else {
      lines.push(`Nu am un check-in salvat pe această dată, dar îmi notez progresul vizual.`);
    }

    if (usedNames.length) {
      lines.push(`Produse folosite: ${usedNames.join(", ")}.`);
    } else {
      lines.push(`Produse folosite: (de completat).`);
    }

    lines.push(`Ce observ la ten: (ex: mai calm / mai luminos / mai puține coșuri / ușor iritat).`);

    setPhotoCaption(lines.join("\n"));
  }

  async function addPhotoEntry() {
    if (photoFiles.length === 0) {
      toast.error("Alege cel puțin o poză.");
      return;
    }

    const urls = await Promise.all(photoFiles.map(toDataURL));
    const now = new Date().toISOString();

    const newEntries = urls.map((dataUrl) => ({
      id: crypto.randomUUID(),
      dataUrl,
      caption: photoCaption.trim(),
      date: photoDate,
      usedProductIds: photoUsedIds,
      createdAt: now,
    }));

    persistPhotos([...newEntries, ...photos]);

    setPhotoFiles([]);
    setPhotoCaption("");
    setPhotoUsedIds([]);
    setPhotoDate(new Date().toISOString().slice(0, 10));
  }

  function deletePhoto(id) {
    persistPhotos(photos.filter((p) => p.id !== id));
  }

  /* ---------------- Notes + Auto-tagging + Filters ---------------- */
  function addNote() {
    const t = noteTitle.trim();
    const txt = noteText.trim();
    if (!t || !txt) {
      toast.error("Completează titlul și notița.");
      return;
    }

    const now = new Date().toISOString();
    const tags = autoTagsFromNote(`${t}\n${txt}`);
    const entry = { id: crypto.randomUUID(), title: t, text: txt, tags, createdAt: now };
    persistNotes([entry, ...notes]);

    setNoteTitle("");
    setNoteText("");
  }

  function deleteNote(id) {
    persistNotes(notes.filter((n) => n.id !== id));
  }

  const allNoteTags = useMemo(() => {
    const tags = [];
    notes.forEach((n) => (n.tags || []).forEach((t) => tags.push(t)));
    return uniq(tags).slice(0, 30);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = normalizeText(noteFilter);
    return notes.filter((n) => {
      const okTag = tagFilter ? (n.tags || []).includes(tagFilter) : true;
      if (!q) return okTag;
      const blob = normalizeText(`${n.title} ${n.text} ${(n.tags || []).join(" ")}`);
      return okTag && blob.includes(q);
    });
  }, [notes, noteFilter, tagFilter]);

  /* ---------------- Check-in + AI Suggestions + Save B ---------------- */
  function addCheckin() {
    const aiPack =
      suggestions.length > 0
        ? {
            query: lastSuggestQuery,
            generatedAt: new Date().toISOString(),
            items: suggestions.map((x) => ({
              _id: x.product._id,
              name: x.product.name,
              category: x.product.category,
              priceRon: x.product.priceRon,
              score: x.score,
              bucket: x.bucket || "General",
              reasons: x.reasons || [],
            })),
          }
        : null;

    cacheProducts(suggestions.map((x) => x.product).concat(favorites, routine.AM || [], routine.PM || []));

    const entry = {
      id: crypto.randomUUID(),
      date: checkinDate,
      metrics: { acne: mAcne, redness: mRedness, dryness: mDryness, oil: mOil },
      note: checkinNote.trim(),
      usedProductIds: checkinUsedIds,
      ai: aiPack,
      createdAt: new Date().toISOString(),
    };

    const withoutSameDate = checkins.filter((c) => c.date !== checkinDate);
    const next = [entry, ...withoutSameDate].sort((a, b) => (a.date < b.date ? 1 : -1));
    persistCheckins(next);

    toast.success("Check-in salvat ✅");
  }

  function deleteCheckin(id) {
    persistCheckins(checkins.filter((c) => c.id !== id));
  }

  /* ---------------- Chart + expand with full list ---------------- */
  const chartPoints = useMemo(() => {
    const sorted = [...checkins].sort((a, b) => (a.date > b.date ? 1 : -1));
    return sorted.map((c) => ({
      xLabel: c.date.slice(5),
      y: Number(c.metrics?.[metricView] ?? 0),
    }));
  }, [checkins, metricView]);

  const chartHeight = useMemo(() => {
    const base = 140;
    const extra = Math.max(0, chartPoints.length - 10) * 6;
    return Math.min(300, base + extra);
  }, [chartPoints.length]);

  /* ---------------- AI Suggestions builder ---------------- */
  function buildSuggestionIntentFromScores() {
    const symptoms = [];
    const tokens = [];

    if (mAcne >= 6) symptoms.push("acnee");
    if (mRedness >= 6) symptoms.push("roseata");
    if (mDryness >= 6) symptoms.push("bariera", "deshidratare");
    if (mOil >= 6) symptoms.push("sebum", "pori");

    if (mAcne >= 4) tokens.push("comedone", "cos");
    if (mRedness >= 4) tokens.push("sensibil", "calmare");
    if (mDryness >= 4) tokens.push("hidratare", "ceramide", "panthenol");
    if (mOil >= 4) tokens.push("niacinamide", "zinc", "oil-free");

    tokens.push(...extractKeywords(checkinNote));

    const query = uniq([...symptoms, ...tokens]).join(" ").trim();
    return {
      query,
      intent: {
        skinType: "",
        symptoms,
        tokens: uniq(tokens),
      },
    };
  }

  async function generateSuggestions() {
    const { query, intent } = buildSuggestionIntentFromScores();
    if (!query) {
      toast.info("Adaugă câteva detalii (scoruri sau notă) ca să generăm sugestii.");
      return;
    }

    setSuggestLoading(true);
    setLastSuggestQuery(query);

    try {
      const res = await api.get("/products", { params: { q: query, limit: 200 } });
      const candidates = res.data || [];
      cacheProducts(candidates);

      const scored = candidates
        .map((p) => ({ product: p, ...scoreProduct(p, intent) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);

      const withBucket = scored.map((x) => {
        const text = normalizeText(
          [x.product.category, ...(x.product.concerns || []), ...(x.product.conditions || []), x.product.details].join(
            " "
          )
        );

        let bucket = "General";
        if (text.includes("acnee") || text.includes("comed") || text.includes("cos")) bucket = "Acnee";
        else if (text.includes("roseat") || text.includes("calm") || text.includes("sensibil")) bucket = "Calmare";
        else if (
          text.includes("barier") ||
          text.includes("ceramide") ||
          text.includes("panthenol") ||
          text.includes("hidrata")
        )
          bucket = "Barieră";
        else if (text.includes("sebum") || text.includes("por") || text.includes("oil") || text.includes("niacinamide"))
          bucket = "Sebum";

        return { ...x, bucket };
      });

      cacheProducts(withBucket.map((x) => x.product));
      setSuggestions(withBucket);
    } finally {
      setSuggestLoading(false);
    }
  }

  function toggleSelectFromSuggestion(p) {
    cacheProducts([p]);
    if (checkinUsedIds.includes(p._id)) setCheckinUsedIds(checkinUsedIds.filter((x) => x !== p._id));
    else setCheckinUsedIds([...checkinUsedIds, p._id]);
  }

  function applyTopSuggestions({ addToFavorites = false } = {}) {
    if (!suggestions.length) {
      toast.info("Generează sugestii întâi.");
      return;
    }
    const top = suggestions.slice(0, 2).map((x) => x.product);

    top.forEach((p) => {
      addToRoutine(p);
      if (addToFavorites) saveFavorite(p);
    });

    const ids = top.map((p) => p._id);
    setCheckinUsedIds(uniq([...checkinUsedIds, ...ids]));
    toast.success("Am aplicat top sugestiile ✅");
  }

  const suggestionsByBucket = useMemo(() => {
    const buckets = ["Acnee", "Calmare", "Barieră", "Sebum", "General"];
    const map = new Map(buckets.map((b) => [b, []]));
    suggestions.forEach((x) => {
      const b = x.bucket || "General";
      if (!map.has(b)) map.set(b, []);
      map.get(b).push(x);
    });
    return map;
  }, [suggestions]);

  /* ---------------- Ingredient conflicts (for current check-in selection) ---------------- */
  const selectedProductsForConflict = useMemo(() => {
    const prods = checkinUsedIds
      .map((id) => productCache[id])
      .filter(Boolean)
      .map((p) => ({
        _id: p._id,
        name: p.name,
        category: p.category,
        priceRon: p.priceRon,
        ingredients: p.ingredients || [],
        concerns: p.concerns || [],
        details: p.details || "",
      }));
    return prods;
  }, [checkinUsedIds, productCache]);

  const conflicts = useMemo(() => detectConflicts(selectedProductsForConflict), [selectedProductsForConflict]);

  const coachTips = useMemo(
    () => buildCoachTips({ acne: mAcne, redness: mRedness, dryness: mDryness, oil: mOil }, conflicts),
    [mAcne, mRedness, mDryness, mDryness, mOil, conflicts]
  );

  /* ---------------- Weekly Insights ---------------- */
  const weekly = useMemo(() => getWeekInsights(checkins), [checkins]);

  const favCount = favorites.length;
  const photoCount = photos.length;
  const noteCount = notes.length;
  const checkinCount = checkins.length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-100 bg-gradient-to-br from-pink-50 via-white to-white p-8">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-pink-100 text-pink-700 text-xs font-medium">
              Jurnal personal • progres • rutină • AI
            </div>

            <h1 className="mt-4 text-3xl md:text-4xl font-semibold text-slate-900">Jurnal SkinMatrix</h1>

            
            <UserBadge avatar={avatar} name={displayName} />

            <p className="mt-3 text-slate-600 leading-relaxed">
              Produse favorite, Check-in-uri, Poze Și Notițe, Sugestii, Calendar Personalizat.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                ❤️ {favCount} favorite
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                🖼️ {photoCount} poze
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                📝 {noteCount} notițe
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                📊 {checkinCount} check-in
              </span>
              {stateSaving ? (
                <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-pink-700">
                  Se salvează…
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
              <img
                  src="/home/jurnal1.jpg"
                  alt="Recomandare skincare 1"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/jurnal3.jpg"
                  alt="Recomandare skincare 2"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/jurnal2.jpg"
                  alt="Recomandare skincare 3"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
           </div>   
        </div>
      </div>

      {/* FAVORITES FIRST */}
      <div className="mt-8">
        <Section
          title="❤️ Produse favorite"
          subtitle="Produsele salvate cu inimioară. Le poți adăuga direct în rutină."
          right={<div className="text-sm text-slate-500">{favCount} produse</div>}
        >
          {favorites.length === 0 ? (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
              Nu ai încă produse favorite. Apasă ❤️ la un produs și va apărea aici.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {favorites.map((p) => (
                <FavoriteCard
                  key={p._id}
                  p={p}
                  onRemove={removeFavorite}
                  onAddToRoutine={addToRoutine}
                  onOpen={setOpenProduct}
                />
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* Rest in 2 columns */}
      <div className="mt-4 grid lg:grid-cols-2 gap-4">
        {/* LEFT: Chart + Weekly insights + Full checkins */}
        <Section
          title="📈 Progres (grafic)"
          subtitle="Graficul se bazează pe toate check-in-urile tale. Poți schimba metrică."
          right={
            <div className="flex flex-wrap gap-2">
              <PillButton active={metricView === "acne"} onClick={() => setMetricView("acne")}>
                Acnee
              </PillButton>
              <PillButton active={metricView === "redness"} onClick={() => setMetricView("redness")}>
                Roșeață
              </PillButton>
              <PillButton active={metricView === "dryness"} onClick={() => setMetricView("dryness")}>
                Uscăciune
              </PillButton>
              <PillButton active={metricView === "oil"} onClick={() => setMetricView("oil")}>
                Sebum
              </PillButton>
            </div>
          }
        >
          <MiniLineChart points={chartPoints} height={chartHeight} />

          {/* Weekly Insights */}
          <div className="mt-4 rounded-3xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">🤖 Weekly Insights</div>
                <div className="mt-1 text-xs text-slate-600">Rezumat automat pe baza ultimelor check-in-uri.</div>
              </div>
              <Chip tone="slate">{weekly.last7Count}/7 zile</Chip>
            </div>

            {!weekly.hasPrev ? (
              <div className="mt-3 text-sm text-slate-600">
                Adaugă încă câteva check-in-uri ca să comparăm ultimele 7 zile cu săptămâna anterioară.
              </div>
            ) : (
              <div className="mt-3 grid gap-2">
                <div className="text-sm text-slate-700">
                  <span className="font-medium text-slate-900">Medii ultimele 7 zile:</span> acnee{" "}
                  {weekly.averages.acne?.toFixed(1)}/10 • roșeață {weekly.averages.redness?.toFixed(1)}/10 • uscăciune{" "}
                  {weekly.averages.dryness?.toFixed(1)}/10 • sebum {weekly.averages.oil?.toFixed(1)}/10
                </div>

                <div className="rounded-2xl bg-white border border-slate-100 px-4 py-3 text-sm text-slate-700">
                  <div className="font-semibold text-slate-900">Ce s-a schimbat</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(weekly.deltas || {}).map(([k, v]) => (
                      <Chip key={k} tone={v < 0 ? "pink" : "slate"}>
                        {k}: {v >= 0 ? "+" : ""}
                        {v.toFixed(1)}
                      </Chip>
                    ))}
                  </div>
                  <div className="mt-3 text-xs text-slate-600">
                    (Valori negative = îmbunătățire, valori pozitive = posibil mai intens.)
                  </div>
                </div>

                {weekly.best ? (
                  <div className="text-sm text-slate-700">
                    🌸 Cea mai mare îmbunătățire:{" "}
                    <span className="font-semibold text-slate-900">{weekly.best[0]}</span> ({weekly.best[1].toFixed(1)})
                  </div>
                ) : null}

                {weekly.worst ? (
                  <div className="text-sm text-slate-700">
                    ⚠️ Cel mai sensibil:{" "}
                    <span className="font-semibold text-slate-900">{weekly.worst[0]}</span> (+{weekly.worst[1].toFixed(1)}
                    )
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Full checkins list */}
          <div className="mt-4 rounded-3xl border border-slate-100 bg-slate-50 p-4">
            <div className="text-sm font-semibold text-slate-900">Toate check-in-urile</div>

            {checkins.length === 0 ? (
              <div className="mt-2 text-sm text-slate-600">Nu ai încă check-in-uri.</div>
            ) : (
              <div className="mt-3 grid gap-2">
                {[...checkins]
                  .sort((a, b) => (a.date < b.date ? 1 : -1))
                  .map((c) => (
                    <div key={c.id} className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{formatDateLabel(c.date)}</div>

                          <div className="mt-1 text-xs text-slate-600">
                            Acnee {c.metrics.acne}/10 • Roșeață {c.metrics.redness}/10 • Uscăciune {c.metrics.dryness}
                            /10 • Sebum {c.metrics.oil}/10
                          </div>

                          {c.note ? (
                            <div className="mt-2 text-sm text-slate-700 whitespace-pre-line">{c.note}</div>
                          ) : null}

                          {c.usedProductIds?.length ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {c.usedProductIds.slice(0, 6).map((id) => (
                                <Chip key={id}>{getProductNameById(id)}</Chip>
                              ))}
                              {c.usedProductIds.length > 6 ? (
                                <span className="text-xs text-slate-500">+{c.usedProductIds.length - 6}…</span>
                              ) : null}
                            </div>
                          ) : null}

                          {c.ai?.items?.length ? (
                            <div className="mt-3 rounded-2xl border border-pink-100 bg-pink-50 px-4 py-3">
                              <div className="text-xs font-medium text-pink-700">AI a sugerat (salvat în check-in)</div>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {c.ai.items.slice(0, 4).map((it) => (
                                  <span
                                    key={it._id}
                                    className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-pink-100 text-slate-700"
                                  >
                                    {it.name}
                                  </span>
                                ))}
                                {c.ai.items.length > 4 ? (
                                  <span className="text-xs text-slate-500">+{c.ai.items.length - 4}…</span>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <button
                          onClick={() => deleteCheckin(c.id)}
                          className="px-3 py-2 rounded-full text-xs border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                        >
                          Șterge
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </Section>

        {/* RIGHT: Check-in + Coach + Conflicts + Suggestions */}
        <Section
          title="✅ Check-in zilnic"
          subtitle="Notează cum arată pielea azi. AI îți poate sugera produse și îți oferă coaching."
          right={
            <button
              onClick={generateSuggestions}
              className="px-4 py-2 rounded-2xl bg-slate-900 text-white text-sm hover:bg-slate-800"
            >
              🤖 Generează sugestii
            </button>
          }
        >
          <div className="grid gap-3">
            <label className="block">
              <div className="text-xs font-medium text-slate-600 mb-1">Data</div>
              <input
                type="date"
                value={checkinDate}
                onChange={(e) => setCheckinDate(e.target.value)}
                className="w-full px-4 py-2 rounded-2xl border border-slate-200"
              />
            </label>

            <div className="grid md:grid-cols-2 gap-3">
              <SliderRow label="Acnee" value={mAcne} onChange={setMAcne} />
              <SliderRow label="Roșeață" value={mRedness} onChange={setMRedness} />
              <SliderRow label="Uscăciune" value={mDryness} onChange={setMDryness} />
              <SliderRow label="Sebum" value={mOil} onChange={setMOil} />
            </div>

            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">🧠 Smart Routine Coach</div>
                  <div className="mt-1 text-xs text-slate-600">Recomandări adaptate scorurilor tale (AI-like).</div>
                </div>
                <Chip tone="slate">azi</Chip>
              </div>

              <ul className="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-700">
                {coachTips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            <label className="block">
              <div className="text-xs font-medium text-slate-600 mb-1">Notă (opțional)</div>
              <textarea
                rows={3}
                value={checkinNote}
                onChange={(e) => setCheckinNote(e.target.value)}
                placeholder="Ex: am folosit SPF, am evitat exfolianții, roșeață mai mică…"
                className="w-full px-4 py-2 rounded-2xl border border-slate-200"
              />
            </label>

            <ProductSearchPicker
              selectedIds={checkinUsedIds}
              setSelectedIds={setCheckinUsedIds}
              title="Produse folosite (opțional) – caută în baza de date"
              onProductsLoaded={cacheProducts}
            />

            <div className="rounded-3xl border border-slate-100 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">🧪 Ingredient Conflict Checker</div>
                  <div className="mt-1 text-xs text-slate-600">
                    Verifică combinații care pot fi mai iritante pentru unele persoane.
                  </div>
                </div>
                <Chip tone={conflicts.length ? "pink" : "slate"}>{conflicts.length ? `${conflicts.length} alertă` : "OK"}</Chip>
              </div>

              {conflicts.length === 0 ? (
                <div className="mt-3 text-sm text-slate-600">
                  Nu am detectat combinații “risk” în produsele selectate (din ce avem în baza de date).
                </div>
              ) : (
                <div className="mt-3 grid gap-2">
                  {conflicts.map((c) => (
                    <div key={c.title} className="rounded-2xl border border-pink-100 bg-pink-50 px-4 py-3">
                      <div className="text-sm font-semibold text-slate-900">{c.title}</div>
                      <div className="mt-1 text-sm text-slate-700">{c.msg}</div>
                      <div className="mt-2 text-xs text-slate-600">
                        Nivel: <span className="font-medium">{c.level}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={addCheckin}
                className="px-5 py-2 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
              >
                Salvează check-in (și sugestiile AI dacă există)
              </button>

              <button
                onClick={() => applyTopSuggestions({ addToFavorites: false })}
                className="px-5 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                Aplică top sugestii → Rutina
              </button>

              <button
                onClick={() => applyTopSuggestions({ addToFavorites: true })}
                className="px-5 py-2 rounded-2xl border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100 text-sm"
              >
                Aplică top sugestii → Rutina + Favorite
              </button>

              <button
                onClick={() => {
                  setMAcne(3);
                  setMRedness(3);
                  setMDryness(3);
                  setMOil(3);
                  setCheckinNote("");
                  setCheckinUsedIds([]);
                  setCheckinDate(new Date().toISOString().slice(0, 10));
                  setSuggestions([]);
                  setLastSuggestQuery("");
                }}
                className="px-5 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                Reset
              </button>
            </div>

            <div className="mt-2">
              {suggestLoading && (
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                  Generez sugestii…
                </div>
              )}

              {!suggestLoading && suggestions.length > 0 && (
                <div className="mt-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-slate-900">Sugestii AI pentru check-in-ul curent</div>
                    <div className="text-xs text-slate-500 truncate max-w-[50%]">query: “{lastSuggestQuery}”</div>
                  </div>

                  {["Acnee", "Calmare", "Barieră", "Sebum", "General"].map((b) => {
                    const list = suggestionsByBucket.get(b) || [];
                    if (!list.length) return null;

                    return (
                      <div key={b} className="mt-4">
                        <div className="mb-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-50 border border-pink-100 text-pink-700 text-xs font-medium">
                          {b}
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                          {list.map((x) => (
                            <SuggestionCard
                              key={x.product._id}
                              item={x}
                              isSelected={checkinUsedIds.includes(x.product._id)}
                              onToggleSelect={toggleSelectFromSuggestion}
                              onAddToRoutine={addToRoutine}
                              onSaveFavorite={saveFavorite}
                              onOpen={setOpenProduct}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Section>

        {/* Photos */}
        <Section
          title="🖼️ Poze + produse folosite"
          subtitle="Adaugă poze cu progresul. Poți genera o descriere automată (AI)."
          right={<div className="text-sm text-slate-500">{photoCount} intrări</div>}
        >
          <div className="rounded-3xl border border-slate-100 bg-white p-4">
            <div className="grid md:grid-cols-2 gap-3">
              <label className="block">
                <div className="text-xs font-medium text-slate-600 mb-1">Data</div>
                <input
                  type="date"
                  value={photoDate}
                  onChange={(e) => setPhotoDate(e.target.value)}
                  className="w-full px-4 py-2 rounded-2xl border border-slate-200"
                />
              </label>

              <label className="block">
                <div className="text-xs font-medium text-slate-600 mb-1">Alege poze (1–3)</div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={onPickPhotoFiles}
                  className="block w-full text-sm text-slate-600"
                />
              </label>

              <label className="block md:col-span-2">
                <div className="text-xs font-medium text-slate-600 mb-1">Descriere (opțional)</div>
                <textarea
                  rows={4}
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Ex: ten mai calm, mai puține coșuri, ușoară uscăciune…"
                  className="w-full px-4 py-2 rounded-2xl border border-slate-200"
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={aiSuggestPhotoCaption}
                className="px-4 py-2 rounded-2xl border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100 text-sm"
              >
                🤖 Sugerează descriere (AI)
              </button>

              <button
                onClick={() => setPhotoCaption("")}
                className="px-4 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                Curăță descrierea
              </button>
            </div>

            <div className="mt-3">
              <ProductSearchPicker
                selectedIds={photoUsedIds}
                setSelectedIds={setPhotoUsedIds}
                title="Produse folosite (opțional) – caută în baza de date"
                onProductsLoaded={cacheProducts}
              />
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={addPhotoEntry}
                className="px-5 py-2 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
              >
                Adaugă în jurnal
              </button>
              <button
                onClick={() => {
                  setPhotoFiles([]);
                  setPhotoCaption("");
                  setPhotoUsedIds([]);
                  setPhotoDate(new Date().toISOString().slice(0, 10));
                }}
                className="px-5 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                Reset
              </button>
            </div>
          </div>

          {photos.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
              Nu ai încă poze în jurnal.
            </div>
          ) : (
            <div className="mt-4 grid sm:grid-cols-2 gap-4">
              {photos.map((p) => (
                <div key={p.id} className="rounded-3xl border border-slate-100 bg-white shadow-sm overflow-hidden">
                  <img src={p.dataUrl} alt="journal" className="h-52 w-full object-cover" />
                  <div className="p-4">
                    <div className="text-xs text-slate-500">
                      {formatDateLabel(p.date)} • {new Date(p.createdAt).toLocaleTimeString()}
                    </div>

                    {p.caption ? (
                      <div className="mt-2 text-sm text-slate-700 whitespace-pre-line">{p.caption}</div>
                    ) : (
                      <div className="mt-2 text-sm text-slate-500 italic">Fără descriere</div>
                    )}

                    {p.usedProductIds?.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {p.usedProductIds.slice(0, 6).map((id) => (
                          <Chip key={id}>{getProductNameById(id)}</Chip>
                        ))}
                        {p.usedProductIds.length > 6 ? (
                          <span className="text-xs text-slate-500">+{p.usedProductIds.length - 6}…</span>
                        ) : null}
                      </div>
                    ) : null}

                    <button
                      onClick={() => deletePhoto(p.id)}
                      className="mt-3 px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      Șterge
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* Notes */}
        <Section
          title="📝 Notițe + tag-uri (AI)"
          subtitle="Notițele sunt auto-etichetate. Poți filtra după tag-uri."
          right={<div className="text-sm text-slate-500">{noteCount} notițe</div>}
        >
          <div className="rounded-3xl border border-slate-100 bg-white p-4">
            <div className="grid gap-3">
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Titlu (ex: Ziua 12 – roșeață redusă)"
                className="w-full px-4 py-2 rounded-2xl border border-slate-200"
              />
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={4}
                placeholder="Scrie notița ta aici…"
                className="w-full px-4 py-2 rounded-2xl border border-slate-200"
              />

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs text-slate-600">Tag-uri sugerate (AI-like):</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {autoTagsFromNote(`${noteTitle}\n${noteText}`).map((t) => (
                    <Chip key={t} tone="pink">
                      #{t}
                    </Chip>
                  ))}
                  {!noteTitle && !noteText ? (
                    <div className="text-sm text-slate-500">Scrie ceva ca să apară tag-uri.</div>
                  ) : null}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={addNote}
                  className="px-5 py-2 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
                >
                  Adaugă notiță
                </button>
                <button
                  onClick={() => {
                    setNoteTitle("");
                    setNoteText("");
                  }}
                  className="px-5 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-slate-100 bg-slate-50 p-4">
            <div className="text-sm font-semibold text-slate-900">Filtre</div>

            <div className="mt-2 grid gap-2">
              <input
                value={noteFilter}
                onChange={(e) => setNoteFilter(e.target.value)}
                placeholder="Caută în notițe…"
                className="w-full px-4 py-2 rounded-2xl border border-slate-200 bg-white"
              />

              <div className="flex flex-wrap gap-2">
                <Chip tone={tagFilter ? "slate" : "pink"} onClick={() => setTagFilter(null)}>
                  Toate
                </Chip>

                {allNoteTags.map((t) => (
                  <Chip key={t} tone={tagFilter === t ? "pink" : "slate"} onClick={() => setTagFilter(t)}>
                    #{t}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 text-sm text-slate-600">
              Nu există notițe pentru filtrul curent.
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {filteredNotes.map((n) => (
                <div key={n.id} className="rounded-3xl border border-slate-100 bg-white shadow-sm p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                      <div className="mt-1 text-xs text-slate-500">{new Date(n.createdAt).toLocaleString()}</div>
                      {(n.tags || []).length ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {(n.tags || []).map((t) => (
                            <Chip key={t} tone={tagFilter === t ? "pink" : "slate"} onClick={() => setTagFilter(t)}>
                              #{t}
                            </Chip>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <button
                      onClick={() => deleteNote(n.id)}
                      className="px-4 py-2 rounded-full text-sm border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      Șterge
                    </button>
                  </div>

                  <p className="mt-3 text-sm text-slate-700 whitespace-pre-line">{n.text}</p>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <ProductModal open={!!openProduct} product={openProduct} onClose={() => setOpenProduct(null)} />
    </div>
  );
}
