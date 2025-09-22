"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Heart,
  MessageCircle,
  Share2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Search,
  Plus,
} from "lucide-react";

/** ---------------- Types ---------------- */
type Clip = {
  id: string;
  src: string;
  cover?: string;
  caption: string;
  creator: { id: string; name: string; handle: string; avatar?: string; verified?: boolean };
  hashtags?: string[];
  track?: string;
  likes: number;
  commentsCount: number;
  createdAt: string; // ISO
};

type Comment = {
  id: string;
  clipId: string;
  author: string;
  avatar?: string;
  text: string;
  createdAt: string;
};

/** ---------------- Demo Data ---------------- */
const DEMO: Clip[] = [
  {
    id: "c1",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    cover: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg?x11217",
    caption: "Morning stretch & breath — stay with the beat ✨",
    creator: { id: "u1", name: "Nova", handle: "@nova", avatar: "https://i.pravatar.cc/150?img=32", verified: true },
    hashtags: ["#wellness", "#morning", "#flow"],
    track: "Sunrise Lo-Fi — DJ Koa",
    likes: 1280,
    commentsCount: 42,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: "c2",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    caption: "Street freestyle — one take 🎤",
    creator: { id: "u2", name: "Keen", handle: "@keen", avatar: "https://i.pravatar.cc/150?img=15" },
    hashtags: ["#rap", "#bars", "#oneTake"],
    track: "City Echo — Loop 84",
    likes: 980,
    commentsCount: 19,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
  {
    id: "c3",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    caption: "Cinematic vibes — find the hidden cut 🎬",
    creator: { id: "u3", name: "Mira", handle: "@miralens", avatar: "https://i.pravatar.cc/150?img=5", verified: true },
    hashtags: ["#cinema", "#editing", "#learn"],
    track: "Analog Dreams — Kasia",
    likes: 15400,
    commentsCount: 203,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
  },
];

/** ---------------- LocalStorage helpers ---------------- */
const LS = {
  likes: "faf_likes",
  comments: "faf_comments",
  following: "faf_following",
};

const loadJSON = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const saveJSON = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
};

/** ---------------- Comments Drawer ---------------- */
function CommentsDrawer({
  openFor,
  onClose,
  comments,
  onAdd,
}: {
  openFor: Clip | null;
  onClose: () => void;
  comments: Comment[];
  onAdd: (text: string) => void;
}) {
  const [text, setText] = useState("");
  if (!openFor) return null;
  const list = comments.filter((c) => c.clipId === openFor.id);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="absolute inset-x-0 bottom-0 max-h-[70svh] rounded-t-3xl bg-white text-black p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-black/15" />
        <div className="font-semibold text-lg mb-2">Comments</div>
        <div className="space-y-3 overflow-y-auto max-h-[46svh] pr-1">
          {list.length === 0 ? (
            <div className="text-sm text-black/60">Be the first to comment ✨</div>
          ) : (
            list.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
                <img
                  src={c.avatar || "https://i.pravatar.cc/100?u=anon"}
                  className="h-8 w-8 rounded-full"
                  alt={c.author}
                />
                <div>
                  <div className="text-sm font-medium">{c.author}</div>
                  <div className="text-sm">{c.text}</div>
                  <div className="text-xs text-black/50">{new Date(c.createdAt).toLocaleString()}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            onAdd(text.trim());
            setText("");
          }}
        >
          <input
            className="flex-1 rounded-full border border-black/10 px-4 py-2 outline-none focus:ring-2 focus:ring-black/10"
            placeholder="Add a comment…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            className="rounded-full bg-black text-white px-5 py-2 text-sm font-medium active:scale-[0.99]"
          >
            Post
          </button>
        </form>
      </div>
    </div>
  );
}

