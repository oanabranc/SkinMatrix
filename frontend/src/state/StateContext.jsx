import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const StateContext = createContext(null);

const EMPTY_STATE = {
  profile: {
    displayName: "",
    birthday: "", // YYYY-MM-DD
    bio: "",
    avatarDataUrl: "", // base64/dataURL
  },
  favorites: [],
  routine: { AM: [], PM: [] },
  journalPhotos: [],
  journalNotes: [],
  checkins: [],
  productCache: {},
};

function safeMerge(base, incoming) {
  const s = { ...base, ...(incoming || {}) };

  // profile
  s.profile = s.profile && typeof s.profile === "object" ? s.profile : {};
  s.profile.displayName = typeof s.profile.displayName === "string" ? s.profile.displayName : "";
  s.profile.birthday = typeof s.profile.birthday === "string" ? s.profile.birthday : "";
  s.profile.bio = typeof s.profile.bio === "string" ? s.profile.bio : "";
  s.profile.avatarDataUrl = typeof s.profile.avatarDataUrl === "string" ? s.profile.avatarDataUrl : "";

  // rest
  s.favorites = Array.isArray(s.favorites) ? s.favorites : [];
  s.routine = s.routine && typeof s.routine === "object" ? s.routine : { AM: [], PM: [] };
  s.routine.AM = Array.isArray(s.routine.AM) ? s.routine.AM : [];
  s.routine.PM = Array.isArray(s.routine.PM) ? s.routine.PM : [];
  s.journalPhotos = Array.isArray(s.journalPhotos) ? s.journalPhotos : [];
  s.journalNotes = Array.isArray(s.journalNotes) ? s.journalNotes : [];
  s.checkins = Array.isArray(s.checkins) ? s.checkins : [];
  s.productCache = s.productCache && typeof s.productCache === "object" ? s.productCache : {};
  return s;
}

export function StateProvider({ children }) {
  const { isAuthed, user } = useAuth();

  const [state, setState] = useState(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!isAuthed || !user?._id) {
        if (!cancelled) {
          setState(EMPTY_STATE);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) setLoading(true);

      try {
        const res = await api.get("/state");
        if (!cancelled) setState(safeMerge(EMPTY_STATE, res.data));
      } catch (e) {
        console.error("LOAD STATE ERROR:", e);
        if (!cancelled) setState(EMPTY_STATE);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [isAuthed, user?._id]);

  async function save(nextState) {
    setSaving(true);
    try {
      const clean = safeMerge(EMPTY_STATE, nextState);
      setState(clean);
      await api.put("/state", clean);
      return true;
    } catch (e) {
      console.error("SAVE STATE ERROR:", e);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function patch(partial) {
    const next = safeMerge(state, partial);
    return await save(next);
  }

  async function setFavorites(favorites) {
    return await patch({ favorites });
  }
  async function setRoutine(routine) {
    return await patch({ routine });
  }
  async function setJournalPhotos(journalPhotos) {
    return await patch({ journalPhotos });
  }
  async function setJournalNotes(journalNotes) {
    return await patch({ journalNotes });
  }
  async function setCheckins(checkins) {
    return await patch({ checkins });
  }
  async function setProductCache(productCache) {
    return await patch({ productCache });
  }

  const value = useMemo(
    () => ({
      state,
      loading,
      saving,
      save,
      patch,
      setFavorites,
      setRoutine,
      setJournalPhotos,
      setJournalNotes,
      setCheckins,
      setProductCache,
    }),
    [state, loading, saving]
  );

  return <StateContext.Provider value={value}>{children}</StateContext.Provider>;
}

export function useUserState() {
  return useContext(StateContext);
}
