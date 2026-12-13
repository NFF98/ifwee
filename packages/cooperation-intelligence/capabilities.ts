import {validatedModel} from './domain.ts';
import type {CooperationSnapshot} from './privacy.ts';
import {isVerifiedReservationOperator,reservationStarts,type ReservationOperator} from './reservation-operator.ts';

type Primitive = 'transfer' | 'convert' | 'reserve';
type CapabilityContract = {
 version: 1;
 primitive: Primitive;
 input: 'compatible-capacity' | 'reciprocal-demand' | 'divisible-capacity' | 'pooled-capacity'
  | 'reviewed-recipe' | 'common-window' | 'skill-and-window';
 authorization: 'shared-willingness';
};

export const capabilityRegistry = Object.freeze({
 SHARE: Object.freeze({version:1,primitive:'transfer',input:'compatible-capacity',authorization:'shared-willingness'}),
 SWAP: Object.freeze({version:1,primitive:'transfer',input:'reciprocal-demand',authorization:'shared-willingness'}),
 SPLIT: Object.freeze({version:1,primitive:'transfer',input:'divisible-capacity',authorization:'shared-willingness'}),
 MERGE: Object.freeze({version:1,primitive:'transfer',input:'pooled-capacity',authorization:'shared-willingness'}),
 SUBSTITUTE: Object.freeze({version:1,primitive:'convert',input:'reviewed-recipe',authorization:'shared-willingness'}),
 RESCHEDULE: Object.freeze({version:1,primitive:'reserve',input:'common-window',authorization:'shared-willingness'}),
 DELEGATE: Object.freeze({version:1,primitive:'reserve',input:'skill-and-window',authorization:'shared-willingness'}),
} satisfies Record<string,CapabilityContract>);
export type CapabilityId = keyof typeof capabilityRegistry;
type Model = CooperationSnapshot['model'];
type Offer = Model['offers'][number];
type Quantity = {id:string;amount:number};
type Window = readonly [start:number,end:number];
type ResourceKind = {type:string;unit:string};
type Account = Model['accounts'][number];
export type ReviewRecipe = {
 id: string;
 inputs: readonly (ResourceKind & {amount:number})[];
 outputs: readonly (ResourceKind & {amount:number})[];
};
export type ResourceSupply = ResourceKind & {
 id:string;owner:string;amount:number;reserve:number;divisible:boolean;willingness:'yes'|'no'|'unknown';
 repairCost:number;
 allowQuestion?:boolean;
 prerequisiteTask?:string;
};
export type ResourceNeed = ResourceKind & {id:string;owner:string;amount:number};
export type Availability = {
 owner:string;windows:readonly Window[];skills:readonly string[];willingness:'yes'|'no'|'unknown';
};
export type ReservationNeed = {
 id:string;owner:string;window:Window;duration:number;
} & ({kind:'meeting';people:readonly string[]}|{kind:'task';skill:string});
export type CandidateRequest = {
 members: readonly string[];
 supplies: readonly ResourceSupply[];
 needs: readonly ResourceNeed[];
 availability: readonly Availability[];
 reservations: readonly ReservationNeed[];
 recipes: readonly ReviewRecipe[];
 depth:number;
 reservationOperator?:ReservationOperator;
 canSubstitute?:(supply:ResourceSupply)=>boolean;
 acceptsSubstitute?:(need:ResourceNeed)=>boolean;
 canTransfer?:(supply:ResourceSupply,need:ResourceNeed)=>boolean;
 canAssign?:(need:ReservationNeed,actor:string)=>boolean;
};
type Ready = {
 status:'ready'; model:Model;
 candidates:Readonly<Record<string,readonly CapabilityId[]>>;
 reviewed:unknown;
 work:number;
};
type CandidateResult = Ready | {status:'unknown'|'invalid-input';work:number};
const maxCandidates=64;
const maxCandidateWork=8000;
const exhausted = new Error('CANDIDATE_LIMIT');
const invalid = new Error('INVALID_CANDIDATE_INPUT');