/** ---------------- Video Card ---------------- */
function VideoCard({
  clip,
  liked,
  onLikeToggle,
  onOpenComments,
  muted,
  setMuted,
}: {
  clip: Clip;
  liked: boolean;
  onLikeToggle: () => void;
  onOpenComments: () => void;
  muted: boolean;
  setMuted: (v: boolean) => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [active, setActive] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vis = entry.isIntersecting && entry.intersectionRatio >= 0.6;
          setActive(vis);
        });
      },
      { threshold: [0, 0.6, 1] }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (active) {
      node.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      node.pause();
      setPlaying(false);
    }
  }, [active]);

  const togglePlay = () => {
    const node = ref.current;
    if (!node) return;
    if (node.paused) {
      node.play();
      setPlaying(true);
    } else {
      node.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="relative h-[100svh] w-full overflow-hidden snap-start">
      <video
        ref={ref}
        src={clip.src}
        poster={clip.cover}
        muted={muted}
        loop
        playsInline
        className="h-full w-full object-cover"
        onClick={togglePlay}
      />
      {/* bottom gradient */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/80 to-transparent" />

      {/* left text block */}
      <div className="absolute bottom-24 left-4 right-24 text-white space-y-2">
        <div className="flex items-center gap-2">
          <img
            src={clip.creator.avatar || `https://i.pravatar.cc/100?u=${clip.creator.id}`}
            alt={clip.creator.name}
            className="h-10 w-10 rounded-full border border-white/30"
          />
          <div className="font-semibold text-base">
            {clip.creator.name} <span className="text-white/80">{clip.creator.handle}</span>
          </div>
        </div>
        <div className="text-[15px] leading-snug">{clip.caption}</div>
        {clip.hashtags?.length ? <div className="text-xs text-white/80">{clip.hashtags.join(" ")}</div> : null}
        {clip.track ? <div className="text-xs text-white/70">♪ {clip.track}</div> : null}
      </div>

      {/* action rail */}
      <div className="absolute bottom-28 right-3 flex flex-col items-center gap-5 text-white">
        <button
          onClick={onLikeToggle}
          className={`rounded-full p-3 bg-white/15 hover:bg-white/25 transition ${liked ? "ring-2 ring-pink-500" : ""}`}
          aria-label="Like"
        >
          <Heart className={liked ? "fill-current" : ""} />
        </button>
        <div className="text-xs text-center -mt-3">{(clip.likes + (liked ? 1 : 0)).toLocaleString()}</div>

        <button
          onClick={onOpenComments}
          className="rounded-full p-3 bg-white/15 hover:bg-white/25 transition"
          aria-label="Comments"
        >
          <MessageCircle />
        </button>
        <div className="text-xs text-center -mt-3">{clip.commentsCount}</div>

        <button className="rounded-full p-3 bg-white/15 hover:bg-white/25 transition" aria-label="Share">
          <Share2 />
        </button>

        <button
          onClick={() => setMuted(!muted)}
          className="rounded-full p-3 bg-white/15 hover:bg-white/25 transition"
          aria-label="Mute/Unmute"
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>

        <button onClick={togglePlay} className="rounded-full p-3 bg-white/15 hover:bg-white/25 transition" aria-label="Play/Pause">
          {playing ? <Pause /> : <Play />}
        </button>
      </div>
    </div>
  );
}

/** ---------------- Main Page ---------------- */
export default function Page() {
  const [clips, setClips] = useState<Clip[]>(DEMO);
  const [likesMap, setLikesMap] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<Comment[]>([]);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const [muted, setMuted] = useState(true);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [openFor, setOpenFor] = useState<Clip | null>(null);

  useEffect(() => {
    setLikesMap(loadJSON(LS.likes, {} as Record<string, boolean>));
    setComments(loadJSON(LS.comments, [] as Comment[]));
    setFollowing(loadJSON(LS.following, {} as Record<string, boolean>));
  }, []);
  useEffect(() => saveJSON(LS.likes, likesMap), [likesMap]);
  useEffect(() => saveJSON(LS.comments, comments), [comments]);
  useEffect(() => saveJSON(LS.following, following), [following]);

  const filtered = useMemo(() => {
    const base = tab === "following" ? clips.filter((c) => following[c.creator.id]) : clips;
    if (!query.trim()) return base;
    const q = query.toLowerCase();
    return base.filter(
      (c) =>
        c.caption.toLowerCase().includes(q) ||
        c.creator.name.toLowerCase().includes(q) ||
        c.creator.handle.toLowerCase().includes(q) ||
        (c.hashtags || []).some((h) => h.toLowerCase().includes(q)) ||
        (c.track || "").toLowerCase().includes(q)
    );
  }, [clips, query, tab, following]);

  const toggleLike = (id: string) => setLikesMap((m) => ({ ...m, [id]: !m[id] }));
  const toggleFollow = (creatorId: string) => setFollowing((m) => ({ ...m, [creatorId]: !m[creatorId] }));

  const addComment = (text: string) => {
    if (!openFor) return;
    const c: Comment = {
      id: crypto.randomUUID(),
      clipId: openFor.id,
      author: "You",
      text,
      createdAt: new Date().toISOString(),
    };
    setComments((arr) => [c, ...arr]);
    setClips((arr) => arr.map((v) => (v.id === openFor.id ? { ...v, commentsCount: v.commentsCount + 1 } : v)));
  };

  /** local upload (no backend) */
  const handleLocalUpload: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const newClip: Clip = {
      id: crypto.randomUUID(),
      src: url,
      caption: file.name,
      creator: { id: "you", name: "You", handle: "@you" },
      likes: 0,
      commentsCount: 0,
      createdAt: new Date().toISOString(),
    };
    setClips((arr) => [newClip, ...arr]);
    e.currentTarget.value = "";
  };

  return (
    <div className="h-[100svh] w-full bg-black text-white">
      {/* Top bar */}
      <div className="fixed top-0 inset-x-0 z-40 flex items-center gap-3 p-3 bg-black/60 backdrop-blur border-b border-white/10">
        <div className="font-extrabold tracking-tight text-[18px]">
          First Amendment <span className="text-white/60">Flipstream</span>
        </div>
        <div className="flex-1 relative max-w-xl mx-auto hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/60" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-full bg-white/10 pl-10 pr-4 py-2 outline-none placeholder:text-white/60"
            placeholder="Search"
          />
        </div>
        <label className="ml-auto rounded-full bg-white text-black px-3 py-2 text-sm font-medium cursor-pointer flex items-center gap-1">
          <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={handleLocalUpload} />
          <Plus className="h-4 w-4" /> Upload
        </label>
      </div>

      {/* Tabs */}
      <div className="fixed top-12 inset-x-0 z-40 flex items-center justify-center gap-6 text-sm">
        <button
          className={`pb-1 ${tab === "for-you" ? "font-semibold border-b-2 border-white" : "text-white/60"}`}
          onClick={() => setTab("for-you")}
        >
          For You
        </button>
        <button
          className={`pb-1 ${tab === "following" ? "font-semibold border-b-2 border-white" : "text-white/60"}`}
          onClick={() => setTab("following")}
        >
          Following
        </button>
      </div>

      {/* Feed */}
      <main className="snap-y snap-mandatory overflow-y-scroll h-[100svh] scroll-smooth">
        <div className="h-20" /> {/* spacer for top */}
        {filtered.map((clip) => (
          <div key={clip.id} className="relative">
            <VideoCard
              clip={clip}
              liked={!!likesMap[clip.id]}
              onLikeToggle={() => toggleLike(clip.id)}
              onOpenComments={() => setOpenFor(clip)}
              muted={muted}
              setMuted={setMuted}
            />
            {/* follow pill */}
            <div className="absolute left-4 top-20 z-30">
              <button
                onClick={() => toggleFollow(clip.creator.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium backdrop-blur border ${
                  following[clip.creator.id]
                    ? "bg-white/10 border-white/20"
                    : "bg-white text-black border-white"
                }`}
              >
                {following[clip.creator.id] ? "Following" : "Follow"}
              </button>
            </div>
          </div>
        ))}
        <div className="h-16" />
      </main>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-black/60 backdrop-blur border-t border-white/10">
        <div className="mx-auto max-w-screen-sm flex items-center justify-around py-2 text-sm">
          <button className="px-3 py-2">Home</button>
          <button className="px-3 py-2">Discover</button>
          <button className="px-3 py-2">Inbox</button>
          <button className="px-3 py-2">Profile</button>
        </div>
      </nav>

      {/* Comments */}
      <CommentsDrawer openFor={openFor} onClose={() => setOpenFor(null)} comments={comments} onAdd={addComment} />
    </div>
  );
}
