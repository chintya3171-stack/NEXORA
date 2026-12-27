import { createAdminClient } from '@/lib/supabase/admin';

type MoyasarPayment = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  refunded?: number;
  metadata?: Record<string, unknown>;
};


export async function createMoyasarIntent(input: { amount: number; orderId: string; callbackUrl: string }) {
  const secret = process.env.MOYASAR_SECRET_KEY;
  if (!secret) throw new Error('MOYASAR_SECRET_KEY is not configured');
  const response = await fetch('https://api.moyasar.com/v1/payment_intents', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${secret}:`).toString('base64')}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: 'SAR',
      description: `NEXORA order ${input.orderId}`,
      callback_url: input.callbackUrl,
      metadata: { order_id: input.orderId },
    }),
    cache: 'no-store',
  });
  const data = await response.json();
  if (!response.ok || !data.id || !data.client_secret || data.amount !== input.amount || data.currency !== 'SAR' || String(data.metadata?.order_id ?? '') !== input.orderId) {
    throw new Error('Moyasar did not create a valid payment intent');
  }
  return { id: String(data.id), clientSecret: String(data.client_secret) };
}

export async function fetchMoyasarPayment(paymentId: string): Promise<MoyasarPayment> {
  const secret = process.env.MOYASAR_SECRET_KEY;
  if (!secret) throw new Error('MOYASAR_SECRET_KEY is not configured');
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(paymentId)) throw new Error('Invalid payment id');
  const response = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${secret}:`).toString('base64')}`, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Moyasar verification failed (${response.status})`);
  return response.json() as Promise<MoyasarPayment>;
}

export async function verifyAndFulfillPayment(paymentId: string, expectedOrderId?: string) {
  const payment = await fetchMoyasarPayment(paymentId);
  if (payment.status !== 'paid' || payment.currency !== 'SAR') throw new Error('Payment is not paid in SAR');
  const orderId = String(payment.metadata?.order_id ?? '');
  if (!orderId || (expectedOrderId && orderId !== expectedOrderId)) throw new Error('Payment order mismatch');
  const admin = createAdminClient();
  const { data: order, error: orderError } = await admin.from('orders').select('id,user_id,product_id,amount,currency,payment_status').eq('id', orderId).single();
  if (orderError || !order) throw new Error('Order not found');
  if (order.amount !== payment.amount || order.currency !== payment.currency) throw new Error('Payment amount/currency mismatch');
  if (order.payment_status === 'refunded' || order.payment_status === 'cancelled') throw new Error('Order is not fulfillable');
  const { error } = await admin.rpc('fulfill_paid_order', { p_order_id: order.id, p_payment_id: payment.id });
  if (error) throw new Error(`Could not issue entitlement: ${error.message}`);
  return { orderId: order.id, userId: order.user_id };
}
