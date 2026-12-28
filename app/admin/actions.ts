'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/security/admin';
import { createAdminClient } from '@/lib/supabase/admin';

export async function setProductActive(formData:FormData){
  const {user}=await requireAdmin(); const id=String(formData.get('id')??''); const active=String(formData.get('active'))==='true';
  if(active){
    const pk=process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY??''; const sk=process.env.MOYASAR_SECRET_KEY??''; const webhook=process.env.MOYASAR_WEBHOOK_SECRET??''; const site=process.env.NEXT_PUBLIC_SITE_URL??'';
    if(!pk||!sk||webhook.length<32||!site)throw new Error('لا يمكن تفعيل البيع قبل إعداد مفاتيح Moyasar ورابط الموقع وWebhook Secret بطول 32 حرفاً على الأقل.');
    if((!pk.startsWith('pk_test_')&&!pk.startsWith('pk_live_'))||(!sk.startsWith('sk_test_')&&!sk.startsWith('sk_live_')))throw new Error('مفاتيح Moyasar غير صالحة.');
    if((pk.startsWith('pk_test_')&&!sk.startsWith('sk_test_'))||(pk.startsWith('pk_live_')&&!sk.startsWith('sk_live_')))throw new Error('مفتاحا Moyasar العام والسري يجب أن يكونا من البيئة نفسها.');
    if(pk.startsWith('pk_live_')&&!site.startsWith('https://'))throw new Error('مفاتيح Live تتطلب رابط HTTPS.');
  }
  const admin=createAdminClient(); const {error}=await admin.from('products').update({active}).eq('id',id);
  if(error)throw new Error(error.message);
  await admin.from('admin_audit_log').insert({actor_id:user.id,action:active?'product_activated':'product_deactivated',target_type:'product',target_id:id});
  revalidatePath('/admin'); revalidatePath('/checkout'); revalidatePath('/product/spending-analyzer');
}
export async function updateProductPrice(formData:FormData){
  const {user}=await requireAdmin(); const id=String(formData.get('id')??''); const price=Math.round(Number(formData.get('price'))*100);
  if(!Number.isSafeInteger(price)||price<100||price>100000000)throw new Error('سعر غير صالح');
  const admin=createAdminClient(); const {error}=await admin.from('products').update({price}).eq('id',id);
  if(error)throw new Error(error.message);
  await admin.from('admin_audit_log').insert({actor_id:user.id,action:'product_price_updated',target_type:'product',target_id:id});
  revalidatePath('/admin'); revalidatePath('/product/spending-analyzer');
}
export async function revokeEntitlement(formData:FormData){
  const {user}=await requireAdmin(); const id=String(formData.get('id')??'');
  const admin=createAdminClient(); const {data:entitlement}=await admin.from('entitlements').select('access_status').eq('id',id).maybeSingle();
  if(!entitlement)throw new Error('Entitlement not found');
  const {error}=await admin.from('entitlements').update({access_status:'revoked'}).eq('id',id);
  if(error)throw new Error(error.message);
  await admin.from('admin_audit_log').insert({actor_id:user.id,action:'entitlement_revoked',target_type:'entitlement',target_id:id});
  revalidatePath('/admin');
}
