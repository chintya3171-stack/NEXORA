import {createClient} from '@/lib/supabase/server';
/** Server-side authorization helper. Never trust a client-supplied role or hidden admin link. */
export async function requireAdmin(){const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw new Error('UNAUTHORIZED');const {data:role}=await supabase.from('admin_roles').select('role').eq('user_id',user.id).maybeSingle();if(role?.role!=='admin')throw new Error('FORBIDDEN');return {supabase,user};}
