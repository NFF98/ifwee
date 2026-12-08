export type FunctionPage='chat'|'functions'|'new'|'archive'|'legacy'|'graph'|'typed';
export type FunctionNavigation={view:'list'|'detail'|'create'|'archive'|'hidden';archived:string[];onArchive:(id:string,hide:boolean)=>void;onOpen:()=>void;onBack:()=>void;onCreated:()=>void};
const storageKey=(user:string,group:string)=>'ifwee-archive-v1:'+user+':'+group;
export function readArchive(user:string,group:string):string[]{try{const value:unknown=JSON.parse(localStorage.getItem(storageKey(user,group))??'[]');return Array.isArray(value)?value.filter((v):v is string=>typeof v==='string'&&/^(legacy|graph|typed):[0-9a-f-]{36}$/i.test(v)).slice(0,10000):[];}catch{return [];}}
export function writeArchive(user:string,group:string,ids:string[]):boolean{try{localStorage.setItem(storageKey(user,group),JSON.stringify(ids));return true;}catch{return false;}}
export function visibleFunction(n:FunctionNavigation|undefined,kind:string,id:string){return !n||n.archived.includes(kind+':'+id)===(n.view==='archive');}
