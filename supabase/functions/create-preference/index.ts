import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { PLANS, isPlanId } from '../_shared/plans.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};


// Respuesta de error: `error` es SIEMPRE un texto en español para mostrar al usuario
const errorJson = (mensaje: string, status: number) =>
  new Response(JSON.stringify({ error: mensaje }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errorJson('Tu sesión venció. Volvé a iniciar sesión.', 401);

    const token = authHeader.replace('Bearer ', '');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) return errorJson('Tu sesión venció. Volvé a iniciar sesión.', 401);

    const { plan } = await req.json();
    if (!isPlanId(plan)) return errorJson('El plan elegido no es válido.', 400);
    const planData = PLANS[plan];

    const appUrl = Deno.env.get('APP_URL');
    const mpAccessToken = Deno.env.get('MP_ACCESS_TOKEN');
    if (!appUrl || !mpAccessToken) {
      // Configuración incompleta: el detalle queda en los logs, la persona ve un mensaje claro
      console.error('create-preference: faltan secrets', { APP_URL: !!appUrl, MP_ACCESS_TOKEN: !!mpAccessToken });
      return errorJson('Los pagos todavía no están habilitados. Escribinos a hola@hocico.ar y lo resolvemos.', 503);
    }

    const preference = {
      items: [{
        title: planData.title,
        quantity: 1,
        unit_price: planData.unit_price,
        currency_id: 'ARS',
      }],
      back_urls: {
        success: `${appUrl}/billing?status=success&plan=${plan}`,
        failure: `${appUrl}/billing?status=failure`,
        pending: `${appUrl}/billing?status=pending`,
      },
      auto_return: 'approved',
      external_reference: `${user.id}|${plan}`,
      notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-webhook`,
    };

    const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mpAccessToken}`,
      },
      body: JSON.stringify(preference),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.init_point) {
      console.error('create-preference: MercadoPago rechazó la preferencia', res.status, JSON.stringify(data));
      return errorJson('MercadoPago no pudo iniciar el pago. Probá de nuevo en unos minutos.', 502);
    }

    return new Response(JSON.stringify({ init_point: data.init_point }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('create-preference: error inesperado', err);
    return errorJson('No pudimos iniciar el pago. Probá de nuevo en unos minutos.', 500);
  }
});
