// Isolated design probe, synthetic inputs; not an APP module or authorization boundary.
function resolveField(field,candidates,context){
 const out=(status,reason,extra={})=>({status,reason,...extra});
 const own=field.scope==="person";
 if(own&&field.ownerId!==context.actor)return out("hidden","not_your_field");
 if(field.scope==="group"&&!context.canProposeGroup)return out("blocked","no_group_authority");
 if(!["group","person"].includes(field.scope))return out("blocked","unknown_scope");
 if(!context.active)return out("blocked","membership_inactive");
 const valid=v=>field.type==="integer"?Number.isSafeInteger(v)&&v>=field.min&&v<=field.max:field.type==="enum"?field.options.includes(v):field.type==="text"?typeof v==="string"&&v.trim().length>0&&v.length<=field.maxLength:false;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const visible=c=>c.source==="catalog"?c.approved===true&&field.allowDefault===true:
   c.groupId===context.groupId&&(own?c.ownerId===context.actor:c.scope==="group")&&c.authorized===true;
 const eligible=candidates.filter(visible);
 const fresh=c=>Number.isFinite(c.expiresAt)&&c.expiresAt>context.now&&Number.isFinite(c.recordedAt)&&c.recordedAt<=context.now;
 const approvedMemory=c=>c.source==="memory"&&c.approved===true&&c.purpose===field.purpose&&c.semanticVersion===field.semanticVersion&&fresh(c);
 const live=eligible.filter(c=>c.source==="explicit"&&c.requestId===context.requestId&&c.actor===context.actor);
 const contradiction=xs=>xs.some(x=>!same(x.value,xs[0]?.value));
 const propose=(c,reason)=>out("review",reason,{value:c.value,source:c.source,requiresOwnConfirmation:own||field.impact==="commitment"});
 if(live.length){
   if(live.some(c=>!valid(c.value)))return out("ask","invalid_explicit");
   if(contradiction(live))return out("ask","conflicting_explicit");
   return propose(live[0],"current_explicit");
 }
 // Never substitute historical consent for a new commitment or volatile fact.
 if(field.impact==="commitment")return out("ask","new_commitment_required");
 if(field.impact==="volatile")return out("ask","current_fact_required");
 const memories=eligible.filter(approvedMemory);
 if(memories.some(c=>!valid(c.value)))return out("ask","memory_no_longer_valid");
 if(contradiction(memories))return out("ask","conflicting_memory");
 if(memories.length)return propose(memories[0],"approved_memory");
 const defaults=eligible.filter(c=>c.source==="catalog"&&c.semanticVersion===field.semanticVersion&&valid(c.value));
 if(defaults.length&&contradiction(defaults))return out("ask","conflicting_default");
 if(defaults.length&&field.impact==="low")return propose(defaults[0],"catalog_default");
 return field.required?out("ask","missing_required"):out("omit","optional_unknown");
}
function planConfirmation(fields,candidates,context){
 const results=fields.map(f=>({id:f.id,...resolveField(f,candidates[f.id]??[],context)}));
 const blocking=results.filter(r=>r.status==="ask"||r.status==="blocked");
 return {results,blocking: blocking.map(x=>x.id),canPreview:!results.some(x=>x.status==="blocked"),canSubmitForReview:blocking.length===0,canAutoCommit:false};
}
function runCases(){
 const ctx={actor:"a",groupId:"g",requestId:"new",now:100,active:true,canProposeGroup:true};
 const field={id:"cost",scope:"group",purpose:"activity_cost",semanticVersion:1,type:"integer",min:0,max:100000,required:true,allowDefault:true,impact:"material"};
 const mem={source:"memory",scope:"group",groupId:"g",authorized:true,approved:true,purpose:"activity_cost",semanticVersion:1,recordedAt:50,expiresAt:200,value:6400};
 const ex={source:"explicit",scope:"group",groupId:"g",authorized:true,actor:"a",requestId:"new",value:8000};
 const cat={source:"catalog",approved:true,semanticVersion:1,value:6400};
 const person={...field,scope:"person",ownerId:"a",impact:"commitment"};
 const own={...mem,scope:"person",ownerId:"a"};
 const cases=[
 ["current overrides old",field,[mem,ex],ctx,"review","current_explicit",8000],
 ["remembered approved",field,[mem],ctx,"review","approved_memory",6400],
 ["unapproved memory",field,[{...mem,approved:false}],ctx,"ask","missing_required"],
 ["expired memory",field,[{...mem,expiresAt:100}],ctx,"ask","missing_required"],
 ["future memory",field,[{...mem,recordedAt:101}],ctx,"ask","missing_required"],
 ["other group memory",field,[{...mem,groupId:"h"}],ctx,"ask","missing_required"],
 ["revoked memory",field,[{...mem,authorized:false}],ctx,"ask","missing_required"],
 ["purpose mismatch",field,[{...mem,purpose:"restaurant_budget"}],ctx,"ask","missing_required"],
 ["version mismatch",field,[{...mem,semanticVersion:2}],ctx,"ask","missing_required"],
 ["conflicting current",field,[ex,{...ex,value:9000}],ctx,"ask","conflicting_explicit"],
 ["duplicate current",field,[ex,{...ex}],ctx,"review","current_explicit",8000],
 ["invalid current no fallback",field,[mem,{...ex,value:-1}],ctx,"ask","invalid_explicit"],
 ["conflicting memory",field,[mem,{...mem,value:7000}],ctx,"ask","conflicting_memory"],
 ["out of bounds memory",field,[{...mem,value:100001}],ctx,"ask","memory_no_longer_valid"],
 ["material default blocked",field,[cat],ctx,"ask","missing_required"],
 ["low risk approved default",{...field,impact:"low"},[cat],ctx,"review","catalog_default",6400],
 ["conflicting low risk default",{...field,impact:"low"},[cat,{...cat,value:8000}],ctx,"ask","conflicting_default"],
 ["unapproved default",{...field,impact:"low"},[{...cat,approved:false}],ctx,"ask","missing_required"],
 ["volatile old value",{...field,impact:"volatile"},[mem],ctx,"ask","current_fact_required"],
 ["volatile explicitly supplied",{...field,impact:"volatile"},[mem,ex],ctx,"review","current_explicit",8000],
 ["never reuse commitment",person,[own],ctx,"ask","new_commitment_required"],
 ["current personal explicit",person,[{...ex,scope:"person",ownerId:"a"}],ctx,"review","current_explicit",8000],
 ["never expose another person",{...person,ownerId:"b"},[{...own,ownerId:"b"}],ctx,"hidden","not_your_field"],
 ["inactive member",field,[ex],{...ctx,active:false},"blocked","membership_inactive"],
 ["no group role",field,[ex],{...ctx,canProposeGroup:false},"blocked","no_group_authority"],
 ["prior request is not current",field,[{...ex,requestId:"old"}],ctx,"ask","missing_required"],
 ["another actor cannot speak for me",person,[{...ex,scope:"person",ownerId:"a",actor:"b"}],ctx,"ask","new_commitment_required"],
 ["optional unknown",{...field,required:false},[],ctx,"omit","optional_unknown"],
 ["inference is not evidence",field,[{...ex,source:"inferred"}],ctx,"ask","missing_required"],
 ["explicit enum outside list",{...field,type:"enum",options:["a","b"]},[{...ex,value:"c"}],ctx,"ask","invalid_explicit"]
 ];
 let passed=0;
 for(const [name,f,c,ct,status,reason,value] of cases){
  const actual=resolveField(f,c,ct);
  if(actual.status!==status||actual.reason!==reason||(value!==undefined&&actual.value!==value)||(status!=="review"&&Object.hasOwn(actual,"value")))throw Error(name+": "+JSON.stringify(actual));
  passed++;
 }
 const time={...field,id:"time",type:"text",maxLength:80,impact:"volatile",purpose:"event_time"};
 const venue={...field,id:"venue",type:"text",maxLength:80,impact:"material",purpose:"venue"};
 const budget={...field,id:"budget",scope:"person",ownerId:"b",impact:"commitment"};
 const fields=[field,time,venue,budget];
 const first=planConfirmation(fields,{},ctx);
 if(first.blocking.join(",")!=="cost,time,venue"||first.canAutoCommit||first.canSubmitForReview)throw Error("first");
 const repeat=planConfirmation(fields,{cost:[mem],venue:[{...mem,purpose:"venue",value:"原體育館"}]},ctx);
 if(repeat.blocking.join(",")!=="time"||repeat.canAutoCommit||repeat.canSubmitForReview)throw Error("repeat");
 const completed=planConfirmation(fields,{cost:[mem],venue:[{...mem,purpose:"venue",value:"原體育館"}],time:[{...ex,value:"週六14:00"}]},ctx);
 if(!completed.canSubmitForReview||completed.canAutoCommit||completed.blocking.length!==0)throw Error("review");
 return {fieldCases:passed,flowCases:3,firstQuestions:first.blocking.length,repeatQuestions:repeat.blocking.length,final:"review only",note:"synthetic authorized context; not live user data"};
}
console.log(JSON.stringify(runCases(),null,2));
