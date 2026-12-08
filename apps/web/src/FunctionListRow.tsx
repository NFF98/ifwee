import type {FunctionNavigation} from './function-navigation';
export function FunctionListRow({id,title,disabled,openDisabled=false,open,navigation,kind}:{id:string;title:string;disabled:boolean;openDisabled?:boolean;open:()=>void;navigation?:FunctionNavigation;kind:string}){
 const archived=navigation?.view==='archive';
 return <div className="function-list-row"><button className="secondary function-open" type="button" disabled={disabled||archived||openDisabled} onClick={()=>{open();navigation?.onOpen();}}>{title}<span aria-hidden="true"> ›</span></button>{navigation&&<button className="text-button archive-action" type="button" disabled={disabled&&!archived} aria-label={(archived?'還原 ':'封存 ')+title} onClick={()=>navigation.onArchive(kind+':'+id,!archived)}>{archived?'還原':'封存'}</button>}</div>;
}
