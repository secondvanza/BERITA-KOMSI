import {supabase} from '@/lib/supabase';

/** Best-effort audit logging. Logging failures never block an editorial action. */
export async function logAdminActivity(action:string,entityType:string,entityId:string|null=null,details:Record<string,unknown>={}){
 if(!supabase)return;
 try{
  const{data:{user}}=await supabase.auth.getUser();
  if(!user)return;
  const{error}=await supabase.from('activity_logs').insert({actor_id:user.id,action,entity_type:entityType,entity_id:entityId,details});
  if(error)console.warn('Admin activity log unavailable:',error.message);
 }catch(error){console.warn('Admin activity log unavailable:',error)}
}