function sameResource(a: ResourceKind,b: ResourceKind): boolean {
 return a.type===b.type && a.unit===b.unit;
}

function checkedWhole(value: number,min: number,max: number): boolean {
 return Number.isSafeInteger(value) && value>=min && value<=max;
}

// 非搶占作業在整數分鐘網格上選起點；每分鐘皆有界評估，保留相鄰時段。
function contains(windows: readonly Window[],start: number,end: number) {
 return windows.some(([from,to])=>from<=start && end<=to);
}

type DraftOffer={offer:Omit<Offer,'id'>&Record<string,unknown>;tags:CapabilityId[]};
type Bucket={signature:string;entries:DraftOffer[];work:number};
export class CandidateDependencies {
 private buckets=new Map<string,Bucket>();
 reused=0;
 rebuilt=0;

 get(key:string,signature:string,compile:()=>Bucket):Bucket {
  const prior=this.buckets.get(key);
  if(prior?.signature===signature){
   this.buckets.delete(key);
   this.buckets.set(key,prior);
   this.reused++;
   return prior;
  }
  const next=compile();
  this.buckets.delete(key);
  if(this.buckets.size>=256)this.buckets.delete(this.buckets.keys().next().value!);
  this.buckets.set(key,next);
  this.rebuilt++;
  return next;
 }
}

