import type {WebSocketRoute} from '@playwright/test';

const endpoint=`http://127.0.0.1:${process.env.IFWEE_ALPHA13_LOCAL_PORT??4195}/_fixture/events`;

export function bridgeLocalRealtime(socket:WebSocketRoute,onEvent:(event:string)=>void){
 let timer:NodeJS.Timeout|undefined;
 let closed=false;
 let cursor=0;
 let busy=false;
 socket.onClose(()=>{closed=true;clearInterval(timer);});
 socket.onMessage(raw=>{
  if(typeof raw!=='string')return;
  const frame=JSON.parse(raw);
  const [join,ref,topic,event,payload]=Array.isArray(frame)
   ?frame:[frame.join_ref,frame.ref,frame.topic,frame.event,frame.payload];
  const reply=(event:string,replyPayload:unknown,replyRef:unknown)=>socket.send(JSON.stringify(Array.isArray(frame)
   ?[join,replyRef,topic,event,replyPayload]:{join_ref:join,ref:replyRef,topic,event,payload:replyPayload}));
  if(event==='heartbeat'||event==='phx_leave')reply('phx_reply',{status:'ok',response:{}},ref);
  if(event!=='phx_join'||typeof payload.access_token!=='string')return;
  clearInterval(timer);
  const token=payload.access_token;
  const channel=topic.replace(/^realtime:/,'');
  async function receive(){
   if(busy||closed)return;
   busy=true;
   try{
    const result=await fetch(`${endpoint}?topic=${encodeURIComponent(channel)}&after=${cursor}`,{
     headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(3000),
    });
    if(!result.ok)return;
    const rows=await result.json() as {ordinal:number;event:string;payload:unknown}[];
    for(const row of rows){
     cursor=Math.max(cursor,row.ordinal);
     if(!closed){
      reply('broadcast',{type:'broadcast',event:row.event,payload:row.payload},null);
      onEvent(row.event);
     }
    }
   }catch{/* 下次輪詢重新連接。 */}
   finally{busy=false;}
  }
  reply('phx_reply',{status:'ok',response:{postgres_changes:[]}},ref);
  timer=setInterval(()=>void receive(),180);
  void receive();
 });
}
