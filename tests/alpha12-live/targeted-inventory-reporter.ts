import {writeFileSync} from 'node:fs';
import type {FullConfig, Reporter, Suite} from '@playwright/test/reporter';
import {acceptanceProject,gateProject} from './run-paths';

// Inventory must come from Playwright's structured suite, never localized terminal text.
export default class TargetedInventoryReporter implements Reporter {
 onBegin(_config:FullConfig,suite:Suite){
  const file=process.env.IFWEE_TARGET_INVENTORY_FILE;
  if(!file)throw new Error('Missing inventory output path');
  const tests=suite.allTests();
  const ids=tests.filter(t=>t.parent.project()?.name===acceptanceProject)
   .map(t=>/^TC[0-9]{3}(?= )/.exec(t.title)?.[0]??'UNEXPECTED');
  const gateCount=tests.filter(t=>t.parent.project()?.name===gateProject).length;
  writeFileSync(file,JSON.stringify({ids,gateCount,total:tests.length}),'utf8');
 }
 printsToStdio(){return false;}
}
