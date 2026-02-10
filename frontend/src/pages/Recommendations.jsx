import { useMemo, useState } from "react";
import { api } from "../api/client";
import { useUserState } from "../state/StateContext";
import { useAuth } from "../auth/AuthContext";
import { useNavigate } from "react-router-dom";
import { useToast } from "../ui/ToastContext.jsx";

const SYMPTOMS = [
  { key: "acnee", label: "Apar coșuri" },
  { key: "comedone", label: "Puncte negre / comedoane" },
  { key: "pori", label: "Pori dilatați" },
  { key: "roseata", label: "Roșeață" },
  { key: "inflamatie", label: "Inflamație / iritație" },
  { key: "uscat", label: "Uscăciune" },
  { key: "deshidratare", label: "Deshidratare" },
  { key: "textura", label: "Textură neuniformă" },
  { key: "pete", label: "Pete post-acnee" },
  { key: "bariera", label: "Barieră afectată" },
];

const FEELING = [
  { key: "intepaturi", label: "Mă ustură / mă pișcă" },
  { key: "strans", label: "Se simte strânsă" },
  { key: "luciu", label: "Are luciu (sebum)" },
  { key: "sensibil", label: "E sensibilă" },
];

const MOMENTS = [
  { key: "dimineata", label: "Dimineața" },
  { key: "seara", label: "Seara" },
  { key: "inainte-menstruatie", label: "Înainte de menstruație" },
  { key: "dupa-machiaj", label: "După machiaj" },
  { key: "dupa-soare", label: "După soare" },
  { key: "tot-timpul", label: "Tot timpul" },
];

const SKIN_TYPES = [
  { key: "uscat", label: "Uscat" },
  { key: "gras", label: "Gras" },
  { key: "mixt", label: "Mixt" },
  { key: "normal", label: "Normal" },
  { key: "sensibil", label: "Sensibil" },
];

