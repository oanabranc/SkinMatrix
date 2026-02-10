import { useMemo, useRef, useState, useEffect } from "react";
import { useAuth } from "../auth/AuthContext";
import { useUserState } from "../state/StateContext";
import { useNavigate } from "react-router-dom";
import { useToast } from "../ui/ToastContext.jsx";

function formatDateTimeRo(d) {
  try {
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleString("ro-RO", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function calcAge(birthday) {
  if (!birthday) return null;
  const b = new Date(birthday);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function PhotoModal({ open, item, onClose }) {
  if (!open || !item) return null;

  const src = item.url || item.dataUrl || item.image || "";
  const caption = item.caption || item.description || item.note || "";
  const date = item.createdAt || item.date || item.ts || "";

  return (
    <div className="fixed inset-0 z-[200]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-0 p-4 flex items-center justify-center">
        <div className="w-full max-w-4xl rounded-3xl bg-white border border-slate-100 shadow-xl overflow-hidden">
          <div className="grid md:grid-cols-2">
            <div className="bg-slate-50">
              {src ? (
                <img src={src} alt="journal" className="w-full h-[420px] md:h-full object-cover" />
              ) : (
                <div className="w-full h-[420px] md:h-full flex items-center justify-center text-slate-500">
                  (fără imagine)
                </div>
              )}
            </div>
            <div className="p-6 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Jurnal • fotografie</div>
                  {date ? (
                    <div className="mt-1 text-xs text-slate-500">{formatDateTimeRo(date)}</div>
                  ) : null}
                </div>
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
                >
                  Închide
                </button>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-100 bg-white p-4">
                <div className="text-xs font-medium text-slate-600">Descriere</div>
                <div className="mt-2 text-sm text-slate-800 whitespace-pre-line">{caption || "—"}</div>
              </div>

              <div className="mt-auto pt-6 text-xs text-slate-500">
                Tip: selfie/check-in • salvat în contul tău (MongoDB)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="px-4 py-3 rounded-2xl bg-white border border-slate-100 shadow-sm">
      <div className="text-[11px] tracking-wide uppercase text-slate-500">{label}</div>
      <div className="text-lg font-semibold text-slate-900">{value}</div>
    </div>
  );
}

function Divider() {
  return <div className="h-px bg-slate-100 my-5" />;
}

export default function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const { isAuthed, user } = useAuth();
  const { state, patch, saving, loading } = useUserState();

  const fileRef = useRef(null);

  const profile = state?.profile || {
    displayName: "",
    birthday: "",
    bio: "",
    avatarDataUrl: "",
  };

  const journalPhotos = state?.journalPhotos || [];

  // UI mode
  const [isEditing, setIsEditing] = useState(false);

  // local draft (edit-only)
  const [displayName, setDisplayName] = useState(profile.displayName || "");
  const [birthday, setBirthday] = useState(profile.birthday || "");
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarPreview, setAvatarPreview] = useState(profile.avatarDataUrl || "");

  // când vine state-ul din DB, sincronizăm doar dacă NU edităm
  useEffect(() => {
    if (isEditing) return;
    setDisplayName(profile.displayName || "");
    setBirthday(profile.birthday || "");
    setBio(profile.bio || "");
    setAvatarPreview(profile.avatarDataUrl || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.displayName, profile.birthday, profile.bio, profile.avatarDataUrl, isEditing]);

  const [openPhoto, setOpenPhoto] = useState(null);

  const age = useMemo(() => calcAge(birthday), [birthday]);

  const counts = useMemo(() => {
    return {
      posts: journalPhotos.length,
      favorites: (state?.favorites || []).length,
      routineAM: (state?.routine?.AM || []).length,
      routinePM: (state?.routine?.PM || []).length,
    };
  }, [journalPhotos.length, state?.favorites, state?.routine]);

  async function onPickAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Te rog alege o imagine.");
      return;
    }
    const dataUrl = await readFileAsDataURL(file);
    setAvatarPreview(dataUrl);
  }

  function startEdit() {
    setIsEditing(true);
  }

  function cancelEdit() {
    setIsEditing(false);
    setDisplayName(profile.displayName || "");
    setBirthday(profile.birthday || "");
    setBio(profile.bio || "");
    setAvatarPreview(profile.avatarDataUrl || "");
  }

  async function saveProfile() {
    if (!isAuthed) {
      toast.info("Trebuie să fii conectată ca să îți editezi profilul.");
      nav("/login");
      return;
    }

    const nextProfile = {
      displayName: displayName.trim(),
      birthday: birthday || "",
      bio: bio.trim(),
      avatarDataUrl: avatarPreview || "",
    };

    await patch({ profile: nextProfile });
    setIsEditing(false);
    toast.success("Profil salvat ✅");
  }

  if (!isAuthed) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="rounded-3xl border border-pink-100 bg-pink-50 p-8">
          <div className="text-xl font-semibold text-slate-900">Profil</div>
          <p className="mt-2 text-slate-700">
            Ca să vezi profilul (rutina, jurnalul și fotografiile), conectează-te.
          </p>
          <button
            onClick={() => nav("/login")}
            className="mt-6 px-5 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-8 text-slate-700">
          Se încarcă profilul…
        </div>
      </div>
    );
  }

  const shownName = (displayName?.trim() || user?.name || "Utilizator").trim();
  const shownBio = (bio || "").trim();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Header card */}
      <div className="rounded-3xl border border-slate-100 bg-gradient-to-br from-pink-50 via-white to-white p-6 md:p-8 overflow-hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="relative">
              <div className="h-20 w-20 md:h-24 md:w-24 rounded-full overflow-hidden border border-slate-200 bg-white shadow-sm">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-500">👩‍⚕️</div>
                )}
              </div>

              {isEditing ? (
                <>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full text-[11px] bg-slate-900 text-white hover:bg-slate-800 shadow"
                  >
                    Schimbă
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={onPickAvatar}
                  />
                </>
              ) : null}
            </div>

            {/* Name + email */}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="text-xl md:text-2xl font-semibold text-slate-900">{shownName}</div>
                <div className="text-sm text-slate-500">{user?.email || ""}</div>
              </div>

              <div className="mt-2 flex items-center gap-2 flex-wrap">
                {birthday ? (
                  <span className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-100 text-slate-600">
                    🎂 {formatDateTimeRo(birthday).split(",")[0]}
                  </span>
                ) : (
                  <span className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-100 text-slate-500">
                    🎂 Data nașterii: —
                  </span>
                )}

                <span className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-100 text-slate-600">
                  ✨ Vârstă: <span className="font-medium">{age ?? "—"}</span>
                </span>
              </div>

              {shownBio ? (
                <div className="mt-3 text-sm text-slate-700 whitespace-pre-line">{shownBio}</div>
              ) : (
                <div className="mt-3 text-sm text-slate-500">Adaugă o descriere scurtă (bio) ✨</div>
              )}

              {saving ? (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-pink-700 text-xs">
                  Se salvează în cont…
                </div>
              ) : null}
            </div>
          </div>

          {/* Gear button */}
          <div className="shrink-0">
            {!isEditing ? (
              <button
                onClick={startEdit}
                className="h-11 w-11 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center"
                title="Editează profilul"
              >
                <span className="text-lg">⚙️</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={cancelEdit}
                  className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
                >
                  Anulează
                </button>
                <button
                  onClick={saveProfile}
                  className="px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
                >
                  Salvează
                </button>
              </div>
            )}
          </div>
        </div>

        <Divider />

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Postări jurnal" value={counts.posts} />
          <Stat label="Favorite" value={counts.favorites} />
          <Stat label="Rutina AM" value={counts.routineAM} />
          <Stat label="Rutina PM" value={counts.routinePM} />
        </div>

        {/* Edit panel */}
        {isEditing ? (
          <div className="mt-6 rounded-3xl border border-slate-100 bg-white/70 p-5">
            <div className="text-sm font-semibold text-slate-900">Editează detaliile profilului</div>
            <div className="mt-4 grid md:grid-cols-2 gap-4">
              <label className="block">
                <div className="text-xs font-medium text-slate-600 mb-1">Nume afișat</div>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200 bg-white"
                  placeholder="ex: Oana Branc"
                />
              </label>

              <label className="block">
                <div className="text-xs font-medium text-slate-600 mb-1">Data nașterii</div>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200 bg-white"
                />
                <div className="mt-1 text-xs text-slate-500">
                  Vârstă: <span className="font-medium text-slate-700">{age ?? "—"}</span>
                </div>
              </label>

              <label className="block md:col-span-2">
                <div className="text-xs font-medium text-slate-600 mb-1">Bio</div>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200 bg-white"
                  placeholder="ex: Ten sensibil • iubesc rutina minimalistă • SPF zilnic ✨"
                />
              </label>
            </div>
          </div>
        ) : null}
      </div>

      {/* Gallery */}
      <div className="mt-10">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Galerie Fotografii</h2>
          </div>

          <div className="text-sm text-slate-600">
            Total: <span className="font-semibold text-slate-900">{journalPhotos.length}</span>
          </div>
        </div>

        {journalPhotos.length === 0 ? (
          <div className="mt-5 rounded-3xl border border-slate-100 bg-white p-6 text-slate-600">
            Încă nu ai poze în jurnal. Mergi la Jurnal și adaugă un check-in cu poză 💗
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {journalPhotos
              .slice()
              .reverse()
              .map((it, idx) => {
                const src = it.url || it.dataUrl || it.image || "";
                const caption = it.caption || it.description || it.note || "";
                const date = it.createdAt || it.date || it.ts || "";

                return (
                  <button
                    key={it.id || it._id || it.url || idx}
                    type="button"
                    onClick={() => setOpenPhoto(it)}
                    className="group text-left"
                  >
                    <div className="rounded-3xl border border-slate-100 bg-white overflow-hidden shadow-sm">
                      <div className="relative">
                        {src ? (
                          <img
                            src={src}
                            alt="journal"
                            className="h-44 w-full object-cover group-hover:scale-[1.02] transition"
                          />
                        ) : (
                          <div className="h-44 w-full flex items-center justify-center text-slate-500 bg-slate-50">
                            (fără imagine)
                          </div>
                        )}
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition bg-black/10" />
                      </div>

                      <div className="p-4">
                        <div className="text-xs text-slate-500">
                          {date ? formatDateTimeRo(date) : "—"}
                        </div>
                        <div className="mt-1 text-sm font-medium text-slate-900 line-clamp-2">
                          {caption || "Fără descriere"}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      <PhotoModal open={!!openPhoto} item={openPhoto} onClose={() => setOpenPhoto(null)} />
    </div>
  );
}
