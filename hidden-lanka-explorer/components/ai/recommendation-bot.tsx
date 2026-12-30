"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sparkles,
  X,
  ArrowUp,
  RotateCcw,
  MapPin,
  Star,
  Bookmark,
  BookmarkCheck,
  ArrowUpRight,
  ChevronDown,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useTrip } from "@/lib/trip-context";
import type {
  ConversationTurn,
  PlaceRecommendation,
  RecommendationResponse,
} from "@/lib/ai/knowledge-base";

type Message = {
  id: string;
  sender: "user" | "ai";
  text: string;
  places?: PlaceRecommendation[];
  timestamp: string;
};

const FONT_STACK =
  'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const now = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlaceRecommendation(value: unknown): value is PlaceRecommendation {
  if (!isRecord(value)) return false;

  const nullableString = (item: unknown) => item === null || typeof item === "string";
  const nullableNumber = (item: unknown) =>
    item === null || (typeof item === "number" && Number.isFinite(item));

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.slug === "string" &&
    nullableString(value.category) &&
    nullableString(value.district) &&
    nullableString(value.description) &&
    nullableString(value.image) &&
    nullableNumber(value.rating) &&
    nullableNumber(value.reviews) &&
    nullableString(value.difficulty) &&
    nullableString(value.season) &&
    nullableString(value.safetyTips) &&
    Array.isArray(value.activities) &&
    value.activities.every((activity) => typeof activity === "string") &&
    nullableString(value.insiderTip)
  );
}

function isRecommendationResponse(value: unknown): value is RecommendationResponse {
  return (
    isRecord(value) &&
    typeof value.reply === "string" &&
    Array.isArray(value.recommendedDestinationIds) &&
    value.recommendedDestinationIds.every((id) => typeof id === "string") &&
    Array.isArray(value.places) &&
    value.places.every(isPlaceRecommendation)
  );
}

const SUGGESTED_PROMPTS = [
  { icon: "🌊", label: "Quiet hidden beaches", sub: "with gentle waves" },
  { icon: "💧", label: "Secret waterfalls", sub: "with natural swimming pools" },
  { icon: "🥾", label: "Offbeat day hikes", sub: "in the Central Highlands" },
  { icon: "🛕", label: "Ancient sacred ruins", sub: "deep in the forest" },
  { icon: "🐘", label: "Spot wildlife", sub: "without crowded jeeps" },
];

/* Small gradient avatar used for every AI message */
function AiAvatar({ size = 28 }: { size?: number }) {
  return (
    <div
      aria-hidden
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-700 text-white shadow-sm"
    >
      <Sparkles size={size * 0.5} />
    </div>
  );
}

