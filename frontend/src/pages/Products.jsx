import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useUserState } from "../state/StateContext";
import { useAuth } from "../auth/AuthContext";
import { useNavigate } from "react-router-dom";
import { useToast } from "../ui/ToastContext.jsx";

function Chip({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs border border-slate-200 bg-white text-slate-700">
      {children}
    </span>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="text-xs font-medium text-slate-600 mb-1">{label}</div>
      {children}
    </label>
  );
}

function ProductModal({ open, product, onClose, onSave, onAddToRoutine }) {
  if (!open || !product) return null;

  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl rounded-3xl bg-white shadow-lg border border-slate-100">
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">{product.category || "product"}</div>
                <h3 className="mt-1 text-xl font-semibold text-slate-900">{product.name}</h3>
              </div>
              <div className="text-sm font-semibold text-slate-900">{product.priceRon} RON</div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {(product.skinTypes || []).map((x) => <Chip key={"st-" + x}>{x}</Chip>)}
              {(product.concerns || []).map((x) => <Chip key={"c-" + x}>{x}</Chip>)}
              {(product.conditions || []).map((x) => <Chip key={"cd-" + x}>{x}</Chip>)}
              {(product.ingredients || []).map((x) => <Chip key={"i-" + x}>{x}</Chip>)}
            </div>

            {product?.usage && (
              <div className="mt-4 rounded-2xl bg-slate-50 border border-slate-100 p-4">
                <div className="text-sm font-medium text-slate-900">Utilizare</div>
                <div className="mt-2 text-sm text-slate-700">
                  <div><span className="font-medium">Moment:</span> {(product.usage.time || []).join(", ") || "—"}</div>
                  <div><span className="font-medium">Frecvență:</span> {product.usage.frequency || "—"}</div>
                  <div><span className="font-medium">Note:</span> {product.usage.notes || "—"}</div>
                </div>
              </div>
            )}

            <div className="mt-4">
              <div className="text-sm font-medium text-slate-900">Detalii</div>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {product.details}
              </p>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                onClick={() => onSave(product)}
                className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
              >
                ❤️ Salvează
              </button>
              <button
                onClick={() => onAddToRoutine(product)}
                className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
              >
                ➕ Rutina
              </button>
              <button
                onClick={onClose}
                className="ml-auto px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
              >
                Închide
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductCard({ p, onOpen, onSave, onAddToRoutine }) {
  const shortDetails =
    (p.details || "").length > 160 ? p.details.slice(0, 160) + "…" : p.details || "";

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
        {(p.skinTypes || []).slice(0, 2).map((x) => <Chip key={"st-" + x}>{x}</Chip>)}
        {(p.concerns || []).slice(0, 2).map((x) => <Chip key={"c-" + x}>{x}</Chip>)}
        {(p.ingredients || []).slice(0, 2).map((x) => <Chip key={"i-" + x}>{x}</Chip>)}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          onClick={() => onSave(p)}
          className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
          title="Salvează la favorite"
        >
          ❤️
        </button>
        <button
          onClick={() => onAddToRoutine(p)}
          className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
          title="Adaugă în rutină"
        >
          ➕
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

function uniqSorted(arr) {
  return Array.from(new Set(arr.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

export default function Products() {
  const nav = useNavigate();
  const toast = useToast();
  const { isAuthed } = useAuth();
  const { state, setFavorites, setRoutine, setProductCache, saving } = useUserState();

  const favorites = state?.favorites || [];
  const routine = state?.routine || { AM: [], PM: [] };
  const productCache = state?.productCache || {};

  const [query, setQuery] = useState("");

  // filtre
  const [category, setCategory] = useState("");
  const [skinType, setSkinType] = useState("");
  const [concern, setConcern] = useState("");
  const [time, setTime] = useState(""); // AM / PM
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("relevance"); // relevance | priceAsc | priceDesc

  // data
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // modal
  const [openProduct, setOpenProduct] = useState(null);

  async function fetchProducts(q = "") {
    try {
      setError("");
      setLoading(true);

      const res = await api.get("/products", { params: q ? { q } : {} });
      setProducts(res.data || []);
    } catch (e) {
      setError("Nu pot încărca produsele. Verifică dacă backend-ul rulează pe portul 5000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts("");
  }, []);

  function onSubmit(e) {
    e.preventDefault();
    fetchProducts(query.trim());
  }

  function resetFilters() {
    setCategory("");
    setSkinType("");
    setConcern("");
    setTime("");
    setMinPrice("");
    setMaxPrice("");
    setSort("relevance");
  }

  function ensureAuthed() {
    if (isAuthed) return true;
    toast.info("Ca să salvezi favoritele și rutina, trebuie să fii conectată. 💗");
    nav("/login");
    return false;
  }

  async function cacheOneProduct(p) {
    if (!p?._id) return;
    const next = { ...productCache };

    // minimal cache entry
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
      await setProductCache(next);
    }
  }

  async function saveProduct(p) {
    if (!ensureAuthed()) return;

    await cacheOneProduct(p);

    const next = [...favorites.filter((x) => x._id !== p._id), p];
    await setFavorites(next);
    toast.success("Produs salvat ✅");
  }

  async function addToRoutine(p) {
    if (!ensureAuthed()) return;

    await cacheOneProduct(p);

    const times = p?.usage?.time?.length ? p.usage.time : ["PM"];
    const next = { ...routine };

    times.forEach((t) => {
      if (!next[t]) next[t] = [];
      if (!next[t].some((x) => x._id === p._id)) next[t].push(p);
    });

    await setRoutine(next);
    toast.success("Adăugat în rutină ✅");
  }

  // opțiuni pentru dropdown-uri din date
  const categories = useMemo(() => uniqSorted(products.map((p) => p.category)), [products]);
  const skinTypes = useMemo(() => uniqSorted(products.flatMap((p) => p.skinTypes || [])), [products]);
  const concerns = useMemo(() => uniqSorted(products.flatMap((p) => p.concerns || [])), [products]);

  // filtrare pe client
  const filtered = useMemo(() => {
    let list = [...products];

    if (category) list = list.filter((p) => (p.category || "").toLowerCase() === category.toLowerCase());
    if (skinType) list = list.filter((p) => (p.skinTypes || []).map((x) => x.toLowerCase()).includes(skinType.toLowerCase()));
    if (concern) list = list.filter((p) => (p.concerns || []).map((x) => x.toLowerCase()).includes(concern.toLowerCase()));
    if (time) list = list.filter((p) => (p.usage?.time || []).includes(time));

    const min = minPrice === "" ? null : Number(minPrice);
    const max = maxPrice === "" ? null : Number(maxPrice);

    if (min !== null && !Number.isNaN(min)) list = list.filter((p) => Number(p.priceRon) >= min);
    if (max !== null && !Number.isNaN(max)) list = list.filter((p) => Number(p.priceRon) <= max);

    if (sort === "priceAsc") list.sort((a, b) => a.priceRon - b.priceRon);
    if (sort === "priceDesc") list.sort((a, b) => b.priceRon - a.priceRon);

    return list;
  }, [products, category, skinType, concern, time, minPrice, maxPrice, sort]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Produse</h1>
            <p className="mt-2 text-slate-600">
              Caută după tip de ten, problemă, ingredient sau afecțiune (ex: „acnee”, „rozacee”, „ceramide”).
            </p>
          </div>

          {saving ? (
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-pink-700 text-sm">
              Se salvează în cont…
            </div>
          ) : null}
        </div>

        {/* Search */}
        <form onSubmit={onSubmit} className="w-full">
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            <div className="flex-1 flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ex: acnee, ten gras, niacinamide…"
                className="flex-1 px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200"
              />
              <button
                type="submit"
                className="px-5 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
              >
                Caută
              </button>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
            >
              Reset filtre
            </button>
          </div>
        </form>

        {/* Filters */}
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-5">
          <div className="grid md:grid-cols-6 gap-4">
            <Field label="Categorie">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white"
              >
                <option value="">Toate</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>

            <Field label="Tip ten">
              <select
                value={skinType}
                onChange={(e) => setSkinType(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white"
              >
                <option value="">Toate</option>
                {skinTypes.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>

            <Field label="Problemă">
              <select
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white"
              >
                <option value="">Toate</option>
                {concerns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>

            <Field label="Moment">
              <select
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-white"
              >
                <option value="">AM/PM</option>
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </Field>

            <Field label="Preț min (RON)">
              <input
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                inputMode="numeric"
                placeholder="ex: 30"
                className="w-full px-3 py-2 rounded-2xl border border-slate-200"
              />
            </Field>

            <Field label="Preț max (RON)">
              <input
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                inputMode="numeric"
                placeholder="ex: 100"
                className="w-full px-3 py-2 rounded-2xl border border-slate-200"
              />
            </Field>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-slate-600">
              Afișate: <span className="font-medium text-slate-900">{filtered.length}</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-xs font-medium text-slate-600">Sortare</div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-2 rounded-2xl border border-slate-200 bg-white text-sm"
              >
                <option value="relevance">Relevanță</option>
                <option value="priceAsc">Preț crescător</option>
                <option value="priceDesc">Preț descrescător</option>
              </select>
            </div>
          </div>
        </div>

        {!isAuthed ? (
          <div className="rounded-2xl border border-pink-100 bg-pink-50 text-pink-700 px-4 py-3 text-sm">
            Pentru a salva ❤️ favorite și ➕ rutina în cont (per user), conectează-te.
          </div>
        ) : null}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-slate-600">Se încarcă…</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((p) => (
              <ProductCard
                key={p._id}
                p={p}
                onOpen={setOpenProduct}
                onSave={saveProduct}
                onAddToRoutine={addToRoutine}
              />
            ))}
          </div>
        )}
      </div>

      <ProductModal
        open={!!openProduct}
        product={openProduct}
        onClose={() => setOpenProduct(null)}
        onSave={saveProduct}
        onAddToRoutine={addToRoutine}
      />
    </div>
  );
}