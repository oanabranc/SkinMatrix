import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../auth/AuthContext";
import { useUserState } from "../state/StateContext";
import { api } from "../api/client";
import { useToast } from "../ui/ToastContext.jsx";

import introVideo from "../assets/video/SkinCareVideo.mp4";

/* ---------------- Helpers ---------------- */
function formatDateTime(d) {
  try {
    return new Date(d).toLocaleString("ro-RO", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

/* ---------------- Stars ---------------- */
function Stars({ value = 0, onChange, size = "text-base" }) {
  const v = clamp(Number(value || 0), 0, 5);
  const clickable = typeof onChange === "function";
  return (
    <div
      className={
        "inline-flex items-center gap-1 " + (clickable ? "select-none" : "")
      }
      aria-label={`${v} din 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const active = i <= v;
        return (
          <button
            key={i}
            type="button"
            onClick={clickable ? () => onChange(i) : undefined}
            className={
              (clickable
                ? "cursor-pointer hover:scale-[1.05] transition "
                : "cursor-default ") +
              size +
              " leading-none"
            }
            title={clickable ? `${i} stele` : undefined}
            aria-label={clickable ? `${i} stele` : undefined}
          >
            <span className={active ? "text-amber-500" : "text-slate-300"}>
              ★
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Slider ---------------- */
function ImageSlider({ images, intervalMs = 4200 }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!images?.length) return;
    const t = setInterval(
      () => setIdx((i) => (i + 1) % images.length),
      intervalMs
    );
    return () => clearInterval(t);
  }, [images, intervalMs]);

  const current = images?.[idx] || "";

  return (
    <div className="relative rounded-3xl overflow-hidden border border-slate-100 shadow-lg bg-white">
      <div className="absolute inset-0 bg-gradient-to-tr from-pink-50 via-white to-rose-50" />
      <AnimatePresence mode="wait">
        <motion.img
          key={current}
          src={current}
          alt="SkinMatrix slider"
          className="relative w-full h-[260px] md:h-[320px] object-cover"
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.01 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </AnimatePresence>

      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
        <div className="inline-flex items-center gap-1 rounded-full bg-white/80 backdrop-blur border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
          Inspirație • Frumusețe • Îngrijire
        </div>
        <div className="inline-flex items-center gap-1">
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdx(i)}
              className={
                "h-2.5 w-2.5 rounded-full border transition " +
                (i === idx
                  ? "bg-slate-900 border-slate-900"
                  : "bg-white/80 border-slate-300 hover:bg-white")
              }
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Review Card ---------------- */
function ReviewCard({ r, canDelete, onDelete }) {
  const rating = clamp(Number(r?.rating ?? 5), 0, 5);
  return (
    <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-5 hover:shadow-md transition">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {r.avatarDataUrl ? (
            <img
              src={r.avatarDataUrl}
              alt="avatar"
              className="w-10 h-10 rounded-full object-cover border"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold">
              {r.name?.[0] || "U"}
            </div>
          )}

          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {r.name}
            </div>
            <div className="text-xs text-slate-500">
              {formatDateTime(r.createdAt)}
            </div>
            <div className="mt-1">
              <Stars value={rating} size="text-sm" />
            </div>
          </div>
        </div>

        {canDelete ? (
          <button
            onClick={onDelete}
            className="shrink-0 px-3 py-1.5 rounded-full text-xs border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            title="Șterge recenzia ta"
          >
            Șterge
          </button>
        ) : null}
      </div>

      <p className="mt-3 text-sm text-slate-700 whitespace-pre-line">
        {r.comment}
      </p>
    </div>
  );
}

/* ---------------- MAIN ---------------- */
export default function Home() {
  const { isAuthed, user } = useAuth();
  const toast = useToast();
  const { state } = useUserState();

  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [reviewStats, setReviewStats] = useState({ count: 0, avgRating: 0 });

  const avatar = state?.profile?.avatarDataUrl || "";
  const displayName = (
    state?.profile?.displayName ||
    user?.name ||
    user?.email ||
    "Utilizator"
  ).trim();

  const [comment, setComment] = useState("");
  const [rating, setRating] = useState(5);

  const sliderImages = useMemo(
    () => ["/home/home2.jpg", "/home/home1.jpg", "/home/home3.jpg"],
    []
  );

  const logoSrc = useMemo(() => "/home/LOGO.png", []);

  async function loadReviews() {
    setLoadingReviews(true);
    try {
      const res = await api.get("/reviews", { params: { limit: 200 } });
      // backward compatible: API can return array OR { items, stats }
      if (Array.isArray(res.data)) {
        setReviews(res.data);
        const avg = res.data.length
          ? res.data.reduce((s, r) => s + Number(r?.rating ?? 5), 0) /
            res.data.length
          : 0;
        setReviewStats({ count: res.data.length, avgRating: avg });
      } else {
        const items = Array.isArray(res.data?.items) ? res.data.items : [];
        setReviews(items);
        setReviewStats({
          count: Number(res.data?.stats?.count || items.length || 0),
          avgRating: Number(res.data?.stats?.avgRating || 0),
        });
      }
    } catch {
      setReviews([]);
      setReviewStats({ count: 0, avgRating: 0 });
    } finally {
      setLoadingReviews(false);
    }
  }

  useEffect(() => {
    loadReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addReview() {
    const text = comment.trim();

    if (!isAuthed) {
      toast.info("Trebuie să fii conectată ca să publici o recenzie.");
      return;
    }

    if (!text) {
      toast.info("Scrie o recenzie înainte să publici.");
      return;
    }

    try {
      await api.post("/reviews", { comment: text, rating });

      // Reîncarcă de pe server ca să fim siguri că vedem exact ce e în DB (nume + avatar + rating)
      await loadReviews();

      setComment("");
      setRating(5);
      toast.success("Recenzie publicată ✨");
    } catch (err) {
      console.error("ADD REVIEW ERROR:", err);
      const msg = err?.response?.data?.message || "Nu am putut publica recenzia.";
      toast.error(msg);
    }
  }

  async function deleteReview(id) {
    try {
      await api.delete(`/reviews/${id}`);
      await loadReviews();
      toast.success("Recenzie ștearsă");
    } catch (err) {
      console.error("DELETE REVIEW ERROR:", err);
      toast.error(err?.response?.data?.message || "Nu am putut șterge recenzia.");
    }
  }

  const myUserId = user?._id ? String(user._id) : "";

  const satisfaction = useMemo(() => {
    const avg = clamp(Number(reviewStats.avgRating || 0), 0, 5);
    return Math.round((avg / 5) * 100);
  }, [reviewStats.avgRating]);

  return (
    <main className="overflow-hidden">
      {/* ---------------- HERO ---------------- */}
      <section className="relative">
        <div className="absolute inset-0 bg-gradient-to-br from-pink-50 via-white to-white" />
        <div className="relative max-w-6xl mx-auto px-4 pt-16 pb-14">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="relative"
            >
              {/* Logo card sus-stânga (în spațiul gol) */}
              <div className="mb-6">
                <div className="inline-flex items-center gap-3 rounded-3xl border border-slate-200 bg-white/70 backdrop-blur shadow-sm px-15 py-14">
                  <img
                    src={logoSrc}
                    alt="SkinMatrix logo"
                    className="h-50 w-auto rounded-full"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="hidden sm:block">
                    <div className="text-sm font-semibold text-slate-900 leading-tight">
          
                    </div>
                    <div className="text-xs text-slate-500 leading-tight">
                      
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle watermark în spate (finuț) */}
              <div className="pointer-events-none absolute -top-10 -left-6 opacity-[0.07] blur-[0.4px]">
                <img
                  src={logoSrc}
                  alt=""
                  className="w-44 md:w-56 select-none"
                  draggable={false}
                />
              </div>

              <span className="inline-flex px-3 py-1 rounded-full text-xs bg-white border border-pink-100 text-pink-700">
                Skincare • AI • Organizare
              </span>

            

              <p className="mt-4 text-slate-600 leading-relaxed">
                Platformă inteligentă pentru organizarea rutinei de îngrijire,
                monitorizarea progresului și decizii informate pentru tenul tău.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/recommendations"
                  className="px-6 py-3 rounded-full bg-slate-900 text-white hover:bg-slate-800 transition"
                >
                  Recomandări
                </Link>
                <Link
                  to="/products"
                  className="px-6 py-3 rounded-full border border-slate-200 hover:bg-slate-50 transition"
                >
                  Produse
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut", delay: 0.05 }}
              className="grid gap-4"
            >
              {/* Slider */}
              <ImageSlider images={sliderImages} />

              {/* Video */}
              <div className="rounded-3xl overflow-hidden border border-slate-100 shadow-lg bg-white">
                <video
                  src={introVideo}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full h-[220px] md:h-[260px] object-cover"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="grid md:grid-cols-2 gap-6">
          {[
            { t: "Rutina AM / PM", d: "Construiește o rutină clară și consecventă." },
            { t: "Jurnal & Progres", d: "Urmărește evoluția pielii în timp." },
            { t: "Recomandări Inteligente", d: "Produse filtrate pe nevoile tale." },
            { t: "Recenzii AI Personalizate", d: "Sugestii și avertizări inteligente." },
          ].map((x) => (
            <motion.div
              key={x.t}
              className="rounded-3xl bg-white border border-slate-100 p-6 shadow-sm hover:shadow-md hover:-translate-y-1 transition"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            >
              <div className="text-lg font-semibold text-slate-900">{x.t}</div>
              <p className="mt-2 text-sm text-slate-600">{x.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------- REVIEWS ---------------- */}
      <section className="bg-slate-50 py-14">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-2xl font-semibold text-slate-900">Recenzii utilizatori</h2>
          <p className="mt-1 text-sm text-slate-600">
            Experiențe reale din comunitatea SkinMatrix
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-4 py-2">
              <div className="text-sm font-semibold text-slate-900">
                Scor satisfacție:{" "}
                <span className="text-pink-700">{satisfaction}%</span>
              </div>
              <div className="h-4 w-px bg-slate-200" />
              <Stars value={reviewStats.avgRating} size="text-sm" />
              <div className="text-xs text-slate-500">
                {reviewStats.avgRating ? reviewStats.avgRating.toFixed(1) : "0.0"}/5 •{" "}
                {reviewStats.count} recenzii
              </div>
            </div>
          </div>

          {isAuthed && (
            <div className="mt-6 rounded-3xl bg-white border border-slate-100 p-5">
              <div className="flex items-center gap-3 mb-3">
                {avatar ? (
                  <img
                    src={avatar}
                    alt="avatar"
                    className="w-10 h-10 rounded-full object-cover border"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold">
                    {displayName?.[0] || "U"}
                  </div>
                )}
                <div>
                  <div className="text-sm font-semibold text-slate-900">{displayName}</div>
                  <div className="text-xs text-slate-500">Publică o recenzie</div>
                </div>
              </div>

              <div className="mb-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-sm text-slate-700">
                  Rating:{" "}
                  <span className="font-semibold text-slate-900">{rating}/5</span>
                </div>
                <Stars value={rating} onChange={setRating} size="text-lg" />
              </div>

              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Scrie experiența ta cu SkinMatrix…"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200"
              />
              <button
                onClick={addReview}
                className="mt-3 px-5 py-2 rounded-full bg-slate-900 text-white hover:bg-slate-800"
              >
                Publică recenzia
              </button>
            </div>
          )}

          <div className="mt-8 grid md:grid-cols-2 gap-4">
            {loadingReviews ? (
              <div className="text-sm text-slate-600">Se încarcă recenziile…</div>
            ) : reviews.length === 0 ? (
              <div className="text-sm text-slate-600">Nu există încă recenzii.</div>
            ) : (
              reviews.map((r) => {
                const mine = myUserId && String(r.userId) === myUserId;
                return (
                  <ReviewCard
                    key={r._id}
                    r={r}
                    canDelete={!!(isAuthed && mine)}
                    onDelete={() => deleteReview(r._id)}
                  />
                );
              })
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