function PlaceCard({
  place,
  inTrip,
  onToggle,
  expanded = false,
}: {
  place: PlaceRecommendation;
  inTrip: boolean;
  onToggle?: () => void;
  expanded?: boolean;
}) {
  return (
    <article
      className={`${expanded ? "w-full" : "w-[240px] shrink-0"} snap-start overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md`}
    >
      <div className="relative h-32 w-full bg-zinc-100">
        {place.image ? (
          <Image
            src={place.image}
            alt={place.name}
            fill
            unoptimized
            sizes="240px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-400">
            <MapPin size={28} aria-hidden />
          </div>
        )}

        {place.category && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-zinc-800 backdrop-blur">
            {place.category}
          </span>
        )}

        {place.rating !== null && (
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-zinc-800 backdrop-blur">
            <Star size={12} className="fill-amber-400 text-amber-400" />
            {place.rating.toFixed(1)}
            {place.reviews !== null && place.reviews > 0 && (
              <span className="font-normal text-zinc-500">({place.reviews})</span>
            )}
          </span>
        )}
      </div>

      <div className="space-y-2.5 p-3.5">
        <div>
          <h4 className="text-[15px] font-semibold leading-snug text-zinc-900">
            {place.name}
          </h4>
          {place.district && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
              <MapPin size={12} aria-hidden />
              {place.district}
            </p>
          )}
        </div>

        {place.description && (
          <p className="line-clamp-3 text-[13px] leading-relaxed text-zinc-600">
            {place.description}
          </p>
        )}

        {(place.difficulty || place.season) && (
          <div className="flex flex-wrap gap-1.5">
            {place.difficulty && (
              <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs text-zinc-700">
                {place.difficulty}
              </span>
            )}
            {place.season && (
              <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs text-zinc-700">
                Best: {place.season}
              </span>
            )}
          </div>
        )}

        {place.matchReason && (
          <p className="rounded-lg bg-teal-50 px-2.5 py-2 text-xs leading-relaxed text-teal-900">
            {place.matchReason}
          </p>
        )}

        {(place.safetyTips || place.insiderTip) && (
          <details className="group text-xs text-zinc-600">
            <summary className="flex cursor-pointer list-none items-center gap-1 font-medium text-zinc-700 hover:text-zinc-900 [&::-webkit-details-marker]:hidden">
              Tips &amp; safety
              <ChevronDown
                size={14}
                className="transition group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="mt-2 space-y-2 leading-relaxed">
              {place.insiderTip && (
                <p>
                  <span className="font-semibold text-zinc-800">Local tip:</span>{" "}
                  {place.insiderTip}
                </p>
              )}
              {place.safetyTips && (
                <p>
                  <span className="font-semibold text-zinc-800">Safety:</span>{" "}
                  {place.safetyTips}
                </p>
              )}
            </div>
          </details>
        )}

        <div className="flex items-center gap-2 pt-1">
          <Link
            href={`/places/${encodeURIComponent(place.slug)}`}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-zinc-200 px-3 py-2 text-[15px] font-medium text-zinc-800 transition hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
          >
            View place
            <ArrowUpRight size={14} aria-hidden />
          </Link>

          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              aria-pressed={inTrip}
              aria-label={inTrip ? `Remove ${place.name} from trip` : `Save ${place.name} to trip`}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 ${
                inTrip
                  ? "bg-teal-600 text-white hover:bg-teal-700"
                  : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
              }`}
            >
              {inTrip ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function RecommendationBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Hook into trip context for saving places
  const tripContext = useTrip();

  // Initial welcome message
  useEffect(() => {
    setMessages([
      {
        id: "welcome",
        sender: "ai",
        text: "Ayubowan! 🙏 I'm your CeylonTrail AI Guide, specialized in discovering Sri Lanka's untold places, secluded waterfalls, secret beaches, and mountain trails.\n\nTell me your travel style, region, or who you're traveling with - or pick a suggestion below.",
        timestamp: now(),
      },
    ]);

    const handleOpen = () => setIsOpen(true);
    window.addEventListener("open-ai-bot", handleOpen);
    return () => window.removeEventListener("open-ai-bot", handleOpen);
  }, []);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isLoading]);

  useEffect(() => {
    if (!isExpanded) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsExpanded(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isExpanded]);

  // Auto-grow the composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input, isOpen]);

  const handleSend = async (userPrompt?: string) => {
    const textToSend = (userPrompt || input).trim();
    if (!textToSend || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const history: ConversationTurn[] = messages
        .filter(
          (message) =>
            !message.id.startsWith("welcome") &&
            !message.id.startsWith("ai-err-")
        )
        .slice(-8)
        .map((message): ConversationTurn => ({
          role: message.sender === "ai" ? "assistant" : "user",
          content: message.text,
        }));

      const res = await fetch("/api/ai/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend, history }),
      });

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new Error("The recommendation service returned an invalid response.");
      }

      if (res.ok && isRecommendationResponse(data)) {
        const recommendedIds = new Set(data.recommendedDestinationIds);
        const aiMessage: Message = {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: data.reply,
          places: data.places.filter((place) => recommendedIds.has(place.id)),
          timestamp: now(),
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        const errorMessage =
          isRecord(data) && typeof data.error === "string"
            ? data.error
            : "The recommendation service returned an invalid response.";
        throw new Error(errorMessage);
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: "ai",
          text:
            error instanceof Error
              ? error.message
              : "The recommendation service is temporarily unavailable. Please try again.",
          timestamp: now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([
      {
        id: "welcome-reset",
        sender: "ai",
        text: "Ayubowan! 🙏 Chat reset. Where in Sri Lanka would you like to explore next?",
        timestamp: now(),
      },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = input.trim().length > 0 && !isLoading;

  return (
    <>
      {/* ========================================================
          FLOATING LAUNCHER
      ======================================================== */}
      {!isOpen && (
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Travel Guide"
          title="Ask CeylonTrail AI Guide"
          style={{ fontFamily: FONT_STACK }}
          className="fixed bottom-6 left-6 z-[9990] flex cursor-pointer items-center gap-2.5 rounded-full bg-zinc-900 py-3 pl-3 pr-5 text-white shadow-[0_8px_30px_rgba(0,0,0,0.25)] transition duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 active:scale-95"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-emerald-600">
            <Sparkles size={16} aria-hidden />
          </span>
          <span className="text-[15px] font-medium">Ask AI Guide</span>
        </button>
      )}

      {/* ========================================================
          CHAT PANEL
      ======================================================== */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="CeylonTrail AI Guide"
          style={{ fontFamily: FONT_STACK }}
          className={`fixed z-[9995] flex flex-col overflow-hidden border border-zinc-200 bg-white text-zinc-900 shadow-[0_24px_80px_rgba(0,0,0,0.22)] transition-[inset,width,height,border-radius] duration-200 ${
            isExpanded
              ? "inset-3 h-[calc(100dvh-24px)] w-auto rounded-2xl sm:inset-6 sm:h-[calc(100dvh-48px)]"
              : "inset-x-3 bottom-3 h-[680px] max-h-[90vh] w-auto rounded-3xl sm:inset-auto sm:bottom-6 sm:left-6 sm:w-[440px]"
          }`}
        >
          {/* Header */}
          <header className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <AiAvatar size={36} />
              <div className="leading-tight">
                <h3 className="text-[15px] font-semibold text-zinc-900">CeylonTRAIL AI Guide</h3>
                <p className="text-base text-zinc-500">Hidden Sri Lanka explorer</p>
              </div>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setIsExpanded((expanded) => !expanded)}
                title={isExpanded ? "Restore AI Guide" : "Maximize AI Guide"}
                aria-label={isExpanded ? "Restore AI Guide" : "Maximize AI Guide"}
                aria-pressed={isExpanded}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                {isExpanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
              <button
                type="button"
                onClick={resetChat}
                title="New chat"
                aria-label="Start a new chat"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <RotateCcw size={17} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setIsOpen(false);
                }}
                aria-label="Close AI Guide"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
              >
                <X size={19} />
              </button>
            </div>
          </header>

          {/* Messages */}
          <div
            role="log"
            aria-live="polite"
            className="flex-1 space-y-6 overflow-y-auto px-4 pb-4 pt-2"
          >
            {messages.map((msg) =>
              msg.sender === "user" ? (
                /* User message: soft right-aligned bubble */
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-line rounded-3xl rounded-br-lg bg-zinc-100 px-4 py-2.5 text-[15px] leading-relaxed text-zinc-900">
                    {msg.text}
                  </div>
                </div>
              ) : (
                /* AI message: avatar + plain text, no bubble */
                <div key={msg.id} className="flex items-start gap-3">
                  <AiAvatar />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="whitespace-pre-line text-[15px] leading-relaxed text-zinc-800">
                      {msg.text}
                    </div>

                    {msg.places && msg.places.length > 0 && (
                      <div className="-mr-4 mt-4">
                        <div
                          className={
                            isExpanded
                              ? "grid grid-cols-1 gap-3 pb-2 pr-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
                              : "flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pr-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          }
                        >
                          {msg.places.map((place) => (
                            <PlaceCard
                              key={place.id}
                              place={place}
                              expanded={isExpanded}
                              inTrip={tripContext?.isPlaceInTrip(place.id) || false}
                              onToggle={
                                tripContext ? () => tripContext.toggleTrip(place.id) : undefined
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex items-center gap-3" aria-label="Lanka AI is thinking">
                <AiAvatar />
                <div className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-4 py-3">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400" />
                </div>
              </div>
            )}

            {/* Suggestions (shown only at the start of a chat) */}
            {messages.length <= 1 && !isLoading && (
              <div className="grid grid-cols-1 gap-2 pl-10 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt.label}
                    type="button"
                    onClick={() => handleSend(`${prompt.label} ${prompt.sub}`)}
                    className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-zinc-200 bg-white p-3 text-left transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
                  >
                    <span className="text-lg leading-none" aria-hidden>
                      {prompt.icon}
                    </span>
                    <span className="text-[13px] leading-snug">
                      <span className="block font-medium text-zinc-900">{prompt.label}</span>
                      <span className="block text-zinc-500">{prompt.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="px-3 pb-3 pt-1"
          >
            <div className="flex items-end gap-2 rounded-3xl border border-zinc-200 bg-zinc-50 py-2 pl-4 pr-2 shadow-sm transition focus-within:border-teal-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-600/10">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={1000}
                placeholder="Ask about places, trips, hidden gems..."
                aria-label="Message Lanka AI Guide"
                style={{ fontFamily: FONT_STACK }}
                className="max-h-32 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-400 disabled:opacity-60"
                disabled={isLoading}
              />

              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send message"
                className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 active:scale-95 disabled:cursor-not-allowed ${
                  canSend
                    ? "bg-teal-600 text-white hover:bg-teal-700"
                    : "bg-zinc-200 text-zinc-400"
                }`}
              >
                <ArrowUp size={18} strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-2 text-center text-[15px] text-zinc-800">
              AI can make mistakes. Check details before you travel.
            </p>
          </form>
        </div>
      )}
    </>
  );
}