export function buildCooperationCandidates(request: CandidateRequest,dependencies?:CandidateDependencies): CandidateResult {
 let work=0;
 const spend=()=>{if(++work>maxCandidateWork)throw exhausted;};
 try{
  const {members,supplies,needs,reservations,availability,depth}=request;
  if(members.length>200||supplies.length+needs.length+reservations.length>64||availability.length>16||
     request.recipes.length>32||depth>12)return {status:'unknown',work};
  if(request.reservationOperator&&!isVerifiedReservationOperator(request.reservationOperator))throw invalid;
  if(members.length<2||new Set(members).size!==members.length||!checkedWhole(depth,1,12))throw invalid;
  const roster=new Map([...members].sort().map((member,i)=>[member,i]));
  const accounts: Account[]=[];
  const goal: Quantity[]=[];
  const facts: Model['facts'][number][]=[];
  const assets: Model['assets'][number][]=[];
  const offers: Offer[]=[];
  const candidates: Record<string,CapabilityId[]>={};
  const emitted=(offer: Omit<Offer,'id'> & Record<string,unknown>, capabilities: CapabilityId[])=>{
   if(offers.length>=maxCandidates)throw exhausted;
   const id='offer-'+(offers.length+1);
   offers.push({...offer,id} as Offer);
   candidates[id]=capabilities;
  };
  function bucket(key:string,inputs:unknown,assemble:(emit:(offer:DraftOffer['offer'],tags:CapabilityId[])=>void)=>void){
   if(!dependencies){assemble(emitted);return;}
   const before=work;
   const signature=JSON.stringify(inputs);
   const result=dependencies.get(key,signature,()=>{
    const entries:DraftOffer[]=[];
    assemble((offer,tags)=>{
     if(offers.length+entries.length>=maxCandidates)throw exhausted;
     entries.push({offer,tags});
    });
    return {signature,entries,work:work-before};
   });
   work=before+result.work;
   if(work>maxCandidateWork)throw exhausted;
   for(const {offer,tags} of result.entries)emitted(offer,tags);
  }
  for(const row of supplies){
   if(row.type==='reservation'||!roster.has(row.owner)||!checkedWhole(row.amount,1,1_000_000_000)||
      !checkedWhole(row.reserve,0,row.amount)||!checkedWhole(row.repairCost,0,1_000_000_000))throw invalid;
   const held={id:row.id,owner:row.owner,type:row.type,unit:row.unit,amount:row.amount,reserve:row.reserve};
   accounts.push(held);
   if(row.willingness==='unknown')facts.push({id:'supply-'+row.id,owner:row.owner,
    value:row.allowQuestion===false?'withheld':'unknown'});
  }
  for(const row of needs){
   if(row.type==='reservation'||!roster.has(row.owner)||!checkedWhole(row.amount,1,1_000_000_000))throw invalid;
   accounts.push({id:row.id,owner:row.owner,type:row.type,unit:row.unit,amount:0,reserve:0});
   goal.push({id:row.id,amount:row.amount});
  }
  const byResource=new Map<string,ResourceSupply[]>();
  const resourceSignature=({type,unit}:ResourceKind)=>JSON.stringify([type,unit]);
  for(const supply of supplies){
   if(supply.willingness==='no'||supply.amount<=supply.reserve)continue;
   const key=resourceSignature(supply);
   const sources=byResource.get(key);
   if(sources)sources.push(supply);
   else byResource.set(key,[supply]);
  }
  const match=needs.map(need=>({need,sources:(byResource.get(resourceSignature(need))??[])
   .filter(s=>sameResource(s,need)&&request.canTransfer?.(s,need)!==false)}));
  const neighbors=new Map<string,Set<string>>();
  for(const {need,sources} of match)for(const supply of sources){
   if(supply.owner===need.owner||(!supply.divisible&&(supply.reserve>0||supply.amount>need.amount)))continue;
   const next=neighbors.get(supply.owner)??new Set<string>();
   next.add(need.owner);
   neighbors.set(supply.owner,next);
  }
  const reachable=new Map<string,Set<string>>();
  for(const [actor,next] of neighbors){
   const seen=new Set<string>();
   const pending=[...next];
   while(pending.length){
    const recipient=pending.pop()!;
    if(seen.has(recipient))continue;
    seen.add(recipient);
    pending.push(...neighbors.get(recipient)??[]);
   }
   reachable.set(actor,seen);
  }
  for(const {need,sources} of match){
   const canSubstitute=request.recipes.some(recipe=>recipe.outputs.some(output=>sameResource(output,need)));
   const available=sources.reduce((total,supply)=>total+supply.amount-supply.reserve,0);
   const reciprocalActors=new Set(sources.filter(supply=>need.owner!==supply.owner&&
    reachable.get(need.owner)?.has(supply.owner)).map(supply=>supply.owner));
   bucket('transfer:'+need.id,[need,sources,canSubstitute,[...reciprocalActors]],emit=>{
   for(const supply of sources){
    spend();
    const free=supply.amount-supply.reserve;
    const reciprocal=reciprocalActors.has(supply.owner);
    const tags: CapabilityId[]=['SHARE'];
    if(reciprocal)tags.push('SWAP');
    if(supply.divisible)tags.push('SPLIT');
    if(sources.length>1)tags.push('MERGE');
    const max=Math.min(need.amount,free);
    // 其他供應全部用上仍有缺口時，這個來源至少要補足該差距。
    // 有核准替代時保留所有合法拆分量；同一來源對同一目標的分配可合併成一次。
    const min=canSubstitute?1:Math.max(1,need.amount-(available-free));
    for(let amount=supply.divisible?min:supply.amount;amount<=max;amount++){
     spend();
     emit({kind:'transfer',legs:[{from:supply.id,to:need.id,amount}],needs:supply.prerequisiteTask?[{id:supply.prerequisiteTask,amount:1}]:[],
      requires:supply.willingness==='unknown'?['supply-'+supply.id]:[],repairCost:supply.repairCost},tags);
    }
   }
   });
  }
  const reviewed=request.recipes.map(recipe=>({
   id:recipe.id,
   inputs:recipe.inputs.map(({type,unit,amount})=>({type,unit,amount})),
   outputs:recipe.outputs.map(({type,unit,amount})=>({type,unit,amount})),
  }));
  for(const recipe of request.recipes){
   if(recipe.inputs.length!==1||recipe.outputs.length!==1)throw invalid;
   const before=recipe.inputs[0]!,after=recipe.outputs[0]!;
   const sources=(byResource.get(resourceSignature(before))??[]).filter(supply=>sameResource(before,supply)&&before.amount<=supply.amount-supply.reserve&&
    request.canSubstitute?.(supply)!==false);
   const targets=needs.map(need=>({need,allowed:sameResource(after,need)&&after.amount<=need.amount&&request.acceptsSubstitute?.(need)!==false}));
   bucket('convert:'+recipe.id,[recipe,sources,targets],emit=>{
   for(const supply of sources){
    for(const {need,allowed} of targets){
     spend();
     if(!allowed)continue;
     const copies=Math.min(Math.floor((supply.amount-supply.reserve)/before.amount),Math.floor(need.amount/after.amount));
     for(let copy=0;copy<copies;copy++){
      spend();
      emit({kind:'convert',recipe:recipe.id,inputs:[supply.id],outputs:[need.id],needs:supply.prerequisiteTask?[{id:supply.prerequisiteTask,amount:1}]:[],
       requires:supply.willingness==='unknown'?['supply-'+supply.id]:[],repairCost:supply.repairCost},['SUBSTITUTE']);
     }
    }
   }
   });
  }

  const calendars=new Map(availability.map(entry=>[entry.owner,{...entry,asset:'calendar-'+roster.get(entry.owner)}]));
  if(calendars.size!==availability.length)throw invalid;
  for(const entry of calendars.values()){
   if(!roster.has(entry.owner)||entry.windows.length>12)throw invalid;
   assets.push({id:entry.asset,owner:entry.owner,available:entry.windows});
   if(entry.willingness==='unknown')facts.push({id:'available-'+entry.asset,owner:entry.owner,value:'unknown'});
  }
  for(const need of reservations){
   const [from,to]=need.window;
   if(!roster.has(need.owner)||!checkedWhole(from,0,100_000_000)||!checkedWhole(to,from+1,100_000_000)
      ||!checkedWhole(need.duration,1,10_080))throw invalid;
   accounts.push({id:need.id,owner:need.owner,type:'reservation',unit:'flag',amount:0,reserve:0});
   goal.push({id:need.id,amount:1});
   const available=[...calendars.values()].filter(entry=>entry.willingness!=='no');
   const variants=need.kind==='meeting'?[available.filter(entry=>need.people.includes(entry.owner))]
    :available.filter(entry=>entry.skills.includes(need.skill)&&request.canAssign?.(need,entry.owner)!==false).map(entry=>[entry]);
   if(need.kind==='meeting'){
    const people=new Set(need.people);
    if(people.size!==need.people.length||people.size<2||need.people.some(person=>!roster.has(person)))throw invalid;
    if(variants[0]!.length!==people.size)continue;
    if(people.size>8)throw exhausted;
   }
   bucket('reserve:'+need.id,[need,variants,request.reservationOperator],emit=>{
    for(const variant of variants){
     const operator=request.reservationOperator;
     function* legacyStarts(){
      for(let start=from;start+need.duration<=to;start++){
       spend();
       if(variant.every(entry=>contains(entry.windows,start,start+need.duration)))yield start;
      }
     }
     const starts=operator?reservationStarts(operator,need.window,need.duration,variant.map(entry=>entry.windows)):legacyStarts();
     for(const start of starts){
      if(operator)spend();
      const end=start+need.duration;
      emit({kind:'reserve',result:need.id,slots:variant.map(entry=>({asset:entry.asset,start,end})),needs:[],
       requires:variant.filter(entry=>entry.willingness==='unknown').map(entry=>'available-'+entry.asset),repairCost:0},
       [need.kind==='meeting'?'RESCHEDULE':'DELEGATE']);
     }
    }
   });
  }
  if(facts.length>64)throw exhausted;
  const model={version:'1' as const,depth,goal,accounts,assets,facts,offers};
  if(!validatedModel({...model,members},reviewed,200))return {status:'invalid-input',work};
  return {status:'ready',model,candidates,reviewed,work};
 }catch(error){
  if(error===exhausted)return {status:'unknown',work};
  if(error===invalid)return {status:'invalid-input',work};
  throw error;
 }
}
