"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type Role = "user" | "assistant";

export type ChatTurn = { role: Role; content: string };

const defaultApiBase = "http://127.0.0.1:8000";

/** Value baked in at `next build` (GitHub variable `NEXT_PUBLIC_API_URL` in CI). */
function publicApiUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/$/, "");
}

function isPublicApiConfigured(): boolean {
  return publicApiUrl().length > 0;
}

function apiBase(): string {
  const configured = publicApiUrl();
  return configured.length > 0 ? configured : defaultApiBase;
}

function TypingIndicator() {
  return (
    <div
      className="mr-auto flex items-center gap-3 rounded-2xl border border-[#d8ece8] bg-white px-4 py-3 shadow-sm"
      role="status"
      aria-label="Assistant is typing"
    >
      <span className="text-xs font-semibold uppercase tracking-wider text-[#6d8a8f]">
        Assistant
      </span>
      <span className="flex gap-1.5 motion-reduce:opacity-70" aria-hidden>
        <span
          className="h-2 w-2 rounded-full bg-[#0f766e] motion-safe:animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="h-2 w-2 rounded-full bg-[#0f766e] motion-safe:animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="h-2 w-2 rounded-full bg-[#0f766e] motion-safe:animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </span>
    </div>
  );
}

function ConfigSkeleton() {
  return (
    <div className="space-y-4 p-1" aria-hidden>
      <div className="mx-auto h-8 w-48 animate-pulse rounded-lg bg-[#d8ece8]/80" />
      <div className="mx-auto h-4 w-72 max-w-full animate-pulse rounded bg-[#d8ece8]/60" />
      <div className="space-y-3 pt-2">
        <div className="ml-8 h-14 animate-pulse rounded-2xl bg-white/80" />
        <div className="mr-10 h-20 animate-pulse rounded-2xl bg-white/60" />
        <div className="ml-6 h-16 animate-pulse rounded-2xl bg-white/70" />
      </div>
    </div>
  );
}

export function CareerChat() {
  const [title, setTitle] = useState("Career Chat");
  const [examples, setExamples] = useState<string[]>([]);
  const [ready, setReady] = useState<boolean | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);

  useLayoutEffect(() => {
    scrollToBottom(messages.length <= 1 ? "auto" : "smooth");
  }, [messages, loading, scrollToBottom]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setConfigLoading(true);
      try {
        const res = await fetch(`${apiBase()}/api/config`);
        if (!res.ok) throw new Error(`Config request failed (${res.status})`);
        const data = (await res.json()) as {
          title: string;
          examples: string[];
          ready: boolean;
          initial_messages: ChatTurn[];
        };
        if (cancelled) return;
        setTitle(data.title);
        setExamples(data.examples);
        setReady(data.ready);
        setMessages(data.initial_messages);
        setError(null);
      } catch {
        if (!cancelled) {
          setMessages([]);
          if (!isPublicApiConfigured()) {
            setReady(null);
            setError(
              "This build has no API URL. For CloudFront/GitHub Actions: set the repository variable NEXT_PUBLIC_API_URL to your App Runner HTTPS origin (no trailing slash), then redeploy the frontend workflow. For local dev: use frontend/.env.local.",
            );
          } else {
            setReady(false);
            setError(
              `Could not reach the API at ${publicApiUrl()}. Confirm the App Runner service is up, CORS allows this site origin, and the URL is correct.`,
            );
          }
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || loading || ready === false) return;
    setError(null);
    const nextMessages: ChatTurn[] = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch(`${apiBase()}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      if (res.status === 503) {
        const body = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(body?.detail ?? "Assistant is not configured.");
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
        const detail =
          typeof body?.detail === "string"
            ? body.detail
            : Array.isArray(body?.detail)
              ? (body?.detail as { msg?: string }[]).map((d) => d.msg).filter(Boolean).join(" ")
              : `Request failed (${res.status})`;
        throw new Error(detail || `Request failed (${res.status})`);
      }
      const data = (await res.json()) as { reply: string };
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setMessages((prev) => prev.slice(0, -1));
      setInput(text);
      requestAnimationFrame(() => textareaRef.current?.focus());
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, ready]);

  const reset = useCallback(() => {
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/config`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          initial_messages: ChatTurn[];
          ready: boolean;
          title: string;
        };
        setMessages(data.initial_messages);
        setReady(data.ready);
        setTitle(data.title);
      } catch {
        setMessages([]);
      }
    })();
  }, []);

  const applyExample = useCallback((q: string) => {
    setInput(q);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(q.length, q.length);
    });
  }, []);

  const notReadyBanner =
    ready === false && !configLoading ? (
      <div
        className="rounded-2xl border border-amber-200/90 bg-amber-50/95 px-4 py-3 text-sm text-amber-950 shadow-sm backdrop-blur-sm"
        role="status"
      >
        <p className="font-medium text-amber-950">Assistant offline</p>
        <p className="mt-1 text-amber-900/90">
          Add{" "}
          <code className="rounded-md bg-amber-100/90 px-1.5 py-0.5 font-mono text-xs">
            OPENAI_API_KEY
          </code>{" "}
          and resume files under{" "}
          <code className="rounded-md bg-amber-100/90 px-1.5 py-0.5 font-mono text-xs">assets/</code>,
          then restart the API.
        </p>
      </div>
    ) : null;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-10">
      <header className="text-center">
        {configLoading ? (
          <div className="mx-auto mb-2 h-9 w-56 animate-pulse rounded-lg bg-[#c5ddd8]/90" aria-hidden />
        ) : (
          <h1 className="text-balance text-3xl font-bold tracking-tight text-[#12343a] sm:text-[2rem]">
            {title}
          </h1>
        )}
        <p className="mx-auto mt-2 max-w-md text-pretty text-[0.95rem] leading-relaxed text-[#4b686d]">
          Ask about skills, projects, experience, or how this profile fits a role you have in mind.
        </p>
        {configLoading ? (
          <p className="mt-3 text-sm font-medium text-[#0f766e]" aria-live="polite">
            Connecting to assistant…
          </p>
        ) : ready ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#2d7a72]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0f766e] opacity-40 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0f766e]" />
            </span>
            Ready
          </p>
        ) : null}
      </header>

      <div className="space-y-3" aria-live="polite" aria-relevant="additions text">
        {error ? (
          <div
            className="flex flex-col gap-3 rounded-2xl border border-red-200/90 bg-red-50/95 px-4 py-3 text-sm text-red-950 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <p className="min-w-0 flex-1 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 rounded-full border border-red-300/80 bg-white px-4 py-2 text-xs font-semibold text-red-900 transition hover:bg-red-50"
            >
              Dismiss
            </button>
          </div>
        ) : null}
        {notReadyBanner}
      </div>

      <div className="overflow-hidden rounded-[22px] border border-[#c8e4df] bg-white shadow-[0_20px_48px_rgba(15,118,110,0.1)] ring-1 ring-black/[0.03]">
        <div className="border-b border-[#e2f0ed] bg-gradient-to-r from-[#f0faf8] via-white to-[#f6fdfc] px-4 py-3 sm:px-5">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.12em] text-[#5c7d82]">
            Conversation
          </p>
        </div>

        <div className="max-h-[min(420px,52dvh)] min-h-[200px] overflow-y-auto overscroll-y-contain bg-[#eef8f6] px-3 py-4 sm:max-h-[min(480px,58dvh)] sm:px-4">
          {configLoading ? (
            <ConfigSkeleton />
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((m, i) => {
                const isUser = m.role === "user";
                return (
                  <div
                    key={`${i}-${m.role}-${m.content.slice(0, 24)}`}
                    className={`flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}
                  >
                    <span className="px-1 text-[0.7rem] font-semibold uppercase tracking-wider text-[#6d8a8f]">
                      {isUser ? "You" : "Assistant"}
                    </span>
                    <div
                      className={
                        isUser
                          ? "max-w-[min(100%,28rem)] rounded-2xl rounded-tr-md border border-teal-800/12 bg-[#dff7f2] px-4 py-3 text-[#12343a] shadow-sm"
                          : "max-w-[min(100%,28rem)] rounded-2xl rounded-tl-md border border-[#d0e8e3] bg-white px-4 py-3 text-[#12343a] shadow-sm"
                      }
                    >
                      <p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">{m.content}</p>
                    </div>
                  </div>
                );
              })}
              {loading ? <TypingIndicator /> : null}
              <div ref={bottomRef} className="h-px w-full shrink-0" aria-hidden />
            </div>
          )}
        </div>

        <div className="border-t border-[#d8ece8] bg-white p-4 sm:p-5">
          <label
            htmlFor="question"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#5c7d82]"
          >
            Your question
          </label>
          <textarea
            ref={textareaRef}
            id="question"
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            disabled={loading || ready === false || configLoading}
            placeholder="e.g. What kind of problems do they enjoy solving?"
            className="mb-2 w-full resize-y rounded-2xl border border-[#c8e0db] bg-[#fafefd] px-4 py-3 text-[0.95rem] text-[#12343a] shadow-inner outline-none transition placeholder:text-[#7a969b] focus:border-[#0f766e] focus:bg-white focus:ring-[3px] focus:ring-[#0f766e]/18 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[0.72rem] text-[#6d8a8f]">
            <span>
              <kbd className="rounded border border-[#d8ece8] bg-[#f4faf9] px-1.5 py-0.5 font-mono text-[0.68rem] text-[#4b686d]">
                Enter
              </kbd>{" "}
              send ·{" "}
              <kbd className="rounded border border-[#d8ece8] bg-[#f4faf9] px-1.5 py-0.5 font-mono text-[0.68rem] text-[#4b686d]">
                Shift+Enter
              </kbd>{" "}
              new line
            </span>
            <span className={input.length > 2800 ? "font-medium text-amber-800" : ""}>
              {input.length > 0 ? `${input.length.toLocaleString()} characters` : ""}
            </span>
          </div>
          <div className="flex flex-wrap items-stretch gap-2 sm:items-center">
            <button
              type="button"
              onClick={() => void send()}
              disabled={loading || ready === false || configLoading || !input.trim()}
              className="min-h-12 min-w-[7.5rem] flex-1 rounded-full bg-[#0f766e] px-6 text-sm font-semibold text-white shadow-md shadow-teal-900/15 transition hover:bg-[#0d6a63] hover:shadow-lg hover:shadow-teal-900/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 sm:flex-none"
            >
              {loading ? "Sending…" : "Send"}
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={loading || configLoading}
              className="min-h-12 rounded-full border border-[#c8e0db] bg-white px-5 text-sm font-semibold text-[#3d5c62] transition hover:border-[#0f766e]/35 hover:bg-[#f6fdfc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e]/40 disabled:opacity-45"
            >
              Reset chat
            </button>
          </div>
        </div>

        {examples.length > 0 && !configLoading ? (
          <div className="border-t border-[#e8f4f1] bg-[#fafefd] px-4 pb-5 pt-3 sm:px-5">
            <p className="mb-3 px-0.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-[#6d8a8f]">
              Try asking
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {examples.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading || ready === false}
                  onClick={() => applyExample(q)}
                  className="text-left text-[0.84rem] font-medium leading-snug text-[#0f5c56] transition sm:max-w-[48%] sm:flex-1 sm:min-w-[200px]"
                >
                  <span className="block rounded-xl border border-teal-800/10 bg-white px-3.5 py-2.5 shadow-sm ring-0 transition hover:border-[#0f766e]/25 hover:bg-[#f0faf8] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-45">
                    {q}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
