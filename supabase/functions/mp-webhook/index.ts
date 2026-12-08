import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { PLANS, isPlanId } from '../_shared/plans.ts';

// Webhook de MercadoPago — acredita pagos de suscripción.
//
// Defensas:
//  1. Nunca confiamos en el body: re-consultamos el pago a la API de MP con nuestro token.
//  2. Verificamos estado aprobado, moneda ARS y que el monto cubra el precio del plan.
//  3. activar_suscripcion() es idempotente (PK por mp_payment_id) y suma el período
//     al final de lo ya pagado (renovar antes de tiempo no pierde días).
//  4. Si está configurado MP_WEBHOOK_SECRET, validamos la firma x-signature (HMAC-SHA256).
//     El secreto se obtiene en el panel de MP → Tu integración → Webhooks → "Clave secreta".

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Valida x-signature según la doc de MP. Devuelve true si no hay secreto configurado. */
async function firmaValida(req: Request, dataId: string | null): Promise<boolean> {
  const secret = Deno.env.get('MP_WEBHOOK_SECRET');
  if (!secret) return true;

  const xSignature = req.headers.get('x-signature');
  const xRequestId = req.headers.get('x-request-id');
  if (!xSignature) return false;

  const partes = Object.fromEntries(
    xSignature.split(',').map((p) => p.trim().split('=').map((v) => v.trim()) as [string, string]),
  );
  const ts = partes['ts'];
  const v1 = partes['v1'];
  if (!ts || !v1) return false;

  // Manifest: se omiten los campos ausentes. data.id alfanumérico va en minúsculas.
  let manifest = '';
  if (dataId) manifest += `id:${dataId.toLowerCase()};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;

  const esperado = await hmacSha256Hex(secret, manifest);
  return esperado === v1;
}

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));

    // MP manda el id por query (?data.id=...) y/o en el body
    const dataId = url.searchParams.get('data.id') ?? (body?.data?.id != null ? String(body.data.id) : null);
    const tipo = body?.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic');

    if (!(await firmaValida(req, dataId))) {
      console.warn('mp-webhook: firma inválida');
      return json({ error: 'firma inválida' }, 401);
    }

    // Sólo nos interesan pagos
    if (tipo !== 'payment' || !dataId) return json({ ok: true, ignorado: true });

    // 1. Estado real del pago, consultado a MP
    const mpAccessToken = Deno.env.get('MP_ACCESS_TOKEN')!;
    const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });
    if (!paymentRes.ok) {
      console.error('mp-webhook: no se pudo consultar el pago', dataId, paymentRes.status);
      // 500 para que MP reintente más tarde
      return json({ error: 'no se pudo consultar el pago' }, 500);
    }
    const payment = await paymentRes.json();

    if (payment.status !== 'approved') return json({ ok: true, estado: payment.status });

    // 2. Referencia, plan, moneda y monto
    const [userId, plan] = String(payment.external_reference ?? '').split('|');
    if (!userId || !isPlanId(plan)) {
      console.error('mp-webhook: external_reference inválido', payment.external_reference);
      return json({ error: 'external_reference inválido' }, 200); // 200: reintentar no lo arregla
    }
    const monto = Number(payment.transaction_amount);
    if (payment.currency_id !== 'ARS' || !(monto >= PLANS[plan].unit_price)) {
      console.error('mp-webhook: monto/moneda no coinciden con el plan', { plan, monto, moneda: payment.currency_id });
      return json({ error: 'monto inválido' }, 200);
    }

    // 3. Acreditar (atómico + idempotente)
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: periodoHasta, error } = await supabase.rpc('activar_suscripcion', {
      p_user_id: userId,
      p_plan: plan,
      p_payment_id: String(payment.id),
      p_monto: monto,
    });

    if (error) {
      console.error('mp-webhook: error acreditando suscripción', error);
      return json({ error: 'error interno' }, 500);
    }

    return json({ ok: true, periodoHasta });
  } catch (err) {
    console.error('Error en mp-webhook:', err);
    return json({ error: 'error interno' }, 500);
  }
});
