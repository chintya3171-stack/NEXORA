import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Analyzer from '@/components/Analyzer';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const metadata: Metadata = {
  title: 'كاشف التسرب والحد اليومي',
};

export default async function ProductPage() {
  const configured = isSupabaseConfigured();
  const supabase = configured ? await createClient() : null;
  const { data: { user } } = supabase
    ? await supabase.auth.getUser()
    : { data: { user: null } };

  const { data: product } = configured
    ? await createAdminClient()
        .from('products')
        .select('id,name,price,active')
        .eq('slug', 'spending-analyzer')
        .maybeSingle()
    : { data: null };

  let entitled = false;

  if (user && product && supabase) {
    const { data } = await supabase
      .from('entitlements')
      .select('id')
      .eq('user_id', user.id)
      .eq('product_id', product.id)
      .eq('access_status', 'active')
      .maybeSingle();

    entitled = !!data;
  }

  return (
    <>
      <Header />
      <main className="container py-10 md:py-14">
        <div className="mb-8">
          <Link href="/" className="muted text-sm hover:text-white">
            ← الرئيسية
          </Link>

          <div className="mt-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="eyebrow">NEXORA FINANCIAL TOOLS</span>
              <h1 className="mt-3 text-3xl font-bold md:text-4xl">
                كاشف التسرب والحد اليومي
              </h1>
              <p className="muted mt-3 max-w-2xl leading-8">
                حلّل مصروفاتك، اكتشف الاشتراكات المحتملة، واعرف الحد اليومي الآمن للصرف. تتم المعالجة محلياً داخل متصفحك.
              </p>
            </div>

            <span className="rounded-full border border-[#10a879]/30 bg-[#10a879]/10 px-4 py-2 text-xs text-[#54d6a9]">
              · خصوصية محلية · SAR
            </span>
          </div>
        </div>

        {entitled ? (
          <Analyzer />
        ) : (
          <section className="glass mx-auto max-w-3xl rounded-3xl p-7 md:p-10">
            <span className="eyebrow">DIGITAL PRODUCT</span>
            <h2 className="mt-4 text-2xl font-bold">
              أدوات عملية لفهم مصروفاتك
            </h2>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                'استيراد كشوف CSV',
                'اكتشاف الاشتراكات المتكررة المحتملة',
                'تصنيف ومراجعة العمليات',
                'محاكاة أثر المشتريات والأقساط',
                'تصدير تقرير PDF و PNG عربي',
              ].map((x) => (
                <div
                  key={x}
                  className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm"
                >
                  <span className="ml-2 text-[#54d6a9]">✓</span>
                  {x}
                </div>
              ))}
            </div>

            <p className="muted mt-6 text-sm leading-7">
              لا نرفع كشف حسابك ولا نحفظ تفاصيل معاملاتك. يتطلب استخدام الأداة تفعيل المنتج على حسابك بعد الشراء.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <b className="text-3xl">
                {product ? (product.price / 100).toFixed(2) : '59.00'}
                <small className="text-sm font-normal"> ريال</small>
              </b>

              {!configured ? (
                <span className="rounded-xl bg-[#d9a441]/10 px-4 py-3 text-sm text-[#e8c477]">
                  !يجب إعداد Supabase أولاً لتفعيل الحسابات والشراء
                </span>
              ) : !user ? (
                <Link className="btn btn-primary" href="/auth/sign-in?next=/checkout">
                  سجل الدخول للشراء
                </Link>
              ) : product?.active ? (
                <Link className="btn btn-primary" href="/checkout">
                  شراء المنتج الآن
                </Link>
              ) : (
                <span className="rounded-xl bg-[#d9a441]/10 px-4 py-3 text-sm text-[#e8c477]">
                  البيع غير متاح حالياً - نختبر بوابة الدفع قبل الإطلاق
                </span>
              )}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