function ChipButton({ active, children, onClick }) {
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

function Chip({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs border border-slate-200 bg-white text-slate-700">
      {children}
    </span>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-6">
      <div className="flex flex-col gap-1">
        <div className="text-base font-semibold text-slate-900">{title}</div>
        {subtitle && <div className="text-sm text-slate-600">{subtitle}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

function normalizeText(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[^\w\săîâșț-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// extrage cuvinte “ok” din text (fără stop-words simple)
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

function scoreProduct(product, intent) {
  // intent = { tokens, skinType, symptoms, feeling, moments }
  const reasons = [];

  const st = (product.skinTypes || []).map((x) => normalizeText(x));
  const concerns = (product.concerns || []).map((x) => normalizeText(x));
  const conditions = (product.conditions || []).map((x) => normalizeText(x));
  const ingredients = (product.ingredients || []).map((x) => normalizeText(x));
  const details = normalizeText(product.details || "");
  const name = normalizeText(product.name || "");
  const category = normalizeText(product.category || "");

  let score = 0;

  // 1) tip ten (puternic)
  if (intent.skinType) {
    const ok = st.includes(normalizeText(intent.skinType));
    if (ok) {
      score += 8;
      reasons.push(`Potrivit pentru tipul tău de ten: ${intent.skinType}`);
    }
  }

  // 2) simptome (foarte puternic)
  for (const s of intent.symptoms) {
    const token = normalizeText(s);
    const hit =
      concerns.includes(token) ||
      conditions.includes(token) ||
      details.includes(token) ||
      name.includes(token);

    if (hit) {
      score += 6;
      reasons.push(`Menționezi „${s}”`);
    }
  }

  // 3) senzații (mediu)
  for (const f of intent.feeling) {
    const token = normalizeText(f);
    const hit = details.includes(token) || concerns.includes(token);
    if (hit) {
      score += 3;
      reasons.push(`Ai spus „${f}”`);
    }
  }

  // 4) cuvinte cheie din poveste (mediu)
  const matchedKeywords = [];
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
      matchedKeywords.push(kw);
    }
  }
  if (matchedKeywords.length) {
    const top = uniq(matchedKeywords).slice(0, 5);
    reasons.push(`Cuvinte cheie potrivite: ${top.join(", ")}`);
  }

  return { score, reasons: uniq(reasons).slice(0, 4) };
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
                  <div>
                    <span className="font-medium">Moment:</span>{" "}
                    {(product.usage.time || []).join(", ") || "—"}
                  </div>
                  <div>
                    <span className="font-medium">Frecvență:</span>{" "}
                    {product.usage.frequency || "—"}
                  </div>
                  <div>
                    <span className="font-medium">Note:</span>{" "}
                    {product.usage.notes || "—"}
                  </div>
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

function ProductCard({ p, explain, onOpen, onSave, onAddToRoutine }) {
  const shortDetails =
    (p.details || "").length > 140 ? p.details.slice(0, 140) + "…" : p.details || "";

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

      {explain?.length ? (
        <div className="mt-4 rounded-2xl border border-pink-100 bg-pink-50 px-4 py-3">
          <div className="text-xs font-medium text-pink-700">De ce îl recomandăm</div>
          <ul className="mt-2 text-xs text-slate-700 list-disc pl-4 space-y-1">
            {explain.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
      ) : null}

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

export default function Recommendations() {
  const nav = useNavigate();
  const toast = useToast();
  const { isAuthed } = useAuth();
  const { state, setFavorites, setRoutine, setProductCache, saving } = useUserState();

  const favorites = state?.favorites || [];
  const routine = state?.routine || { AM: [], PM: [] };
  const productCache = state?.productCache || {};

  // story inputs
  const [skinType, setSkinType] = useState("");
  const [symptoms, setSymptoms] = useState([]);
  const [feeling, setFeeling] = useState([]);
  const [moments, setMoments] = useState([]);
  const [story, setStory] = useState("");

  // images (preview only)
  const [images, setImages] = useState([]); // {file, url}

  // results
  const [loading, setLoading] = useState(false);
  const [rawProducts, setRawProducts] = useState([]);
  const [scored, setScored] = useState([]); // {product, score, reasons}
  const [openProduct, setOpenProduct] = useState(null);
  const [lastQuery, setLastQuery] = useState("");

  function toggle(list, setList, key) {
    if (list.includes(key)) setList(list.filter((x) => x !== key));
    else setList([...list, key]);
  }

  function onPickImages(e) {
    const files = Array.from(e.target.files || []);
    const next = files.slice(0, 3).map((f) => ({
      file: f,
      url: URL.createObjectURL(f),
    }));
    setImages(next);
  }

  function clearImages() {
    images.forEach((x) => URL.revokeObjectURL(x.url));
    setImages([]);
  }

  const storyQuery = useMemo(() => {
    const tokens = extractKeywords(story);
    const parts = [skinType, ...symptoms, ...feeling, ...moments, ...tokens].filter(Boolean);
    return parts.join(" ");
  }, [skinType, symptoms, feeling, moments, story]);

  async function generateRecommendations() {
    const q = storyQuery.trim();
    if (!q) return;

    setLoading(true);
    setLastQuery(q);

    try {
      const res = await api.get("/products", { params: { q, limit: 200 } });
      const candidates = res.data || [];
      setRawProducts(candidates);

      const intent = {
        skinType,
        symptoms,
        feeling,
        moments,
        tokens: extractKeywords(story),
      };

      const scoredList = candidates
        .map((p) => ({ product: p, ...scoreProduct(p, intent) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 30);

      setScored(scoredList);
    } finally {
      setLoading(false);
    }
  }

  function resetAll() {
    setSkinType("");
    setSymptoms([]);
    setFeeling([]);
    setMoments([]);
    setStory("");
    clearImages();
    setRawProducts([]);
    setScored([]);
    setLastQuery("");
  }

  function ensureAuthed() {
    if (isAuthed) return true;
    toast.info("Ca să salvezi ❤️ favoritele și ➕ rutina, trebuie să fii conectată. 💗");
    nav("/login");
    return false;
  }

  async function cacheOneProduct(p) {
    if (!p?._id) return;
    const next = { ...productCache };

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

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-100 bg-gradient-to-br from-pink-50 via-white to-white p-8">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-pink-100 text-pink-700 text-xs font-medium">
              Recomandări inteligente • explicabile
            </div>
            <h1 className="mt-4 text-3xl md:text-4xl font-semibold text-slate-900">
              Povestea pielii tale începe aici
            </h1>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Spune-ne cum se simte pielea ta în ultima perioadă. SkinMatrix analizează
              descrierea și îți recomandă produse potrivite — împreună cu explicații clare.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                ✨ Frumusețea pe primul plan
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                🧪 Acceptate de medici specialiști
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
                🤖 Recomandari generate pe baza problemelor tale
              </span>
              {saving ? (
                <span className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-pink-700">
                  Se salvează în cont…
                </span>
              ) : null}
            </div>
          </div>

          {/* “Poze drăguțe” – loc dedicat */}
          <div className="rounded-3xl bg-white/70 border border-slate-100 shadow-sm p-6">
            <div className="text-sm font-medium text-slate-900"></div>
            <p className="mt-1 text-sm text-slate-600">
              Produse, ritualuri și momente de self-care pentru tenul tău.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <img
                  src="/home/recomandari1.jpg"
                  alt="Recomandare skincare 1"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/recomandari2.jpg"
                  alt="Recomandare skincare 2"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
              <img
                  src="/home/recomandari3.jpg"
                  alt="Recomandare skincare 3"
                  className="h-24 w-full object-cover rounded-2xl border border-slate-100 shadow-sm hover:scale-[1.03] transition"
                  loading="lazy"
              />
            </div>

            <div className="mt-4 text-xs text-slate-500">
              (Inspirat din ritualuri reale de îngrijire & recomandări personalizate.)
            </div>
          </div>
        </div>
      </div>

      {!isAuthed ? (
        <div className="mt-6 rounded-2xl border border-pink-100 bg-pink-50 text-pink-700 px-4 py-3 text-sm">
          Pentru a salva ❤️ favorite și ➕ rutina în cont (per user), conectează-te.
        </div>
      ) : null}

      {/* Form Story */}
      <div className="mt-8 grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Section
            title="1) Alege tipul tău de ten"
            subtitle="Ca să înțelegem mai bine contextul (poți lăsa gol dacă nu ești sigură)."
          >
            <div className="flex flex-wrap gap-2">
              {SKIN_TYPES.map((x) => (
                <ChipButton
                  key={x.key}
                  active={skinType === x.key}
                  onClick={() => setSkinType(skinType === x.key ? "" : x.key)}
                >
                  {x.label}
                </ChipButton>
              ))}
            </div>
          </Section>

          <Section title="2) Ce te deranjează cel mai mult?" subtitle="Poți selecta mai multe.">
            <div className="flex flex-wrap gap-2">
              {SYMPTOMS.map((x) => (
                <ChipButton
                  key={x.key}
                  active={symptoms.includes(x.key)}
                  onClick={() => toggle(symptoms, setSymptoms, x.key)}
                >
                  {x.label}
                </ChipButton>
              ))}
            </div>
          </Section>

          <Section title="3) Cum se simte pielea?" subtitle="Alege ce se potrivește.">
            <div className="flex flex-wrap gap-2">
              {FEELING.map((x) => (
                <ChipButton
                  key={x.key}
                  active={feeling.includes(x.key)}
                  onClick={() => toggle(feeling, setFeeling, x.key)}
                >
                  {x.label}
                </ChipButton>
              ))}
            </div>
          </Section>

          <Section title="4) Când apar problemele?" subtitle="Contextul ajută la recomandări.">
            <div className="flex flex-wrap gap-2">
              {MOMENTS.map((x) => (
                <ChipButton
                  key={x.key}
                  active={moments.includes(x.key)}
                  onClick={() => toggle(moments, setMoments, x.key)}
                >
                  {x.label}
                </ChipButton>
              ))}
            </div>
          </Section>

          <Section
            title="5) Spune povestea în cuvintele tale"
            subtitle="Opțional, dar foarte util (ex: “am coșuri pe bărbie, roșeață pe obraji și mă ustură după cleanser”)."
          >
            <textarea
              value={story}
              onChange={(e) => setStory(e.target.value)}
              rows={5}
              className="w-full p-4 rounded-3xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200"
              placeholder="Scrie aici povestea pielii tale…"
            />
          </Section>
        </div>

        {/* Right column: Images + Actions */}
        <div className="flex flex-col gap-4">
          <Section
            title="Poze (opțional)"
            subtitle="Poți încărca 1–3 poze. Momentan sunt folosite doar pentru preview (pregătim integrarea AI pentru imagini)."
          >
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={onPickImages}
              className="block w-full text-sm text-slate-600"
            />

            {images.length > 0 && (
              <>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {images.map((x, idx) => (
                    <img
                      key={idx}
                      src={x.url}
                      alt="preview"
                      className="h-24 w-full object-cover rounded-2xl border border-slate-100"
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={clearImages}
                  className="mt-3 px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
                >
                  Elimină pozele
                </button>
              </>
            )}
          </Section>

          <Section
            title="Generează recomandări"
            subtitle="SkinMatrix va calcula un scor pentru fiecare produs și îți va explica de ce este recomandat."
          >
            <div className="text-xs text-slate-500">
              Lista selecțiilor adăugate:{" "}
              <span className="font-medium text-slate-700">{storyQuery || "—"}</span>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={generateRecommendations}
                className="flex-1 px-5 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
              >
                Recomandă Produse
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="px-5 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                Reset
              </button>
            </div>

            {loading && <div className="mt-4 text-sm text-slate-600">Analizez…</div>}

            {!loading && lastQuery && (
              <div className="mt-4 text-xs text-slate-500">
                Produse candidate găsite:{" "}
                <span className="font-medium text-slate-700">{rawProducts.length}</span>
                <br />
                Recomandări finale:{" "}
                <span className="font-medium text-slate-700">{scored.length}</span>
              </div>
            )}
          </Section>
        </div>
      </div>

      {/* Results */}
      <div className="mt-10">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Recomandări pentru tine</h2>
            <p className="mt-1 text-sm text-slate-600">
              Produsele sunt ordonate după un scor calculat pe baza descrierii tale de către asistentul nostru virtual.
            </p>
          </div>
        </div>

        {!loading && scored.length === 0 && lastQuery && (
          <div className="mt-4 rounded-3xl border border-slate-100 bg-white p-6 text-slate-600">
            Nu am găsit recomandări suficiente. Încearcă să adaugi mai multe detalii sau alte simptome.
          </div>
        )}

        {!loading && scored.length > 0 && (
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {scored.map((x) => (
              <ProductCard
                key={x.product._id}
                p={x.product}
                explain={x.reasons}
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