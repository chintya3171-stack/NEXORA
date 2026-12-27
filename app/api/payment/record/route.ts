import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchMoyasarPayment } from '@/lib/moyasar/server';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const orderId = String(body.orderId ?? ''); const paymentId = String(body.paymentId ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !/^[a-zA-Z0-9_-]{8,128}$/.test(paymentId)) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
  const admin = createAdminClient();
  const { data: order } = await admin.from('orders').select('id,user_id,amount,currency,provider_reference,payment_status').eq('id', orderId).eq('user_id', user.id).maybeSingle();
  if (!order || order.payment_status !== 'pending') return NextResponse.json({ error: 'الطلب غير متاح' }, { status: 404 });
  if (order.provider_reference && order.provider_reference !== paymentId) return NextResponse.json({ error: 'الطلب مرتبط بعملية دفع أخرى' }, { status: 409 });
  const payment = await fetchMoyasarPayment(paymentId).catch(() => null);
  if (!payment || String(payment.metadata?.order_id ?? '') !== orderId || payment.amount !== order.amount || payment.currency !== order.currency || !['initiated','paid','failed'].includes(payment.status)) return NextResponse.json({ error: 'مرجع الدفع لا يطابق الطلب' }, { status: 400 });
  const { error } = await admin.from('orders').update({ provider_reference: paymentId }).eq('id', orderId).is('provider_reference', null);
  if (error && error.code !== '23505') return NextResponse.json({ error: 'تعذر حفظ مرجع الدفع' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
