import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { verifyAndFulfillPayment } from '@/lib/moyasar/server';

export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const orderId = String(body.orderId ?? '');
  const paymentId = String(body.paymentId ?? '');
  const { data: order } = await supabase.from('orders').select('id').eq('id', orderId).eq('user_id', user.id).maybeSingle();
  if (!order) return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 });
  try {
    await verifyAndFulfillPayment(paymentId, orderId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'تعذر التحقق من الدفع' }, { status: 400 });
  }
}
