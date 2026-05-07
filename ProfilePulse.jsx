import { useState, useRef, useEffect } from "react";

// ─── PALETTE & CONSTANTS ────────────────────────────────────────────────────
const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-4-20250514";

// ─── HELPERS ────────────────────────────────────────────────────────────────
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

async function callClaude(systemPrompt, userContent) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userContent }],
    }),
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const data = await res.json();
  const text = data.content.map((b) => b.text || "").join("\n");
  return text;
}

function parseJSON(text) {
  try {
    const clean = text.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
  } catch {
    return null;
  }
}

// ─── CIRCULAR SCORE ─────────────────────────────────────────────────────────
function CircularScore({ score, max = 100, size = 80, label, color }) {
  const r = size * 0.38;
  const circ = 2 * Math.PI * r;
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setAnimated(score), 100);
    return () => clearTimeout(t);
  }, [score]);

  const offset = circ - (animated / max) * circ;
  const c = color || (score >= 70 ? "#4ade80" : score >= 40 ? "#fbbf24" : "#f87171");

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1e1b2e" strokeWidth={size * 0.1} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={c}
          strokeWidth={size * 0.1}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)" }}
        />
        <text x={size / 2} y={size / 2 + 1} textAnchor="middle" dominantBaseline="central" fill="#f1f0ff" fontSize={size * 0.22} fontFamily="'Syne', sans-serif" fontWeight="700">
          {Math.round(animated)}
        </text>
      </svg>
      {label && <span className="text-xs text-purple-300 font-medium text-center leading-tight">{label}</span>}
    </div>
  );
}

// ─── SEMAPHORE BADGE ─────────────────────────────────────────────────────────
function Badge({ value, max = 10 }) {
  const pct = max === 100 ? value : (value / max) * 100;
  const cls = pct >= 70 ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : pct >= 40 ? "bg-amber-500/20 text-amber-400 border-amber-500/30" : "bg-rose-500/20 text-rose-400 border-rose-500/30";
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-bold", cls)}>
      {value}/{max}
    </span>
  );
}

// ─── SPINNER ─────────────────────────────────────────────────────────────────
function Spinner({ label = "Analizando con IA…" }) {
  return (
    <div className="flex flex-col items-center gap-4 py-12">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 rounded-full border-4 border-purple-500/20" />
        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-fuchsia-500 animate-spin" />
        <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-violet-400 animate-spin" style={{ animationDuration: "0.8s", animationDirection: "reverse" }} />
      </div>
      <p className="text-purple-300 text-sm animate-pulse">{label}</p>
    </div>
  );
}

// ─── CARD ────────────────────────────────────────────────────────────────────
function Card({ children, className }) {
  return (
    <div className={cn("rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm p-5", className)}>
      {children}
    </div>
  );
}

// ─── SECTION NAV ─────────────────────────────────────────────────────────────
const SECTIONS = [
  { id: "audit", label: "Auditor de Perfil", icon: "✦", short: "Auditor" },
  { id: "video", label: "Análisis de Video", icon: "▶", short: "Video" },
  { id: "script", label: "Generador de Guiones", icon: "✎", short: "Guiones" },
];

// ─── IMAGE FILE INPUT ─────────────────────────────────────────────────────────
function ImageInput({ label, onChange, value }) {
  const ref = useRef();
  return (
    <div>
      <label className="block text-sm text-purple-300 mb-1">{label}</label>
      {value ? (
        <div className="relative inline-block">
          <img src={value} alt="preview" className="h-20 w-20 rounded-xl object-cover border border-purple-500/40" />
          <button onClick={() => onChange(null)} className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">×</button>
        </div>
      ) : (
        <div
          onClick={() => ref.current.click()}
          className="border-2 border-dashed border-purple-500/40 rounded-xl h-20 flex items-center justify-center cursor-pointer hover:border-fuchsia-500/60 transition-colors text-purple-400 text-sm"
        >
          + subir imagen
          <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = ev => onChange(ev.target.result);
            reader.readAsDataURL(file);
          }} />
        </div>
      )}
    </div>
  );
}

