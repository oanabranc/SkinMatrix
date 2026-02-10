import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { useUserState } from "../state/StateContext";
import { useToast } from "../ui/ToastContext.jsx";

function toDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function Avatar({ src, name, size = 10 }) {
  const initial = (name?.[0] || "U").toUpperCase();
  const cls = `w-${size} h-${size}`;
  return src ? (
    <img
      src={src}
      alt="avatar"
      className={`${cls} rounded-full object-cover border border-slate-200 bg-white`}
      loading="lazy"
      decoding="async"
    />
  ) : (
    <div
      className={`${cls} rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 border border-slate-200`}
    >
      {initial}
    </div>
  );
}

function Star({ filled }) {
  return (
    <svg viewBox="0 0 24 24" className={`w-4 h-4 ${filled ? "text-amber-400" : "text-slate-300"}`}>
      <path
        fill="currentColor"
        d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"
      />
    </svg>
  );
}

const cardMotion = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};

export default function Messages() {
  const toast = useToast();
  const { user } = useAuth();
  const { state } = useUserState();

  const myName =
    (state?.profile?.displayName || "").trim() ||
    (user?.name || "").trim() ||
    (user?.email || "Utilizator");
  const myAvatar = state?.profile?.avatarDataUrl || "";

  // left side
  const [tab, setTab] = useState("conversations"); // conversations | friends
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [loadingLeft, setLoadingLeft] = useState(true);

  // chat state
  const [activeConvo, setActiveConvo] = useState(null); // {_id, other}
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);
  const listRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
    });
  }, []);

  const loadLeft = useCallback(async () => {
    setLoadingLeft(true);
    try {
      const [fRes, rRes, cRes] = await Promise.all([
        api.get("/friends"),
        api.get("/friends/requests"),
        api.get("/chat/conversations"),
      ]);
      setFriends(fRes.data || []);
      setRequests(rRes.data || []);
      setConversations(cRes.data || []);
    } finally {
      setLoadingLeft(false);
    }
  }, []);

  useEffect(() => {
    loadLeft();
  }, [loadLeft]);

  const openConversationWith = useCallback(async (otherUserId) => {
    const res = await api.post(`/chat/conversations/with/${otherUserId}`);
    setActiveConvo(res.data);
  }, []);

  const loadMessages = useCallback(
    async (conversationId) => {
      setMsgLoading(true);
      try {
        const res = await api.get(`/chat/messages/${conversationId}`, { params: { limit: 80 } });
        setMessages(res.data || []);
        requestAnimationFrame(scrollToBottom);
      } finally {
        setMsgLoading(false);
      }
    },
    [scrollToBottom]
  );

  // When conversation changes, load messages + poll
  useEffect(() => {
    if (!activeConvo?._id) return;
    loadMessages(activeConvo._id);
    const t = setInterval(() => {
      loadMessages(activeConvo._id);
    }, 4000);
    return () => clearInterval(t);
  }, [activeConvo?._id, loadMessages]);

  const doSearch = useCallback(async () => {
    const q = searchQ.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    try {
      const res = await api.get("/users/search", { params: { q } });
      setSearchResults(res.data || []);
    } finally {
      setSearchLoading(false);
    }
  }, [searchQ]);

  const isFriend = useMemo(() => {
    const set = new Set((friends || []).map((f) => String(f._id)));
    return (id) => set.has(String(id));
  }, [friends]);

  const requestFriend = useCallback(
    async (toUserId) => {
      try {
        const res = await api.post("/friends/request", { toUserId });
        if (res.data?.accepted) toast.success("Cerere acceptată automat ✅");
        else toast.success("Cerere trimisă ✅");
        await loadLeft();
      } catch (e) {
        toast.error(e?.response?.data?.message || "Nu am putut trimite cererea.");
      }
    },
    [loadLeft, toast]
  );

  const acceptRequest = useCallback(
    async (requestId) => {
      try {
        await api.post("/friends/accept", { requestId });
        toast.success("Acum sunteți prieteni ✅");
        await loadLeft();
      } catch (e) {
        toast.error(e?.response?.data?.message || "Nu am putut accepta cererea.");
      }
    },
    [loadLeft, toast]
  );

  const rejectRequest = useCallback(
    async (requestId) => {
      try {
        await api.post("/friends/reject", { requestId });
        toast.info("Cerere respinsă");
        await loadLeft();
      } catch (e) {
        toast.error(e?.response?.data?.message || "Nu am putut respinge cererea.");
      }
    },
    [loadLeft, toast]
  );

  const sendText = useCallback(async () => {
    if (!activeConvo?._id) return;
    const t = text.trim();
    if (!t) return;
    setSending(true);
    try {
      const res = await api.post(`/chat/messages/${activeConvo._id}`, { text: t });
      setMessages((m) => [...m, res.data]);
      setText("");
      scrollToBottom();
      loadLeft();
    } finally {
      setSending(false);
    }
  }, [activeConvo?._id, loadLeft, scrollToBottom, text]);

  const sendImage = useCallback(
    async (file) => {
      if (!activeConvo?._id) return;
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Alege o imagine.");
        return;
      }

      setSending(true);
      try {
        const dataUrl = await toDataURL(file);
        const res = await api.post(`/chat/messages/${activeConvo._id}`, { imageDataUrl: dataUrl });
        setMessages((m) => [...m, res.data]);
        scrollToBottom();
        loadLeft();
      } catch (e) {
        toast.error(e?.response?.data?.message || "Imagine prea mare sau eroare la trimitere.");
      } finally {
        setSending(false);
      }
    },
    [activeConvo?._id, loadLeft, scrollToBottom, toast]
  );

  const onPickImage = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) await sendImage(file);
    },
    [sendImage]
  );

  const other = activeConvo?.other || null;

  const header = (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar src={other?.avatarDataUrl || ""} name={other?.displayName || other?.name} size={10} />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">
            {other?.displayName || other?.name || "Conversație"}
          </div>
          <div className="text-xs text-slate-500 truncate">{other?.email || ""}</div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setActiveConvo(null)}
        className="px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
      >
        Închide
      </button>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="rounded-3xl border border-slate-100 bg-gradient-to-br from-pink-50 via-white to-white p-6 md:p-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-pink-100 text-pink-700 text-xs font-medium">
              Mesaje • Prieteni • Chat
            </div>
            <h1 className="mt-4 text-3xl md:text-4xl font-semibold text-slate-900">Mesajele Tale</h1>
            <p className="mt-3 text-slate-600 leading-relaxed max-w-2xl">
              Adaugă prieteni și discută ca pe Instagram. Mesajele și pozele rămân salvate în conversație.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-slate-100">
              <Avatar src={myAvatar} name={myName} size={8} />
              <div className="text-sm text-slate-700">{myName}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-3 gap-4">
        {/* LEFT */}
        <div className="rounded-3xl border border-slate-100 bg-white shadow-sm p-4">
          <div className="flex gap-2">
            {[
              { id: "conversations", label: "Conversații" },
              { id: "friends", label: "Prieteni" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={
                  "px-4 py-2 rounded-full text-sm border transition " +
                  (tab === t.id
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50")
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="mt-4 rounded-3xl border border-slate-100 bg-slate-50 p-3">
            <div className="text-xs font-medium text-slate-700">Caută utilizatori</div>
            <div className="mt-2 flex gap-2">
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") doSearch();
                }}
                placeholder="nume sau email..."
                className="flex-1 px-4 py-2 rounded-2xl border border-slate-200 bg-white"
              />
              <button
                type="button"
                onClick={doSearch}
                className="px-4 py-2 rounded-2xl bg-slate-900 text-white text-sm hover:bg-slate-800"
              >
                Caută
              </button>
            </div>

            {searchLoading ? (
              <div className="mt-3 text-sm text-slate-600">Caut…</div>
            ) : searchResults.length ? (
              <div className="mt-3 grid gap-2">
                {searchResults.map((u) => (
                  <div
                    key={u._id}
                    className="rounded-2xl border border-slate-100 bg-white p-3 flex items-center gap-3"
                  >
                    <Avatar src={u.avatarDataUrl} name={u.displayName || u.name} size={9} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 truncate">{u.displayName || u.name}</div>
                      <div className="text-xs text-slate-500 truncate">{u.email}</div>
                    </div>

                    {isFriend(u._id) ? (
                      <button
                        type="button"
                        className="px-3 py-1.5 rounded-full text-xs border border-slate-200 text-slate-700"
                        onClick={() => openConversationWith(u._id)}
                      >
                        Mesaj
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="px-3 py-1.5 rounded-full text-xs border border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100"
                        onClick={() => requestFriend(u._id)}
                      >
                        Adaugă
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Requests */}
          {requests.length ? (
            <motion.div
              variants={cardMotion}
              initial="hidden"
              animate="show"
              className="mt-4 rounded-3xl border border-pink-100 bg-pink-50 p-3 relative z-10 pointer-events-auto"
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-pink-700">Cereri primite</div>
                <div className="text-xs text-pink-700">{requests.length}</div>
              </div>

              <div className="mt-2 grid gap-2">
                {requests.map((r) => (
                  <div
                    key={r._id}
                    className="rounded-2xl bg-white border border-pink-100 p-3 relative z-20 pointer-events-auto"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={r.from?.avatarDataUrl || ""}
                        name={r.from?.displayName || r.from?.name}
                        size={9}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {r.from?.displayName || r.from?.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{r.from?.email || ""}</div>
                      </div>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          acceptRequest(r._id);
                        }}
                        className="relative z-30 pointer-events-auto px-4 py-2 rounded-full text-sm bg-slate-900 text-white hover:bg-slate-800"
                      >
                        Acceptă
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          rejectRequest(r._id);
                        }}
                        className="relative z-30 pointer-events-auto px-4 py-2 rounded-full text-sm border border-slate-200 hover:bg-slate-50"
                      >
                        Respinge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : null}

          {/* Lists */}
          <div className="mt-4">
            {loadingLeft ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-6 text-sm text-slate-600">
                Se încarcă…
              </div>
            ) : tab === "friends" ? (
              friends.length === 0 ? (
                <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-6 text-sm text-slate-600">
                  Încă nu ai prieteni. Caută un user și trimite cerere.
                </div>
              ) : (
                <div className="grid gap-2">
                  {friends.map((f) => (
                    <button
                      key={f._id}
                      onClick={() => openConversationWith(f._id)}
                      className="text-left rounded-2xl border border-slate-100 bg-white hover:bg-slate-50 transition p-3 flex items-center gap-3"
                    >
                      <Avatar src={f.avatarDataUrl || ""} name={f.displayName || f.name} size={9} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{f.displayName || f.name}</div>
                        <div className="text-xs text-slate-500 truncate">{f.email}</div>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <Star filled />
                        <span className="text-xs text-slate-500">chat</span>
                      </div>
                    </button>
                  ))}
                </div>
              )
            ) : conversations.length === 0 ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-6 text-sm text-slate-600">
                Nu ai conversații încă. Deschide un chat din lista de prieteni.
              </div>
            ) : (
              <div className="grid gap-2">
                {conversations.map((c) => (
                  <button
                    key={c._id}
                    onClick={() => setActiveConvo({ _id: c._id, other: c.other })}
                    className={
                      "text-left rounded-2xl border p-3 flex items-center gap-3 transition " +
                      (activeConvo?._id === c._id
                        ? "border-pink-200 bg-pink-50"
                        : "border-slate-100 bg-white hover:bg-slate-50")
                    }
                  >
                    <Avatar
                      src={c.other?.avatarDataUrl || ""}
                      name={c.other?.displayName || c.other?.name}
                      size={9}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {c.other?.displayName || c.other?.name || "Utilizator"}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{c.lastMessagePreview || ""}</div>
                    </div>
                    <div className="text-[11px] text-slate-400 shrink-0">
                      {c.lastMessageAt ? formatTime(c.lastMessageAt) : ""}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: CHAT */}
        <div className="lg:col-span-2">
          <AnimatePresence mode="wait">
            {!activeConvo ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="rounded-3xl border border-slate-100 bg-white shadow-sm p-8"
              >
                <div className="text-xl font-semibold text-slate-900">Alege o conversație</div>
                <p className="mt-2 text-slate-600">Selectează un prieten sau o conversație din stânga ca să începi.</p>
                <div className="mt-6 rounded-3xl border border-slate-100 bg-slate-50 p-6">
                  <div className="text-sm font-medium text-slate-900">Tip:</div>
                  <p className="mt-1 text-sm text-slate-600">Poți trimite și imagini. Totul se salvează în MongoDB.</p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={activeConvo._id}
                initial={{ opacity: 0, x: 22 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 22 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className="rounded-3xl border border-slate-100 bg-white shadow-sm overflow-hidden"
              >
                {/* Header */}
                <div className="p-4 md:p-5 border-b border-slate-100 bg-white/70 backdrop-blur">{header}</div>

                {/* Messages */}
                <div
                  ref={listRef}
                  className="h-[520px] max-h-[65vh] overflow-auto p-4 md:p-6 bg-gradient-to-b from-white to-slate-50"
                >
                  {msgLoading ? (
                    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3 text-sm text-slate-600">
                      Se încarcă mesajele…
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-6 text-sm text-slate-600">
                      Spune „Bună” 👋
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      {messages.map((m) => {
                        const mine =
                          String(m.senderId) === String(user?._id || "") ||
                          String(m.senderId) === String(user?.id || "");
                        const isMine = other?._id ? String(m.senderId) !== String(other._id) : mine;

                        return (
                          <motion.div
                            key={m._id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18 }}
                            className={"flex " + (isMine ? "justify-end" : "justify-start")}
                          >
                            <div className={"max-w-[78%] md:max-w-[60%]"}>
                              <div
                                className={
                                  "rounded-3xl px-4 py-3 shadow-sm border " +
                                  (isMine
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-white text-slate-800 border-slate-100")
                                }
                              >
                                {m.type === "image" ? (
                                  <div>
                                    <img
                                      src={m.imageDataUrl}
                                      alt="sent"
                                      className="rounded-2xl max-h-72 w-auto object-cover"
                                      loading="lazy"
                                      decoding="async"
                                    />
                                    {m.text ? (
                                      <div className="mt-2 text-sm whitespace-pre-line">{m.text}</div>
                                    ) : null}
                                  </div>
                                ) : (
                                  <div className="text-sm whitespace-pre-line">{m.text}</div>
                                )}
                              </div>
                              <div className={"mt-1 text-[11px] text-slate-400 " + (isMine ? "text-right" : "text-left")}>
                                {formatTime(m.createdAt)}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Composer */}
                <div className="p-4 md:p-5 border-t border-slate-100 bg-white">
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="h-11 w-11 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center"
                      title="Trimite o poză"
                      disabled={sending}
                    >
                      📷
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickImage} />

                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendText();
                        }
                      }}
                      placeholder="Scrie un mesaj… (Enter = trimite, Shift+Enter = rând nou)"
                      rows={1}
                      className="flex-1 px-4 py-3 rounded-3xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-200 bg-white"
                      style={{ minHeight: 44, maxHeight: 120 }}
                      disabled={sending}
                    />

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      whileHover={{ scale: 1.02 }}
                      onClick={sendText}
                      disabled={sending || !text.trim()}
                      className={
                        "px-5 py-3 rounded-3xl text-sm font-medium transition " +
                        (sending || !text.trim()
                          ? "bg-slate-200 text-slate-500"
                          : "bg-slate-900 text-white hover:bg-slate-800")
                      }
                    >
                      Trimite
                    </motion.button>
                  </div>

                  <div className="mt-2 text-[11px] text-slate-500">
                    Conversație privată între prieteni • Mesajele sunt salvate în MongoDB
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
