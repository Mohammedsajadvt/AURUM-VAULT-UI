"use client";

import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Clock,
  ExternalLink,
  Film,
  Gamepad2,
  Globe,
  Image as ImageIcon,
  Pencil,
  Plane,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Tv,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import type {
  HobbyCategory,
  HobbyItem,
  HobbySearchResult,
  HobbyStatus,
} from "@/lib/types";
import { Modal } from "./Modal";

interface HobbyTrackerSectionProps {
  currencySymbol: string;
}

const CATEGORY_META: Record<
  HobbyCategory,
  { label: string; placeholder: string; icon: typeof Film }
> = {
  MOVIE: {
    label: "Movies",
    placeholder: "Search movie title (e.g. Interstellar, Premalu, Leo)...",
    icon: Film,
  },
  TRAVEL: {
    label: "Travel",
    placeholder: "Search destination (e.g. Munnar, Bali, Tokyo)...",
    icon: Plane,
  },
  SERIES: {
    label: "Series",
    placeholder: "Search TV series (e.g. Dark, Breaking Bad)...",
    icon: Tv,
  },
  BOOK: {
    label: "Books",
    placeholder: "Search book title (e.g. Atomic Habits, Dune)...",
    icon: BookOpen,
  },
  GAME: {
    label: "Games",
    placeholder: "Search game title (e.g. Elden Ring, GTA V)...",
    icon: Gamepad2,
  },
  OTHER: {
    label: "Other",
    placeholder: "Search any hobby or topic on the web...",
    icon: Sparkles,
  },
};

const STATUS_LABELS: Record<HobbyStatus, string> = {
  COMPLETED: "Completed",
  IN_PROGRESS: "In Progress",
  WISHLIST: "Wishlist",
};