// ─── SECTION 1: PROFILE AUDITOR ──────────────────────────────────────────────
function ProfileAuditor() {
  const [form, setForm] = useState({ username: "", bio: "", niche: "", pfp: null, posts: [] });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const postsRef = useRef();

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handlePostUpload = (e) => {
    const files = Array.from(e.target.files).slice(0, 9);
    const urls = [];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => {
        urls.push(ev.target.result);
        if (urls.length === files.length) set("posts", urls);
      };
      reader.readAsDataURL(file);
    });
  };

  const analyze = async () => {
    if (!form.bio && !form.niche) return setError("Completa al menos la bio y el nicho.");
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const sys = `Eres una consultora experta en marketing digital e Instagram. Analizas perfiles con ojo crítico pero motivador. SIEMPRE responde SOLO con JSON válido, sin texto extra ni markdown fences.`;
      const prompt = `Analiza este perfil de Instagram:
Usuario: ${form.username || "no especificado"}
Bio: ${form.bio || "no provista"}
Nicho/Rubro: ${form.niche || "no especificado"}
Foto de perfil: ${form.pfp ? "sí, proporcionada" : "no proporcionada"}
Posts de ejemplo: ${form.posts.length} imágenes subidas

Devuelve EXACTAMENTE este JSON (sin nada más):
{
  "overallScore": <number 1-100>,
  "categories": {
    "bio": <number 1-100>,
    "visualIdentity": <number 1-100>,
    "gridCoherence": <number 1-100>,
    "valueProp": <number 1-100>,
    "cta": <number 1-100>
  },
  "strengths": ["str1","str2","str3"],
  "weaknesses": ["w1","w2","w3"],
  "recommendations": ["rec1","rec2","rec3","rec4"],
  "bioVersions": {
    "sell": "<bio optimizada para vender, máx 150 chars>",
    "followers": "<bio para ganar seguidores, máx 150 chars>",
    "traffic": "<bio para dirigir tráfico, máx 150 chars>"
  },
  "encouragement": "<frase motivadora corta>"
}`;
      const raw = await callClaude(sys, prompt);
      const data = parseJSON(raw);
      if (!data) throw new Error("No se pudo parsear la respuesta.");
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const copyReport = () => {
    if (!result) return;
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-bold text-white mb-4">Datos del perfil</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-purple-300 mb-1">@Usuario de Instagram</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="@tuusuario" value={form.username} onChange={e => set("username", e.target.value)} />
          </div>
          <div>
            <label className="block text-sm text-purple-300 mb-1">Bio actual</label>
            <textarea rows={3} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm resize-none" placeholder="Pega tu bio aquí…" value={form.bio} onChange={e => set("bio", e.target.value)} />
          </div>
          <div>
            <label className="block text-sm text-purple-300 mb-1">Nicho / Rubro</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="ej: coach de nutrición, tienda de ropa…" value={form.niche} onChange={e => set("niche", e.target.value)} />
          </div>
          <div className="flex gap-4 flex-wrap">
            <ImageInput label="Foto de perfil" value={form.pfp} onChange={v => set("pfp", v)} />
            <div className="flex-1 min-w-[180px]">
              <label className="block text-sm text-purple-300 mb-1">Posts recientes (hasta 9)</label>
              <div onClick={() => postsRef.current.click()} className="border-2 border-dashed border-purple-500/40 rounded-xl h-20 flex items-center justify-center cursor-pointer hover:border-fuchsia-500/60 transition-colors text-purple-400 text-sm">
                {form.posts.length > 0 ? `${form.posts.length} imágenes` : "+ subir posts"}
                <input ref={postsRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePostUpload} />
              </div>
              {form.posts.length > 0 && (
                <div className="flex gap-1 mt-2 flex-wrap">
                  {form.posts.map((p, i) => <img key={i} src={p} alt="" className="h-10 w-10 rounded-lg object-cover" />)}
                </div>
              )}
            </div>
          </div>
        </div>
        {error && <p className="mt-3 text-rose-400 text-sm">{error}</p>}
        <button onClick={analyze} disabled={loading} className="mt-4 w-full py-3 rounded-xl font-bold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 transition-all text-sm tracking-wide">
          {loading ? "Analizando…" : "✦ Analizar perfil"}
        </button>
      </Card>

      {loading && <Spinner label="Auditando tu perfil con IA…" />}

      {result && (
        <div className="space-y-4 animate-fadeIn">
          {/* Overall score */}
          <Card className="text-center">
            <p className="text-purple-400 text-xs uppercase tracking-widest mb-3">Score general</p>
            <CircularScore score={result.overallScore} size={110} />
            <p className="mt-3 text-purple-200 text-sm italic">"{result.encouragement}"</p>
          </Card>

          {/* Category scores */}
          <Card>
            <p className="text-purple-400 text-xs uppercase tracking-widest mb-4">Categorías</p>
            <div className="grid grid-cols-5 gap-2">
              {[
                { key: "bio", label: "Bio" },
                { key: "visualIdentity", label: "Visual" },
                { key: "gridCoherence", label: "Grilla" },
                { key: "valueProp", label: "Propuesta" },
                { key: "cta", label: "CTA" },
              ].map(({ key, label }) => (
                <CircularScore key={key} score={result.categories[key]} size={60} label={label} />
              ))}
            </div>
          </Card>

          {/* Strengths */}
          <Card>
            <p className="text-emerald-400 text-xs uppercase tracking-widest mb-3">✓ Fortalezas</p>
            <ul className="space-y-2">
              {result.strengths.map((s, i) => (
                <li key={i} className="flex gap-2 text-sm text-white/80">
                  <span className="text-emerald-400 mt-0.5">●</span>{s}
                </li>
              ))}
            </ul>
          </Card>

          {/* Weaknesses */}
          <Card>
            <p className="text-rose-400 text-xs uppercase tracking-widest mb-3">✗ Debilidades</p>
            <ul className="space-y-2">
              {result.weaknesses.map((w, i) => (
                <li key={i} className="flex gap-2 text-sm text-white/80">
                  <span className="text-rose-400 mt-0.5">●</span>{w}
                </li>
              ))}
            </ul>
          </Card>

          {/* Recommendations */}
          <Card>
            <p className="text-fuchsia-400 text-xs uppercase tracking-widest mb-3">→ Recomendaciones</p>
            <ol className="space-y-2">
              {result.recommendations.map((r, i) => (
                <li key={i} className="flex gap-3 text-sm text-white/80">
                  <span className="text-fuchsia-400 font-bold shrink-0">{i + 1}.</span>{r}
                </li>
              ))}
            </ol>
          </Card>

          {/* Bio versions */}
          <Card>
            <p className="text-violet-400 text-xs uppercase tracking-widest mb-3">✎ Versiones de bio mejoradas</p>
            {[
              { key: "sell", label: "Para vender", color: "text-fuchsia-300" },
              { key: "followers", label: "Para ganar seguidores", color: "text-violet-300" },
              { key: "traffic", label: "Para dirigir tráfico", color: "text-purple-300" },
            ].map(({ key, label, color }) => (
              <div key={key} className="mb-3">
                <p className={cn("text-xs font-bold uppercase tracking-wider mb-1", color)}>{label}</p>
                <p className="text-sm text-white/80 bg-white/5 rounded-xl px-3 py-2">{result.bioVersions[key]}</p>
              </div>
            ))}
          </Card>

          <div className="flex gap-3">
            <button onClick={copyReport} className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-purple-300 hover:bg-white/5 transition-colors">
              ↓ Copiar reporte
            </button>
            <button onClick={() => navigator.share?.({ title: "Mi auditoría ProfilePulse", text: `Score: ${result.overallScore}/100` })} className="flex-1 py-2.5 rounded-xl border border-fuchsia-500/30 text-sm text-fuchsia-300 hover:bg-fuchsia-500/10 transition-colors">
              ↗ Compartir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SECTION 2: VIDEO ANALYSIS ───────────────────────────────────────────────
function VideoAnalysis() {
  const [form, setForm] = useState({ link: "", description: "", transcript: "" });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const analyze = async () => {
    if (!form.description && !form.transcript) return setError("Agrega una descripción o transcripción del video.");
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const sys = `Eres una experta en contenido viral para Instagram y TikTok. RESPONDE SOLO con JSON válido.`;
      const prompt = `Analiza este video:
Link: ${form.link || "no provisto"}
Descripción del video: ${form.description || "no provista"}
Transcripción: ${form.transcript || "no provista"}

Devuelve EXACTAMENTE este JSON:
{
  "hook": { "score": <1-10>, "analysis": "<análisis del gancho>", "isEffective": <bool> },
  "structure": { "score": <1-10>, "analysis": "<ritmo y estructura>" },
  "messageClarity": { "score": <1-10>, "analysis": "<claridad del mensaje>" },
  "cta": { "hasCTA": <bool>, "score": <1-10>, "analysis": "<análisis del CTA>" },
  "viralPotential": { "score": <1-10>, "justification": "<justificación>" },
  "improvements": ["mejora1","mejora2","mejora3","mejora4"],
  "encouragement": "<frase motivadora>"
}`;
      const raw = await callClaude(sys, prompt);
      const data = parseJSON(raw);
      if (!data) throw new Error("No se pudo parsear la respuesta.");
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-bold text-white mb-4">Datos del video</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-purple-300 mb-1">Link del Reel / TikTok (opcional)</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="https://www.instagram.com/reel/…" value={form.link} onChange={e => set("link", e.target.value)} />
          </div>
          <div>
            <label className="block text-sm text-purple-300 mb-1">Descripción del video</label>
            <textarea rows={3} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm resize-none" placeholder="Describe qué pasa en el video, el tema, el estilo…" value={form.description} onChange={e => set("description", e.target.value)} />
          </div>
          <div>
            <label className="block text-sm text-purple-300 mb-1">Transcripción del audio (opcional pero recomendado)</label>
            <textarea rows={4} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm resize-none" placeholder="Pega aquí el texto de lo que se dice en el video…" value={form.transcript} onChange={e => set("transcript", e.target.value)} />
          </div>
        </div>
        {error && <p className="mt-3 text-rose-400 text-sm">{error}</p>}
        <button onClick={analyze} disabled={loading} className="mt-4 w-full py-3 rounded-xl font-bold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 transition-all text-sm tracking-wide">
          {loading ? "Analizando…" : "▶ Analizar video"}
        </button>
      </Card>

      {loading && <Spinner label="Analizando tu video con IA…" />}

      {result && (
        <div className="space-y-4 animate-fadeIn">
          {/* Viral score highlight */}
          <Card className="flex items-center gap-5">
            <CircularScore score={result.viralPotential.score} max={10} size={90} color={result.viralPotential.score >= 7 ? "#4ade80" : result.viralPotential.score >= 4 ? "#fbbf24" : "#f87171"} />
            <div>
              <p className="text-purple-400 text-xs uppercase tracking-widest mb-1">Potencial viral</p>
              <p className="text-white/80 text-sm">{result.viralPotential.justification}</p>
            </div>
          </Card>

          {/* Metrics */}
          {[
            { key: "hook", label: "Gancho inicial", icon: "⚡" },
            { key: "structure", label: "Ritmo y estructura", icon: "◈" },
            { key: "messageClarity", label: "Claridad del mensaje", icon: "◎" },
            { key: "cta", label: "Llamada a la acción", icon: "→" },
          ].map(({ key, label, icon }) => (
            <Card key={key}>
              <div className="flex items-start gap-3">
                <span className="text-fuchsia-400 text-lg mt-0.5">{icon}</span>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-white font-semibold text-sm">{label}</p>
                    <Badge value={result[key].score} max={10} />
                  </div>
                  <p className="text-white/70 text-sm">{result[key].analysis || result[key].justification}</p>
                  {key === "cta" && (
                    <span className={cn("mt-1 inline-block text-xs px-2 py-0.5 rounded-full", result.cta.hasCTA ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400")}>
                      {result.cta.hasCTA ? "✓ Tiene CTA" : "✗ Sin CTA"}
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}

          {/* Improvements */}
          <Card>
            <p className="text-fuchsia-400 text-xs uppercase tracking-widest mb-3">→ Mejoras para tu próximo video</p>
            <ol className="space-y-2">
              {result.improvements.map((r, i) => (
                <li key={i} className="flex gap-3 text-sm text-white/80">
                  <span className="text-fuchsia-400 font-bold shrink-0">{i + 1}.</span>{r}
                </li>
              ))}
            </ol>
          </Card>

          <Card className="text-center">
            <p className="text-purple-200 text-sm italic">"{result.encouragement}"</p>
          </Card>
        </div>
      )}
    </div>
  );
}

// ─── SECTION 3: SCRIPT GENERATOR ─────────────────────────────────────────────
function ScriptGenerator() {
  const [form, setForm] = useState({
    niche: "", goal: "educar", audience: "", topic: "", duration: "30seg", tone: "cercano",
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const generate = async () => {
    if (!form.niche || !form.topic) return setError("Completa el nicho y el tema del video.");
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const sys = `Eres una guionista experta en contenido para redes sociales. Creas guiones virales, concretos y accionables. RESPONDE SOLO con JSON válido.`;
      const prompt = `Crea un guión para video de Instagram/TikTok:
Nicho: ${form.niche}
Objetivo: ${form.goal}
Audiencia: ${form.audience || "audiencia general del nicho"}
Tema: ${form.topic}
Duración: ${form.duration}
Tono: ${form.tone}

Devuelve EXACTAMENTE este JSON:
{
  "hook": "<gancho inicial potente, primeras palabras>",
  "development": ["punto1","punto2","punto3"],
  "cta": "<llamada a la acción clara>",
  "onScreenText": ["caption1","caption2","caption3"],
  "hashtags": ["#hash1","#hash2","#hash3","#hash4","#hash5","#hash6","#hash7"],
  "bestTime": "<mejor horario para publicar con justificación>",
  "fullScript": "<guión completo con indicaciones de toma>",
  "encouragement": "<frase motivadora corta>"
}`;
      const raw = await callClaude(sys, prompt);
      const data = parseJSON(raw);
      if (!data) throw new Error("No se pudo parsear la respuesta.");
      setResult(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const OptionBtn = ({ field, value, label }) => (
    <button
      onClick={() => set(field, value)}
      className={cn(
        "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
        form[field] === value
          ? "bg-fuchsia-600 border-fuchsia-500 text-white"
          : "bg-white/5 border-white/10 text-purple-300 hover:border-purple-400"
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="text-lg font-bold text-white mb-4">Configura tu guión</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-purple-300 mb-1">Tu nicho</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="ej: coach de nutrición, tienda de ropa, fotógrafo…" value={form.niche} onChange={e => set("niche", e.target.value)} />
          </div>

          <div>
            <label className="block text-sm text-purple-300 mb-2">Objetivo del video</label>
            <div className="flex gap-2 flex-wrap">
              {["educar","vender","entretener","inspirar"].map(g => <OptionBtn key={g} field="goal" value={g} label={g.charAt(0).toUpperCase()+g.slice(1)} />)}
            </div>
          </div>

          <div>
            <label className="block text-sm text-purple-300 mb-1">Audiencia ideal</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="ej: mujeres 25-35 años que quieren bajar de peso" value={form.audience} onChange={e => set("audience", e.target.value)} />
          </div>

          <div>
            <label className="block text-sm text-purple-300 mb-1">Tema / producto / servicio</label>
            <input className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-purple-400/50 focus:outline-none focus:border-fuchsia-500 transition-colors text-sm" placeholder="ej: los 5 errores al hacer dieta" value={form.topic} onChange={e => set("topic", e.target.value)} />
          </div>

          <div>
            <label className="block text-sm text-purple-300 mb-2">Duración</label>
            <div className="flex gap-2 flex-wrap">
              {["15seg","30seg","60seg","+60seg"].map(d => <OptionBtn key={d} field="duration" value={d} label={d} />)}
            </div>
          </div>

          <div>
            <label className="block text-sm text-purple-300 mb-2">Tono</label>
            <div className="flex gap-2 flex-wrap">
              {["profesional","cercano","divertido","motivacional"].map(t => <OptionBtn key={t} field="tone" value={t} label={t.charAt(0).toUpperCase()+t.slice(1)} />)}
            </div>
          </div>
        </div>
        {error && <p className="mt-3 text-rose-400 text-sm">{error}</p>}
        <button onClick={generate} disabled={loading} className="mt-4 w-full py-3 rounded-xl font-bold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 transition-all text-sm tracking-wide">
          {loading ? "Generando…" : "✎ Generar guión"}
        </button>
      </Card>

      {loading && <Spinner label="Escribiendo tu guión viral…" />}

      {result && (
        <div className="space-y-4 animate-fadeIn">
          {/* Hook */}
          <Card className="border-fuchsia-500/30">
            <p className="text-fuchsia-400 text-xs uppercase tracking-widest mb-2">⚡ Gancho inicial</p>
            <p className="text-white text-lg font-bold">"{result.hook}"</p>
          </Card>

          {/* Development */}
          <Card>
            <p className="text-violet-400 text-xs uppercase tracking-widest mb-3">◈ Desarrollo</p>
            <ol className="space-y-2">
              {result.development.map((p, i) => (
                <li key={i} className="flex gap-3 text-sm text-white/80">
                  <span className="text-violet-400 font-bold shrink-0">{i + 1}.</span>{p}
                </li>
              ))}
            </ol>
          </Card>

          {/* CTA */}
          <Card className="border-emerald-500/30">
            <p className="text-emerald-400 text-xs uppercase tracking-widest mb-2">→ CTA final</p>
            <p className="text-white font-semibold text-sm">{result.cta}</p>
          </Card>

          {/* Full script */}
          <Card>
            <p className="text-purple-400 text-xs uppercase tracking-widest mb-3">✎ Guión completo</p>
            <pre className="text-white/80 text-sm whitespace-pre-wrap font-sans leading-relaxed">{result.fullScript}</pre>
          </Card>

          {/* On-screen text */}
          <Card>
            <p className="text-fuchsia-400 text-xs uppercase tracking-widest mb-3">▣ Texto en pantalla (captions)</p>
            <div className="flex flex-wrap gap-2">
              {result.onScreenText.map((t, i) => (
                <span key={i} className="bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 px-3 py-1.5 rounded-lg text-xs font-medium">{t}</span>
              ))}
            </div>
          </Card>

          {/* Hashtags */}
          <Card>
            <p className="text-purple-400 text-xs uppercase tracking-widest mb-3"># Hashtags</p>
            <div className="flex flex-wrap gap-2">
              {result.hashtags.map((h, i) => (
                <span key={i} className="bg-violet-500/20 text-violet-300 border border-violet-500/30 px-3 py-1.5 rounded-lg text-xs font-medium">{h}</span>
              ))}
            </div>
          </Card>

          {/* Best time */}
          <Card>
            <p className="text-amber-400 text-xs uppercase tracking-widest mb-2">◷ Mejor horario</p>
            <p className="text-white/80 text-sm">{result.bestTime}</p>
          </Card>

          <Card className="text-center">
            <p className="text-purple-200 text-sm italic">"{result.encouragement}"</p>
          </Card>

          <div className="flex gap-3">
            <button onClick={() => navigator.clipboard.writeText(result.fullScript)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-purple-300 hover:bg-white/5 transition-colors">
              ↓ Copiar guión
            </button>
            <button onClick={() => navigator.share?.({ title: "Mi guión ProfilePulse", text: result.fullScript })} className="flex-1 py-2.5 rounded-xl border border-fuchsia-500/30 text-sm text-fuchsia-300 hover:bg-fuchsia-500/10 transition-colors">
              ↗ Compartir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── APP ROOT ────────────────────────────────────────────────────────────────
export default function ProfilePulse() {
  const [active, setActive] = useState("audit");

  return (
    <div style={{ fontFamily: "'Syne', 'Space Grotesk', system-ui, sans-serif", background: "linear-gradient(135deg, #0d0b1a 0%, #120d2e 50%, #0d0b1a 100%)", minHeight: "100vh" }}>
      {/* Google Fonts */}
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&display=swap" rel="stylesheet" />

      {/* Noise overlay */}
      <div style={{ position: "fixed", inset: 0, opacity: 0.03, backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")", pointerEvents: "none", zIndex: 0 }} />

      {/* Glow blobs */}
      <div style={{ position: "fixed", top: "-20%", left: "-10%", width: "60vw", height: "60vw", borderRadius: "50%", background: "radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "-20%", right: "-10%", width: "50vw", height: "50vw", borderRadius: "50%", background: "radial-gradient(circle, rgba(217,70,239,0.10) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 480, margin: "0 auto", padding: "0 0 100px" }}>
        {/* Header */}
        <div style={{ padding: "32px 20px 20px", textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "linear-gradient(135deg, #7c3aed, #db2777)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>✦</div>
            <span style={{ fontSize: 22, fontWeight: 800, background: "linear-gradient(90deg, #c084fc, #f0abfc, #818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>ProfilePulse</span>
          </div>
          <p style={{ color: "rgba(196,181,253,0.7)", fontSize: 13, margin: 0 }}>Tu consultora de marketing con IA</p>
        </div>

        {/* Nav */}
        <div style={{ padding: "0 16px 20px" }}>
          <div style={{ display: "flex", background: "rgba(255,255,255,0.04)", borderRadius: 16, padding: 4, border: "1px solid rgba(255,255,255,0.08)" }}>
            {SECTIONS.map(s => (
              <button
                key={s.id}
                onClick={() => setActive(s.id)}
                style={{
                  flex: 1,
                  padding: "8px 4px",
                  borderRadius: 12,
                  border: "none",
                  cursor: "pointer",
                  fontSize: 11,
                  fontWeight: active === s.id ? 700 : 500,
                  fontFamily: "inherit",
                  transition: "all 0.2s",
                  background: active === s.id ? "linear-gradient(135deg, #7c3aed, #a21caf)" : "transparent",
                  color: active === s.id ? "#fff" : "rgba(196,181,253,0.7)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <span style={{ fontSize: 14 }}>{s.icon}</span>
                {s.short}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: "0 16px" }}>
          {active === "audit" && <ProfileAuditor />}
          {active === "video" && <VideoAnalysis />}
          {active === "script" && <ScriptGenerator />}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
        .animate-fadeIn { animation: fadeIn 0.5s ease forwards; }
        @keyframes spin { to { transform: rotate(360deg) } }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes pulse { 0%,100%{opacity:1}50%{opacity:.5} }
        .animate-pulse { animation: pulse 2s ease-in-out infinite; }
        * { box-sizing: border-box; }
        textarea, input { outline: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(139,92,246,0.3); border-radius: 4px; }
      `}</style>
    </div>
  );
}
