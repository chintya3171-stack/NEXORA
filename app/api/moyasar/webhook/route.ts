import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { fetchMoyasarPayment, verifyAndFulfillPayment } from '@/lib/moyasar/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
function safeEqual(a: string, b: string) {
  const aa = Buffer.from(a); const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
export async function POST(request: NextRequest) {
  const secret = process.env.MOYASAR_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'Webhook secret is not configured' }, { status: 503 });
  const payload = await request.json().catch(() => null) as { id?: string; type?: string; secret_token?: string; data?: { id?: string; status?: string } } | null;
  if (!payload || typeof payload.secret_token !== 'string' || !safeEqual(payload.secret_token, secret)) return NextResponse.json({ error: 'Invalid webhook token' }, { status: 401 });
  if (payload.type === 'webhook_verification') return NextResponse.json({ received: true });
  const paymentId = payload.data?.id;
  if (payload.id) {
    const admin = createAdminClient();
    const { error } = await admin.from('payment_webhook_events').insert({ id: payload.id, event_type: payload.type ?? 'unknown', payment_id: paymentId ?? null });
    if (error?.code === '23505') return NextResponse.json({ received: true, duplicate: true });
    if (error) return NextResponse.json({ error: 'Could not record webhook event' }, { status: 500 });
  }
  if (!paymentId) return NextResponse.json({ received: true, ignored: true });
  try {
    if (payload.type === 'payment_paid' || payload.data?.status === 'paid') await verifyAndFulfillPayment(paymentId);
    if (payload.type === 'payment_failed') {
      const payment = await fetchMoyasarPayment(paymentId);
      if (payment.status !== 'failed' || payment.currency !== 'SAR') throw new Error('Failure event does not match provider status');
      const orderId = String(payment.metadata?.order_id ?? '');
      if (!orderId) throw new Error('Failed payment is missing order metadata');
      const admin = createAdminClient();
      const { data: order } = await admin.from('orders').select('id,amount,currency,payment_status').eq('id', orderId).maybeSingle();
      if (!order || order.amount !== payment.amount || order.currency !== payment.currency) throw new Error('Failed payment order mismatch');
      if (order.payment_status === 'pending') await admin.from('orders').update({ payment_status: 'failed', provider_reference: paymentId }).eq('id', orderId);
    }
    if (payload.type === 'payment_refunded') {
      const payment = await fetchMoyasarPayment(paymentId);
      if (!(payment.refunded && payment.refunded >= payment.amount) && payment.status !== 'refunded') return NextResponse.json({ received: true, partialRefund: true });
      const admin = createAdminClient();
      const { data: orders } = await admin.from('orders').select('id').eq('provider_reference', paymentId);
      await admin.from('orders').update({ payment_status: 'refunded' }).eq('provider_reference', paymentId);
      const orderIds = orders?.map((x: { id: string }) => x.id) ?? [];
      if (orderIds.length) await admin.from('entitlements').update({ access_status: 'revoked' }).in('order_id', orderIds);
    }
    return NextResponse.json({ received: true });
  } catch {
    if (payload.id) { const admin = createAdminClient(); await admin.from('payment_webhook_events').delete().eq('id', payload.id); }
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
