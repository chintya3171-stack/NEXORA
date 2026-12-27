import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createMoyasarIntent } from '@/lib/moyasar/server';

export const runtime = 'nodejs';
export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'يجب تسجيل الدخول أولاً' }, { status: 401 });
    const admin = createAdminClient();
    const { data: product, error: productError } = await admin.from('products').select('id,name,price,currency,active').eq('slug', 'spending-analyzer').single();
    if (productError || !product?.active) return NextResponse.json({ error: 'المنتج غير متاح للبيع حالياً' }, { status: 409 });
    const { data: existing } = await admin.from('entitlements').select('id').eq('user_id', user.id).eq('product_id', product.id).eq('access_status', 'active').maybeSingle();
    if (existing) return NextResponse.json({ error: 'هذا المنتج مفعّل في حسابك بالفعل' }, { status: 409 });
    const publishableKey = process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (!publishableKey || !siteUrl) throw new Error('Moyasar publishable key or site URL is not configured');
    const { data: order, error } = await admin.from('orders').insert({ user_id: user.id, product_id: product.id, amount: product.price, currency: 'SAR', payment_status: 'pending' }).select('id,amount,currency').single();
    if (error || !order) throw new Error(error?.message ?? 'تعذر إنشاء الطلب');
    try {
      const callbackUrl = `${siteUrl.replace(/\/$/, '')}/payment-result?order=${order.id}`;
      const intent = await createMoyasarIntent({ amount: order.amount, orderId: order.id, callbackUrl });
      const { error: updateError } = await admin.from('orders').update({ payment_intent_id: intent.id }).eq('id', order.id);
      if (updateError) throw new Error(updateError.message);
      return NextResponse.json({ orderId: order.id, amount: order.amount, currency: order.currency, productName: product.name, publishableKey, callbackUrl, paymentIntent: intent });
    } catch (intentError) {
      await admin.from('orders').update({ payment_status: 'cancelled' }).eq('id', order.id);
      throw intentError;
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }, { status: 500 });
  }
}
