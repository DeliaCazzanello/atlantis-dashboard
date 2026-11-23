// Resumen del mes para el CEO escrito por Gemini (Google AI Studio, plan gratuito).
// Recibe solo cifras ya calculadas por el panel (sin nombres de personas) y devuelve { texto }.
// La clave vive aquí como secreto, nunca en el navegador. Solo la puede llamar un CEO activo.
// Configurar y desplegar:
//   npx supabase secrets set GEMINI_API_KEY=tu_clave        (opcional: GEMINI_MODEL, por defecto gemini-3.8-flash)
//   npx supabase functions deploy resumen-ia
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Solo pasan valores simples (números, textos cortos o null): nada de objetos ni textos largos en el prompt.
function cleanFigures(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const entries = Object.entries(raw as Record<string, unknown>)
    .slice(0, 30)
    .filter(([, v]) => v === null || typeof v === 'number' || (typeof v === 'string' && v.length <= 40));
  return entries.length ? Object.fromEntries(entries) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply({ error: 'Falta configurar GEMINI_API_KEY.' }, 503);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: caller } = await admin.auth.getUser(token);
  if (!caller.user) return reply({ error: 'Tu sesión expiró. Inicia sesión de nuevo.' }, 401);
  const { data: me } = await admin.from('usuario').select('rol, activo').eq('id', caller.user.id).maybeSingle();
  if (me?.rol !== 4 || !me.activo) return reply({ error: 'Solo el CEO puede ver los reportes.' }, 403);

  const figures = cleanFigures(await req.json().catch(() => null));
  if (!figures) return reply({ error: 'Faltan las cifras del mes.' }, 400);

  const prompt = [
    'Eres el analista financiero de Atlantis, una inmobiliaria. Escribe para su CEO un resumen ejecutivo del mes',
    'en español, de 3 a 4 oraciones y sin formato markdown: cómo cambió el balance, de dónde vinieron los ingresos,',
    'qué pasó con las negociaciones y una recomendación concreta. Usa solo estas cifras (montos en dólares, escríbelos',
    'como $1.250.000); si una variación es null, di que no hay mes anterior para comparar. No inventes datos.',
    JSON.stringify(figures),
  ].join(' ');

  // Google retira modelos con el tiempo (2.5-flash dejó de estar disponible): se cambia con el secreto GEMINI_MODEL.
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash';
  // Límite propio de 40 s: si Gemini tarda más, se responde con un motivo claro en vez de que Supabase corte sin decir nada.
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(40_000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      // Razonamiento corto (familia Gemini 3): un resumen de cifras no necesita más y responde en segundos.
      // Margen amplio de salida: en los modelos que razonan, ese razonamiento también cuenta para el límite.
      generationConfig: { temperature: 0.4, maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } },
    }),
  }).catch((err) => err);
  if (res instanceof Error) {
    const slow = res.name === 'TimeoutError';
    console.error('Gemini', res.name, res.message);
    return reply({ error: slow ? 'Gemini tardó más de 40 segundos.' : 'No se pudo conectar con Gemini.' }, 504);
  }
  if (res.status === 429) return reply({ error: 'Se alcanzó el límite gratuito de Gemini. Intenta más tarde.' }, 429);
  if (!res.ok) {
    // El motivo de Google (clave inválida, modelo inexistente…) sirve para corregir la configuración; no trae secretos.
    const detail = String((await res.json().catch(() => null))?.error?.message ?? '').slice(0, 200);
    console.error('Gemini', res.status, detail);
    return reply({ error: `Gemini rechazó la solicitud (${res.status})${detail ? `: ${detail}` : ''}` }, 502);
  }

  const data = await res.json();
  const texto = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('').trim();
  return texto ? reply({ texto }) : reply({ error: 'Gemini no devolvió texto.' }, 502);
});
