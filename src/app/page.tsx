"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { ProductRecommendation, SessionEntry } from "@/lib/golf";
import type { ClubProfile } from "@/lib/clubs";
import { DEFAULT_CLUBS } from "@/lib/clubs";

async function fileToBase64Compressed(file: File): Promise<{ base64: string; mimeType: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please upload an image file.");
  }

  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = originalDataUrl;
  });

  const maxSize = 1600;
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process image");
  ctx.drawImage(image, 0, 0, width, height);

  const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.8);
  const base64 = compressedDataUrl.split(",")[1] || "";
  return { base64, mimeType: "image/jpeg" };
}

async function parseApiResponse(res: Response): Promise<Record<string, unknown>> {
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as Record<string, unknown>;
  }
  const text = await res.text();
  throw new Error(`Server returned non-JSON response (${res.status}). ${text.slice(0, 120)}`);
}

export default function Home() {
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [bag, setBag] = useState<ClubProfile[]>(DEFAULT_CLUBS);
  const [clubId, setClubId] = useState(DEFAULT_CLUBS[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bagSaving, setBagSaving] = useState(false);
  const [bagMessage, setBagMessage] = useState<string | null>(null);

  const latest = sessions[0];

  const weeklyChart = useMemo(() => {
    const map = new Map<string, { label: string; scoreSum: number; count: number }>();
    for (const session of sessions) {
      const d = new Date(session.createdAt);
      const day = d.getDay() || 7;
      d.setDate(d.getDate() + 4 - day);
      const yearStart = new Date(d.getFullYear(), 0, 1);
      const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
      const key = `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
      const prev = map.get(key) ?? { label: key, scoreSum: 0, count: 0 };
      prev.scoreSum += session.analysis.score;
      prev.count += 1;
      map.set(key, prev);
    }
    return [...map.values()]
      .map((x) => ({ label: x.label, avg: x.scoreSum / x.count }))
      .slice(-8);
  }, [sessions]);

  const monthlyChart = useMemo(() => {
    const map = new Map<string, { label: string; scoreSum: number; count: number }>();
    for (const session of sessions) {
      const d = new Date(session.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const prev = map.get(key) ?? { label: key, scoreSum: 0, count: 0 };
      prev.scoreSum += session.analysis.score;
      prev.count += 1;
      map.set(key, prev);
    }
    return [...map.values()]
      .map((x) => ({ label: x.label, avg: x.scoreSum / x.count }))
      .slice(-6);
  }, [sessions]);

  const trendText = useMemo(() => {
    if (sessions.length < 2) return "Add more dated sessions to see trend intelligence.";
    const scores = sessions.slice(0, 5).map((s) => s.analysis.score);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return `Last ${scores.length} sessions average: ${avg.toFixed(1)}/100`;
  }, [sessions]);

  async function loadSessions() {
    const res = await fetch("/api/sessions");
    const data = await res.json();
    setSessions(data.sessions || []);
  }

  useEffect(() => {
    void (async () => {
      await loadSessions();
      const res = await fetch("/api/bag");
      const data = await res.json();
      const loaded = (data.bag as ClubProfile[]) || DEFAULT_CLUBS;
      setBag(loaded);
      setClubId((prev) => (loaded.some((club) => club.id === prev) ? prev : (loaded[0]?.id ?? "")));
    })();
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Please upload a screenshot of your Full Swing stats.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { base64: imageBase64, mimeType } = await fileToBase64Compressed(file);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clubId, imageBase64, mimeType }),
      });
      const data = await parseApiResponse(res);
      if (!res.ok) throw new Error((data.error as string) || "Analysis failed");
      const entry = data.entry as SessionEntry;
      setSessions((prev) => [entry, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  function normalizedProducts(items: SessionEntry["analysis"]["productRecommendations"]): ProductRecommendation[] {
    return items.map((item) => {
      if (typeof item === "string") {
        return { brand: "General", product: item, reason: "Legacy recommendation.", category: "Other" };
      }
      return item;
    });
  }

  function updateBagRow(index: number, patch: Partial<ClubProfile>) {
    setBag((prev) => prev.map((club, i) => (i === index ? { ...club, ...patch } : club)));
    setBagMessage(null);
  }

  async function saveBagChanges() {
    setBagSaving(true);
    setBagMessage(null);
    try {
      const res = await fetch("/api/bag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bag }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save bag");
      setBag(data.bag);
      setBagMessage("Bag saved.");
    } catch (err) {
      setBagMessage(err instanceof Error ? err.message : "Failed to save bag");
    } finally {
      setBagSaving(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <section className="rounded-2xl border p-6">
        <h1 className="text-3xl font-bold">AI Golf Coach (Full Swing Pro 2.0)</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Upload your simulator stat screenshot and get in-depth analysis, improvement tips, and product recommendations.
          Every session is saved with date so your coaching gets smarter over time.
        </p>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <form onSubmit={onSubmit} className="rounded-2xl border p-6">
          <h2 className="text-xl font-semibold">Analyze New Shot</h2>
          <label className="mt-4 block text-sm font-medium">Club</label>
          <select
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="mt-1 w-full rounded-lg border px-3 py-2"
          >
            {bag.map((club) => (
              <option key={club.id} value={club.id}>
                {club.name}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-zinc-500">
            Shaft: {bag.find((club) => club.id === clubId)?.shaft ?? "Unknown"}
          </p>

          <label className="mt-4 block text-sm font-medium">Stats Screenshot</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 w-full rounded-lg border px-3 py-2"
          />

          <button
            disabled={loading}
            type="submit"
            className="mt-5 rounded-lg bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {loading ? "Analyzing..." : "Analyze Shot"}
          </button>
          {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
        </form>

        <div className="rounded-2xl border p-6">
          <h2 className="text-xl font-semibold">Progress Intelligence</h2>
          <p className="mt-3 text-sm">{trendText}</p>
          <div className="mt-4 grid gap-4">
            <div>
              <p className="text-sm font-medium">Weekly Trend (last 8 weeks)</p>
              <div className="mt-2 flex items-end gap-2">
                {weeklyChart.length === 0 ? <p className="text-xs text-zinc-500">No weekly data yet.</p> : null}
                {weeklyChart.map((point) => (
                  <div key={point.label} className="flex flex-col items-center gap-1">
                    <div
                      className="w-7 rounded-t bg-zinc-800 dark:bg-zinc-200"
                      style={{ height: `${Math.max(8, (point.avg / 100) * 120)}px` }}
                      title={`${point.label}: ${point.avg.toFixed(1)}`}
                    />
                    <span className="text-[10px] text-zinc-500">{point.label.slice(5)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium">Monthly Trend (last 6 months)</p>
              <div className="mt-2 flex items-end gap-2">
                {monthlyChart.length === 0 ? <p className="text-xs text-zinc-500">No monthly data yet.</p> : null}
                {monthlyChart.map((point) => (
                  <div key={point.label} className="flex flex-col items-center gap-1">
                    <div
                      className="w-9 rounded-t bg-emerald-600"
                      style={{ height: `${Math.max(8, (point.avg / 100) * 120)}px` }}
                      title={`${point.label}: ${point.avg.toFixed(1)}`}
                    />
                    <span className="text-[10px] text-zinc-500">{point.label.slice(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Tip: Set `OPENAI_API_KEY` in `.env.local` so screenshot metric extraction works.
          </p>
        </div>
      </section>

      {latest ? (
        <section className="rounded-2xl border p-6">
          <h2 className="text-xl font-semibold">Latest Analysis ({new Date(latest.createdAt).toLocaleString()})</h2>
          <p className="mt-2 text-sm">
            Score: <span className="font-semibold">{latest.analysis.score}/100</span>
          </p>
          <p className="mt-1 text-sm">
            Shaft Profile: <span className="font-semibold">{latest.shaftProfile ?? "N/A"}</span>
          </p>
          <p className="mt-1 text-sm">
            Miss Pattern: <span className="font-semibold">{latest.analysis.missPattern ?? "Not enough data yet"}</span>
          </p>
          <p className="mt-2">{latest.analysis.summary}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-semibold">Strengths</h3>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {latest.analysis.strengths.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Improvements</h3>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {latest.analysis.improvements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Drills</h3>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {latest.analysis.drills.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Product Recommendations</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {normalizedProducts(latest.analysis.productRecommendations).map((item) => (
                  <li key={`${item.brand}-${item.product}`} className="rounded-lg border p-2">
                    <p className="font-medium">
                      {item.brand} - {item.product}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {item.category}: {item.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border p-6">
        <h2 className="text-xl font-semibold">My Bag Editor</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Edit club names, type, and shaft details. Analysis will use these saved settings.
        </p>
        <div className="mt-4 space-y-3">
          {bag.map((club, idx) => (
            <div key={club.id} className="grid gap-2 rounded-lg border p-3 md:grid-cols-4">
              <input
                className="rounded border px-2 py-1 text-sm"
                value={club.name}
                onChange={(e) => updateBagRow(idx, { name: e.target.value })}
              />
              <input
                className="rounded border px-2 py-1 text-sm"
                value={club.shaft}
                onChange={(e) => updateBagRow(idx, { shaft: e.target.value })}
              />
              <select
                className="rounded border px-2 py-1 text-sm"
                value={club.family}
                onChange={(e) =>
                  updateBagRow(idx, { family: e.target.value as ClubProfile["family"] })
                }
              >
                <option value="driver">driver</option>
                <option value="hybrid">hybrid</option>
                <option value="iron">iron</option>
                <option value="wedge">wedge</option>
              </select>
              <div className="rounded border bg-zinc-50 px-2 py-1 text-xs text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                id: {club.id}
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={saveBagChanges}
          disabled={bagSaving}
          className="mt-4 rounded-lg bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {bagSaving ? "Saving..." : "Save Bag"}
        </button>
        {bagMessage ? <p className="mt-2 text-sm">{bagMessage}</p> : null}
      </section>

      <section className="rounded-2xl border p-6">
        <h2 className="text-xl font-semibold">Session History</h2>
        <div className="mt-3 space-y-2 text-sm">
          {sessions.length === 0 ? <p>No sessions yet.</p> : null}
          {sessions.map((session) => (
            <p key={session.id}>
              {new Date(session.createdAt).toLocaleString()} - {session.shotType} - {session.analysis.score}/100 -{" "}
              {session.shaftProfile ?? "No shaft profile"}
            </p>
          ))}
        </div>
      </section>
    </main>
  );
}
