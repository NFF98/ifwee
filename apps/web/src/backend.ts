import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL?.trim();
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
// 前端僅接受 publishable 或 legacy anon key；拒絕服務金鑰。
function publicKey(value:string|undefined):boolean {
  if(!value) return false;
  if(value.startsWith('sb_publishable_')) return true;
  try {return JSON.parse(atob(value.split('.')[1]!.replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}
  catch {return false;}
}
const localFixture=import.meta.env.MODE==='alpha13-local'&&url==='http://127.0.0.1:4195'&&key==='sb_publishable_browser_fixture';
export const backend=url&&(/^https:\/\//.test(url)||localFixture)&&publicKey(key)?createClient(url,key!):null;
export interface Group {id:string;name:string;owner_id:string;created_at:string;conversation_kind?:'group'|'direct'}
export interface Invitation {invite_id:string;token:string;expires_at:string}
export interface InvitePreview {id:string;name:string}
export function readableError(e:unknown):string {
  const m=typeof e==='object'&&e!==null&&'message' in e?String(e.message):'';
  if(m.includes('INVITE_INVALID'))return '邀請無效、已過期或已撤銷。';
  if(m.includes('GROUP_MEMBER_LIMIT'))return '個人群組最多 30 位有效成員。成員名額空出後可重新加入。';
  if(m.includes('GROUP_ENROLLMENT_DISABLED'))return '這個群組目前無法接受新成員。';
  if(m.includes('RATE_LIMITED'))return '操作太頻繁，請稍後再試。';
  if(m.includes('OPERATION_CONFLICT'))return '訊息識別碼與既有內容衝突，請勿修改重試內容。';
  if(m.includes('INVALID_INPUT'))return '請確認輸入內容及長度。';
  if(m.includes('FORBIDDEN'))return '你沒有執行此操作的權限。';
  if(m.includes('OWNER_CANNOT_LEAVE'))return '群組建立者暫時不能直接離開。';
  if(m.includes('LIMIT_EXCEEDED'))return '有效邀請已達上限，請先撤銷舊邀請。';
  if(m.includes('Invalid login credentials'))return '電子郵件或密碼不正確。';
  if(m.includes('Email not confirmed'))return '請先完成電子郵件驗證。';
  return '操作未完成，請確認網路及設定後重試。';
}
export async function rpc<T>(fn:string,args:Record<string,unknown>={}):Promise<T> {
  if(!backend)throw new Error('NOT_CONFIGURED');
  const {data,error}=await backend.rpc(fn,args);
  if(error)throw error;
  return data as T;
}
export const groupApi={
  async list():Promise<Group[]>{
    if(!backend)throw new Error('NOT_CONFIGURED');
    const {data,error}=await backend.from('groups').select('id,name,owner_id,created_at,conversation_kind').order('created_at',{ascending:false});
    if(error)throw error;
    return data as Group[];
  },
  async get(id:string):Promise<Group|null>{
    if(!backend)throw new Error('NOT_CONFIGURED');
    const {data,error}=await backend.from('groups').select('id,name,owner_id,created_at,conversation_kind').eq('id',id).maybeSingle();
    if(error)throw error;
    return data as Group|null;
  },
  create:(name:string)=>rpc<string>('ifwee_create_group',{p_name:name}),
  invite:(id:string)=>rpc<Invitation>('ifwee_create_invite',{p_group_id:id,p_expires_hours:24}),
  preview:(token:string)=>rpc<InvitePreview>('ifwee_preview_invite',{p_token:token}),
  redeem:(token:string)=>rpc<string>('ifwee_redeem_invite',{p_token:token}),
  revoke:(id:string)=>rpc<void>('ifwee_revoke_invite',{p_invite_id:id}),
  leave:(id:string)=>rpc<void>('ifwee_leave_group',{p_group_id:id})
};

export interface Message {id:string;group_id:string;author_id:string;client_message_id:string;seq:number;body:string;created_at:string}
export interface MessagePage {messages:Message[];nextCursor:number;hasMore:boolean}
export interface MessageAck {messageId:string;seq:number;createdAt:string}
export const messageApi={
  send:(groupId:string,clientMessageId:string,body:string)=>rpc<MessageAck>('ifwee_send_message',{p_group_id:groupId,p_client_message_id:clientMessageId,p_body:body}),
  list:(groupId:string,afterSeq:number)=>rpc<MessagePage>('ifwee_list_messages',{p_group_id:groupId,p_after_seq:afterSeq,p_limit:100})
};
