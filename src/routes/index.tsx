import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";

type Ingredient = {
  name: string;
  level: "safe" | "caution" | "warning";
  reason: string;
};

type AnalysisResult = {
  product_name: string;
  product_type: string;
  summary: string;
  overall_risk: "safe" | "caution" | "warning";
  ingredients: Ingredient[];
  warnings: string[];
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "اكتشاف — حلل مكونات منتجاتك من صورة" },
      {
        name: "description",
        content: "ارفع صورة لمنتج غذائي أو تجميلي واحصل على تحليل فوري لمكوناته مع تحذيرات واضحة.",
      },
    ],
  }),
  component: HomePage,
});

function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const [meta, b64] = result.split(",");
      const mimeMatch = meta.match(/data:(.*?);base64/);
      resolve({ data: b64, mimeType: mimeMatch?.[1] ?? file.type });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function HomePage() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  function pickFile(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setImageUrl(URL.createObjectURL(f));
    setResult(null);
    setError(null);
  }

  async function analyze() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data, mimeType } = await fileToBase64(file);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: data, mimeType }),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || "فشل التحليل");
      }
      const json = (await res.json()) as AnalysisResult;
      setResult(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setImageUrl(null);
    setFile(null);
    setResult(null);
    setError(null);
  }

  return (
    <div className="min-h-screen pb-12">
      <header className="px-5 pt-8 pb-4">
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[image:var(--gradient-hero)] shadow-[var(--shadow-glow)]">
              <LeafIcon className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">اكتشاف</h1>
              <p className="text-xs text-muted-foreground">حلّل مكونات منتجاتك بذكاء</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-5">
        {!imageUrl && (
          <section className="rounded-3xl bg-[image:var(--gradient-card)] border border-border p-6 text-center">
            <h2 className="text-xl font-bold leading-snug">
              صوّر منتجك أو ارفع صورته
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              سنحلّل قائمة المكونات ونُظهر لك ما هو آمن وما يستحق الحذر.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-secondary/60 p-5 active:scale-[0.98] transition"
              >
                <CameraIcon className="h-7 w-7 text-primary" />
                <span className="text-sm font-semibold">الكاميرا</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-secondary/60 p-5 active:scale-[0.98] transition"
              >
                <UploadIcon className="h-7 w-7 text-accent" />
                <span className="text-sm font-semibold">رفع صورة</span>
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />

            <ul className="mt-6 space-y-2 text-right text-sm text-muted-foreground">
              <li className="flex gap-2"><Dot /> صوّر ملصق المكونات بوضوح.</li>
              <li className="flex gap-2"><Dot /> ندعم المنتجات الغذائية ومستحضرات التجميل.</li>
              <li className="flex gap-2"><Dot /> النتائج تعتمد على الذكاء الاصطناعي وقد تحتاج للتحقق.</li>
            </ul>
          </section>
        )}

        {imageUrl && (
          <section className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-card">
              <img
                src={imageUrl}
                alt="صورة المنتج"
                className="aspect-[4/3] w-full object-cover"
              />
              <button
                onClick={reset}
                className="absolute top-3 left-3 rounded-full bg-background/80 backdrop-blur px-3 py-1.5 text-xs font-semibold"
              >
                تغيير الصورة
              </button>
            </div>

            {!result && (
              <button
                onClick={analyze}
                disabled={loading}
                className="w-full rounded-2xl bg-[image:var(--gradient-hero)] py-4 text-base font-bold text-primary-foreground shadow-[var(--shadow-glow)] disabled:opacity-60 transition active:scale-[0.99]"
              >
                {loading ? "جارٍ التحليل…" : "حلّل المكونات الآن"}
              </button>
            )}

            {error && (
              <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive-foreground">
                {error}
              </div>
            )}

            {loading && <SkeletonResult />}

            {result && <ResultView result={result} />}
          </section>
        )}
      </main>

      <footer className="mt-10 px-5 text-center text-xs text-muted-foreground">
        مدعوم بالذكاء الاصطناعي · النتائج لأغراض إرشادية
      </footer>
    </div>
  );
}