export function HobbyTrackerSection({
  currencySymbol,
}: HobbyTrackerSectionProps) {
  const [items, setItems] = useState<HobbyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterCat, setFilterCat] = useState<"ALL" | HobbyCategory>("ALL");
  const [filterStatus, setFilterStatus] = useState<"ALL" | HobbyStatus>("ALL");
  const [localSearch, setLocalSearch] = useState("");

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHobby, setEditingHobby] = useState<HobbyItem | null>(null);
  const [category, setCategory] = useState<HobbyCategory>("MOVIE");
  const [status, setStatus] = useState<HobbyStatus>("COMPLETED");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchingWeb, setSearchingWeb] = useState(false);
  const [searchResults, setSearchResults] = useState<HobbySearchResult[]>([]);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rating, setRating] = useState(5);
  const [spentAmount, setSpentAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listHobbies()
      .then((list) => {
        if (!cancelled) {
          setItems(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load hobbies right now.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterCat !== "ALL" && item.category !== filterCat) return false;
      if (filterStatus !== "ALL" && item.status !== filterStatus) return false;
      if (localSearch.trim()) {
        const q = localSearch.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, filterCat, filterStatus, localSearch]);

  const stats = useMemo(() => {
    const moviesWatched = items.filter(
      (i) => i.category === "MOVIE" && i.status === "COMPLETED",
    ).length;
    const placesTraveled = items.filter(
      (i) => i.category === "TRAVEL" && i.status === "COMPLETED",
    ).length;
    const wishlistCount = items.filter((i) => i.status === "WISHLIST").length;
    return {
      total: items.length,
      moviesWatched,
      placesTraveled,
      wishlistCount,
    };
  }, [items]);

  async function handleWebSearch(overrideQuery?: string) {
    const q = (overrideQuery ?? searchQuery).trim();
    if (!q) return;
    setSearchingWeb(true);
    setSearchMessage(null);
    try {
      const results = await api.searchHobbies(q, category);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchMessage(
          "No automatic image match found — try another spelling or use Open Google Search below.",
        );
      }
    } catch (err) {
      setSearchMessage(
        err instanceof Error ? err.message : "Live search failed.",
      );
    } finally {
      setSearchingWeb(false);
    }
  }

  function applySearchResult(res: HobbySearchResult) {
    setTitle(res.title);
    setSubtitle(res.subtitle);
    setImageUrl(res.imageUrl);
    setSourceUrl(res.sourceUrl || res.googleSearchUrl);
    if (res.summary && !note.trim()) {
      setNote(res.summary);
    }
  }

  function resetModal() {
    setEditingHobby(null);
    setCategory("MOVIE");
    setStatus("COMPLETED");
    setSearchQuery("");
    setSearchResults([]);
    setSearchMessage(null);
    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setSourceUrl("");
    setDate(new Date().toISOString().slice(0, 10));
    setRating(5);
    setSpentAmount("");
    setNote("");
  }

  function openEditModal(item: HobbyItem) {
    setEditingHobby(item);
    setCategory(item.category);
    setStatus(item.status);
    setSearchQuery("");
    setSearchResults([]);
    setSearchMessage(null);
    setTitle(item.title);
    setSubtitle(item.subtitle || "");
    setImageUrl(item.imageUrl || "");
    setSourceUrl(item.sourceUrl || "");
    setDate(item.date || new Date().toISOString().slice(0, 10));
    setRating(item.rating ?? 0);
    setSpentAmount(item.spentAmount ? String(item.spentAmount) : "");
    setNote(item.note || "");
    setModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const payload: Partial<HobbyItem> = {
        title: title.trim(),
        category,
        status,
        imageUrl: imageUrl.trim(),
        subtitle: subtitle.trim(),
        date,
        rating,
        spentAmount: Number(spentAmount) || 0,
        sourceUrl:
          sourceUrl.trim() ||
          `https://www.google.com/search?q=${encodeURIComponent(title.trim())}`,
        note: note.trim(),
      };
      if (editingHobby) {
        const updated = await api.updateHobby(editingHobby._id, payload);
        setItems((prev) =>
          prev.map((x) => (x._id === editingHobby._id ? updated : x)),
        );
      } else {
        const created = await api.createHobby(payload);
        setItems((prev) => [created, ...prev]);
      }
      resetModal();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save hobby.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCycleStatus(item: HobbyItem) {
    const nextStatus: HobbyStatus =
      item.status === "WISHLIST"
        ? "IN_PROGRESS"
        : item.status === "IN_PROGRESS"
          ? "COMPLETED"
          : "WISHLIST";
    try {
      const updated = await api.updateHobby(item._id, { status: nextStatus });
      setItems((prev) =>
        prev.map((x) => (x._id === item._id ? updated : x)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteHobby(id);
      setItems((prev) => prev.filter((x) => x._id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  const googleFallbackUrl = `https://www.google.com/search?q=${encodeURIComponent(
    `${(searchQuery || title).trim()} ${category.toLowerCase()}`,
  )}`;

  return (
    <div className="space-y-6">
      {/* Top Banner + Stats */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#37ABFF]/30 bg-gradient-to-br from-[#1F2933] via-[#0F1B26] to-[#0F1B26] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2]">
            <Clapperboard className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Hobby Tracker</h2>
            <p className="text-xs text-zinc-400">
              Log movies watched, trips traveled, books & wishlist with live internet image lookup
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
        >
          <Plus className="h-4 w-4" />
          Add & Search Web
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <p className="text-xs text-zinc-400">Total Logged</p>
          <p className="mt-1.5 text-2xl font-bold text-white tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <p className="text-xs text-zinc-400">Movies Watched</p>
          <p className="mt-1.5 text-2xl font-bold text-[#57A4F2] tabular-nums">
            {stats.moviesWatched}
          </p>
        </div>
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <p className="text-xs text-zinc-400">Places Traveled</p>
          <p className="mt-1.5 text-2xl font-bold text-white tabular-nums">
            {stats.placesTraveled}
          </p>
        </div>
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <p className="text-xs text-zinc-400">Wishlist</p>
          <p className="mt-1.5 text-2xl font-bold text-white tabular-nums">
            {stats.wishlistCount}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-4 py-3 text-xs text-[#A0CCF8]">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCat("ALL")}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              filterCat === "ALL"
                ? "bg-[#0E33F3] text-white"
                : "border border-[#3E4C59]/65 bg-[#0F1B26] text-zinc-300 hover:border-[#37ABFF]/40"
            }`}
          >
            All
          </button>
          {(Object.keys(CATEGORY_META) as HobbyCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filterCat === cat
                  ? "bg-[#0E33F3] text-white"
                  : "border border-[#3E4C59]/65 bg-[#0F1B26] text-zinc-300 hover:border-[#37ABFF]/40"
              }`}
            >
              {CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as "ALL" | HobbyStatus)
            }
            className="rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-xs text-zinc-200 outline-none focus:border-[#37ABFF]"
          >
            <option value="ALL">All Status</option>
            <option value="COMPLETED">Completed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WISHLIST">Wishlist</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter your hobbies..."
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] py-2 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="aspect-[2/3] animate-pulse rounded-2xl border border-[#3E4C59]/55 bg-[#0F1B26]"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#3E4C59]/65 bg-[#0F1B26] p-10 text-center">
          <Clapperboard className="mx-auto h-8 w-8 text-[#57A4F2]" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            No hobby entries yet
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Search a movie you watched or place you traveled to pull its image automatically from the web.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => {
            const meta = CATEGORY_META[item.category] ?? CATEGORY_META.OTHER;
            const Icon = meta.icon;
            return (
              <div
                key={item._id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] transition hover:border-[#37ABFF]/35"
              >
                <div>
                  {/* Full Poster Frame */}
                  <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0B141D]">
                    {item.imageUrl ? (
                      <>
                        <img
                          src={item.imageUrl}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl"
                        />
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="relative h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
                        />
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1F2933] to-[#0F1B26] text-[#57A4F2]/50">
                        <Icon className="h-12 w-12" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#37ABFF]/40 bg-[#1F2933]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#57A4F2] backdrop-blur-sm">
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCycleStatus(item)}
                      className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm transition ${
                        item.status === "COMPLETED"
                          ? "border border-emerald-500/40 bg-emerald-950/80 text-emerald-300"
                          : item.status === "IN_PROGRESS"
                            ? "border border-sky-500/40 bg-sky-950/80 text-sky-300"
                            : "border border-[#37ABFF]/40 bg-[#1F2933]/85 text-[#A0CCF8]"
                      }`}
                      title="Click to cycle status"
                    >
                      {item.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {STATUS_LABELS[item.status]}
                    </button>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-white line-clamp-1">
                        {item.title}
                      </h3>
                      {item.rating > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#57A4F2]">
                          <Star className="h-3.5 w-3.5 fill-[#57A4F2]" />
                          {item.rating}
                        </span>
                      )}
                    </div>

                    {item.subtitle && (
                      <p className="text-xs text-zinc-400 line-clamp-1">
                        {item.subtitle}
                      </p>
                    )}

                    {item.note && (
                      <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed">
                        {item.note}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between gap-2 border-t border-[#3E4C59]/55 px-4 py-3 text-[11px] text-zinc-400">
                  <div className="tabular-nums">
                    {item.date || "—"}
                    {item.spentAmount > 0
                      ? ` · ${formatMoney(item.spentAmount, currencySymbol)}`
                      : ""}
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={
                        item.sourceUrl ||
                        `https://www.google.com/search?q=${encodeURIComponent(item.title)}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3E4C59]/65 bg-white/5 px-2 py-1 text-[11px] text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Web
                    </a>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                      title="Edit hobby"
                      aria-label="Edit hobby item"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item._id)}
                      className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-rose-400"
                      aria-label="Delete hobby item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit & Live Web Search Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingHobby(null);
        }}
        title={
          editingHobby
            ? "Edit Hobby Entry"
            : "Add Hobby with Live Web Search"
        }
        subtitle={
          editingHobby
            ? "Update status, rating, cost, date, notes, or image."
            : "Search movies, travel destinations, series, or books from the internet and attach their image."
        }
      >
        <div className="space-y-4">
          {/* Category Picker */}
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {(Object.keys(CATEGORY_META) as HobbyCategory[]).map((cat) => {
              const Icon = CATEGORY_META[cat].icon;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    setSearchResults([]);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-medium transition ${
                    active
                      ? "border-[#37ABFF] bg-[#0E33F3]/15 text-[#57A4F2]"
                      : "border-[#3E4C59]/65 bg-[#1F2933] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{CATEGORY_META[cat].label}</span>
                </button>
              );
            })}
          </div>

          {/* Live Internet Search Box */}
          <div className="rounded-2xl border border-[#37ABFF]/25 bg-[#1F2933] p-3 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#57A4F2]">
                <Globe className="h-3.5 w-3.5" />
                Live Internet & Media Lookup
              </span>
              <a
                href={googleFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-zinc-400 hover:text-[#57A4F2]"
              >
                Open Google <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleWebSearch();
                  }
                }}
                placeholder={CATEGORY_META[category].placeholder}
                className="flex-1 rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
              <button
                type="button"
                disabled={searchingWeb || !searchQuery.trim()}
                onClick={() => void handleWebSearch()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                {searchingWeb ? "Searching..." : "Search"}
              </button>
            </div>

            {searchMessage && (
              <p className="text-[11px] text-zinc-400">{searchMessage}</p>
            )}

            {searchResults.length > 0 && (
              <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => applySearchResult(res)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                      title === res.title && imageUrl === res.imageUrl
                        ? "border-[#37ABFF] bg-[#0E33F3]/10"
                        : "border-[#3E4C59]/55 bg-[#0F1B26] hover:border-[#37ABFF]/40"
                    }`}
                  >
                    <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-[#0B141D] flex items-center justify-center">
                      {res.imageUrl ? (
                        <img
                          src={res.imageUrl}
                          alt={res.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-zinc-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">
                        {res.title}
                      </p>
                      <p className="truncate text-[10px] text-zinc-400">
                        {res.subtitle || res.source}
                      </p>
                      <span className="text-[9px] font-medium text-[#57A4F2]">
                        {res.source} · Tap to select
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Entry Form */}
          <form onSubmit={handleCreate} className="space-y-3.5">
            {imageUrl && (
              <div className="flex items-center gap-3 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-2.5">
                <img
                  src={imageUrl}
                  alt={title || "Selected preview"}
                  referrerPolicy="no-referrer"
                  className="h-20 w-14 shrink-0 rounded-lg bg-[#0B141D] object-contain"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-[#57A4F2]">
                    Image Attached
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {imageUrl}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Movie name or travel place"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as HobbyStatus)}
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                >
                  <option value="COMPLETED">
                    {category === "TRAVEL"
                      ? "Visited / Completed"
                      : category === "MOVIE" || category === "SERIES"
                        ? "Watched / Completed"
                        : "Completed"}
                  </option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="WISHLIST">Wishlist / Bucket List</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Rating (1–5)
                </label>
                <div className="flex items-center gap-1 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n === rating ? 0 : n)}
                      className="text-zinc-500 hover:text-[#57A4F2]"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          n <= rating
                            ? "fill-[#57A4F2] text-[#57A4F2]"
                            : "text-zinc-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Cost ({currencySymbol}, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={spentAmount}
                  onChange={(e) => setSpentAmount(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Subtitle / Location / Year
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="2014 · Sci-Fi / Kerala, India"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Image URL (auto-filled or paste)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Notes / Review
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Memorable moments, theater, travel tips..."
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingHobby(null);
                }}
                className="rounded-xl border border-[#3E4C59]/65 px-4 py-2 text-xs font-medium text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0E33F3] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingHobby
                    ? "Update Hobby"
                    : "Save Hobby"}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
