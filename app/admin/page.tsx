import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/admin';
import { createAdminClient } from '@/lib/supabase/admin';
import { setProductActive, updateProductPrice, revokeEntitlement } from './actions';

export default async function AdminPage(){
  try { await requireAdmin(); } catch { redirect('/account'); }
  const admin=createAdminClient();
  const [{data:products},{data:orders},{data:users},{data:entitlements},{count:paidCount}] = await Promise.all([
    admin.from('products').select('*').order('created_at'),
    admin.from('orders').select('id,amount,currency,payment_status,created_at,user_id,provider_reference,products(name)').order('created_at',{ascending:false}).limit(100),
    admin.from('profiles').select('id,email,created_at').order('created_at',{ascending:false}).limit(100),
    admin.from('entitlements').select('id,user_id,order_id,access_status,created_at,products(name)').order('created_at',{ascending:false}).limit(100),
    admin.from('orders').select('*',{count:'exact',head:true}).eq('payment_status','paid'),
  ]);
  const emails=new Map((users??[]).map((u:any)=>[u.id,u.email]));
  return <main className="container min-h-[75vh] py-14">
    <span className="eyebrow">NEXORA CONTROL</span><h1 className="mt-3 text-3xl font-bold">لوحة الإدارة</h1>
    <div className="mt-8 grid gap-3 sm:grid-cols-3">
      <div className="card"><small className="muted">العملاء المسجلون (آخر 100)</small><b className="mt-2 block text-3xl">{users?.length??0}</b></div>
      <div className="card"><small className="muted">الطلبات المدفوعة</small><b className="mt-2 block text-3xl">{paidCount??0}</b></div>
      <div className="card"><small className="muted">الطلبات المعروضة</small><b className="mt-2 block text-3xl">{orders?.length??0}</b></div>
    </div>
    <section className="mt-10"><h2 className="text-xl font-bold">إدارة المنتجات</h2><div className="mt-4 grid gap-3">{products?.map((p:any)=><div key={p.id} className="card"><div className="flex flex-wrap items-center justify-between gap-4"><div><b>{p.name}</b><p className="muted mt-1 text-sm">{(p.price/100).toFixed(2)} ر.س · {p.active?'متاح':'موقوف'}</p></div><form action={setProductActive}><input type="hidden" name="id" value={p.id}/><input type="hidden" name="active" value={String(!p.active)}/><button className="btn btn-secondary">{p.active?'إيقاف البيع':'تفعيل البيع'}</button></form></div><form action={updateProductPrice} className="mt-4 flex flex-wrap items-end gap-2"><input type="hidden" name="id" value={p.id}/><label className="text-sm"><span className="mb-1 block muted">السعر الجديد (ريال)</span><input name="price" type="number" min="1" step="0.01" defaultValue={(p.price/100).toFixed(2)} className="field !w-40"/></label><button className="btn btn-secondary !py-2">حفظ السعر</button></form></div>)}</div></section>
    <section className="mt-10"><h2 className="text-xl font-bold">العملاء</h2><div className="mt-4 overflow-x-auto rounded-2xl border border-white/10"><table className="w-full text-right text-sm"><thead className="bg-white/5"><tr><th className="p-4">البريد الإلكتروني</th><th className="p-4">معرّف العميل</th><th className="p-4">تاريخ التسجيل</th></tr></thead><tbody>{users?.map((u:any)=><tr key={u.id} className="border-t border-white/10"><td className="p-4">{u.email??'—'}</td><td className="p-4" dir="ltr">{u.id}</td><td className="p-4">{new Date(u.created_at).toLocaleDateString('ar-SA')}</td></tr>)}</tbody></table></div></section>
    <section className="mt-10"><h2 className="text-xl font-bold">الطلبات</h2><div className="mt-4 space-y-3">{orders?.map((o:any)=><div key={o.id} className="card flex flex-wrap items-center justify-between gap-4"><div><b dir="ltr">{o.id.slice(0,8)}…</b><p className="muted mt-1 text-sm">{o.products?.name} · {(o.amount/100).toFixed(2)} ر.س · {o.payment_status}</p><p className="muted text-xs">{emails.get(o.user_id)??o.user_id}</p></div></div>)}</div></section>
    <section className="mt-10"><h2 className="text-xl font-bold">صلاحيات المنتجات</h2><div className="mt-4 space-y-3">{entitlements?.map((e:any)=><div key={e.id} className="card flex flex-wrap items-center justify-between gap-4"><div><b>{e.products?.name??'منتج رقمي'}</b><p className="muted mt-1 text-sm">{emails.get(e.user_id)??e.user_id} · {e.access_status==='active'?'مفعّلة':'مسحوبة'}</p><p className="muted text-xs" dir="ltr">Order {e.order_id}</p></div>{e.access_status==='active'&&<form action={revokeEntitlement}><input type="hidden" name="id" value={e.id}/><button className="btn btn-secondary">سحب الصلاحية</button></form>}</div>)}</div></section>
  </main>;
}