function ResultView({ result }: { result: AnalysisResult }) {
  const counts = result.ingredients.reduce(
    (acc, i) => ({ ...acc, [i.level]: (acc[i.level] ?? 0) + 1 }),
    {} as Record<string, number>,
  );

  return (
    <div className="space-y-4">
      <div
        className={`rounded-3xl border p-5 ${riskCardClass(result.overall_risk)}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs opacity-80">{result.product_type || "منتج"}</p>
            <h3 className="mt-1 text-xl font-bold leading-tight break-words">
              {result.product_name || "منتج غير مُعرّف"}
            </h3>
          </div>
          <RiskBadge level={result.overall_risk} large />
        </div>
        <p className="mt-3 text-sm leading-relaxed opacity-95">{result.summary}</p>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="آمن" value={counts.safe ?? 0} tone="success" />
        <Stat label="بحذر" value={counts.caution ?? 0} tone="warning" />
        <Stat label="تحذير" value={counts.warning ?? 0} tone="destructive" />
      </div>

      {result.warnings?.length > 0 && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
          <p className="mb-2 text-sm font-bold text-destructive-foreground">
            ⚠️ تحذيرات مهمة
          </p>
          <ul className="space-y-1.5 text-sm text-destructive-foreground">
            {result.warnings.map((w, i) => (
              <li key={i} className="leading-relaxed">• {w}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h4 className="mb-3 px-1 text-sm font-bold text-muted-foreground">
          المكونات ({result.ingredients.length})
        </h4>
        <ul className="space-y-2">
          {result.ingredients.map((ing, i) => (
            <li
              key={i}
              className={`rounded-2xl border p-4 ${ingredientCardClass(ing.level)}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold leading-tight">{ing.name}</p>
                <RiskBadge level={ing.level} />
              </div>
              <p className="mt-1.5 text-sm opacity-90 leading-relaxed">{ing.reason}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function riskCardClass(level: Ingredient["level"]) {
  if (level === "warning")
    return "border-destructive/50 bg-destructive/15 text-destructive-foreground";
  if (level === "caution")
    return "border-warning/50 bg-warning/15 text-warning-foreground";
  return "border-success/50 bg-success/15 text-success-foreground";
}

function ingredientCardClass(level: Ingredient["level"]) {
  if (level === "warning")
    return "border-destructive/40 bg-destructive/10";
  if (level === "caution")
    return "border-warning/40 bg-warning/10";
  return "border-border bg-card";
}

function RiskBadge({ level, large }: { level: Ingredient["level"]; large?: boolean }) {
  const label = level === "safe" ? "آمن" : level === "caution" ? "بحذر" : "تحذير";
  const cls =
    level === "warning"
      ? "bg-destructive text-destructive-foreground"
      : level === "caution"
        ? "bg-warning text-warning-foreground"
        : "bg-success text-success-foreground";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-bold ${cls} ${large ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]"}`}
    >
      {label}
    </span>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "success" | "warning" | "destructive";
}) {
  const cls =
    tone === "destructive"
      ? "border-destructive/40 bg-destructive/10 text-destructive-foreground"
      : tone === "warning"
        ? "border-warning/40 bg-warning/10 text-warning-foreground"
        : "border-success/40 bg-success/10 text-success-foreground";
  return (
    <div className={`rounded-2xl border p-3 ${cls}`}>
      <div className="text-2xl font-black">{value}</div>
      <div className="text-xs opacity-80">{label}</div>
    </div>
  );
}

function SkeletonResult() {
  return (
    <div className="space-y-3">
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
      <div className="h-16 animate-pulse rounded-2xl bg-card" />
      <div className="h-16 animate-pulse rounded-2xl bg-card" />
      <div className="h-16 animate-pulse rounded-2xl bg-card" />
    </div>
  );
}

function Dot() {
  return <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />;
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function UploadIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function LeafIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19.2 2.5c1 1.5 1 6.5-2 9-3 2.5-7 2.5-7 8" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6" />
    </svg>
  );
}
