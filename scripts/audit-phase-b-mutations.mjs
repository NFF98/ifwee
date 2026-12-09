import {spawnSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const work=mkdtempSync(join(tmpdir(),'ifwee-phase-b-mutations-'));
const tests='tests/unit/robust-phase-b.test.mjs';
for(const directory of ['packages','schemas','fixtures/graph-v02'])cpSync(join(root,directory),join(work,directory),{recursive:true});
mkdirSync(join(work,'apps/web/src'),{recursive:true});
cpSync(join(root,'apps/web/src/graph-discovery.ts'),join(work,'apps/web/src/graph-discovery.ts'));
mkdirSync(join(work,'tests/unit'),{recursive:true});
cpSync(join(root,tests),join(work,tests));
writeFileSync(join(work,'package.json'),'{"type":"module"}');

const mutants=[
 {id:'missing_forbidden_gate',file:'apps/web/src/graph-discovery.ts',
  before:'&&[...forbidden].every(output=>!available.has(output))',after:'',
  test:'檢索建議'},
 {id:'single_round_only',file:'packages/batch-factory/card-factory.ts',
  before:'const exactSearch=h.size<=12;',after:'const exactSearch=false;',
  test:'全部四候選'},
 {id:'ignore_column_width',file:'packages/batch-factory/card-factory.ts',
  before:'<=columnWidth);',after:'<=Infinity);',
  test:'布局扣除'},
 {id:'ignore_failed_oracle',file:'packages/batch-factory/typed-factory.ts',
  before:'if(agrees(spec,cases[fixture]!,bindings))continue;',after:'if((agrees(spec,cases[fixture]!,bindings),true))continue;',
  test:'有限域客製'},
];

function run(pattern){
 const args=['--experimental-strip-types','--test'];
 if(pattern)args.push('--test-name-pattern',pattern);
 const child=spawnSync(process.execPath,[...args,tests],{cwd:work,encoding:'utf8'});
 if(child.error)throw child.error;
 return {status:child.status,output:child.stdout+child.stderr};
}

const original=run();
if(original.status!==0)throw Error(original.output);
const report=[];
for(const {id,file,before,after,test} of mutants){
 const path=join(work,file);
 const source=readFileSync(path,'utf8');
 if(source.split(before).length!==2)throw Error('變異目標已變更 '+id);
 writeFileSync(path,source.replace(before,after));
 const result=run(test);
 writeFileSync(path,source);
 const detected=result.status===1&&/ERR_ASSERTION/.test(result.output)&&/# fail 1\b/.test(result.output);
 if(!detected)console.error(id,result.output);
 report.push({id,detected});
}
console.log(JSON.stringify({mutants:report}));
if(report.some(item=>!item.detected))process.exitCode=1;
