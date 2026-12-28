'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function signUp(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  if (!email || password.length < 10 || formData.get('accepted_terms') !== 'on') redirect('/auth/sign-up?error=invalid');
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/account` } });
  if (error) redirect('/auth/sign-up?error=signup');
  if (data.user && data.user.identities && data.user.identities.length > 0) {
    const admin = createAdminClient();
    const { error: acceptanceError } = await admin.from('legal_acceptances').upsert({ user_id: data.user.id, terms_version: '2026-12-27-v1', privacy_version: '2026-12-27-v1' }, { onConflict: 'user_id,terms_version,privacy_version', ignoreDuplicates: true });
    if (acceptanceError) redirect('/auth/sign-up?error=signup');
  }
  redirect('/auth/sign-up?success=check-email');
}
export async function signIn(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/account');
  const safeNext = next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/account';
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/auth/sign-in?error=credentials');
  redirect(safeNext);
}
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/auth/reset-password` });
  redirect('/auth/forgot-password?success=sent');
}
export async function updatePassword(formData: FormData) {
  const password = String(formData.get('password') ?? '');
  if (password.length < 10) redirect('/auth/reset-password?error=weak');
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect('/auth/reset-password?error=failed');
  redirect('/account?password=updated');
}
