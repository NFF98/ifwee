import {readFileSync} from 'node:fs';

export function isolatedSqlFiles(verifyPolicies=false){
 return [
  'tests/integration/postgres-auth-fixture.sql',
  'supabase/sql/messenger-foundation.sql',
  'tests/integration/realtime-fixture.sql',
  'supabase/sql/messenger-messages.sql',
  'supabase/sql/runtime-persistence.sql',
  'supabase/sql/batch-registry.sql',
  'supabase/sql/chat-derived.sql',
  'supabase/sql/graph-factory-persistence.sql',
  'supabase/sql/graph-batch-queue.sql',
  'supabase/sql/typed-runtime-persistence.sql',
  'supabase/migrations/20261209134722_alpha_cooperation_proposals.sql',
  ...(verifyPolicies?['tests/integration/alpha-cooperation-proposals.sql']:[]),
  'supabase/migrations/20261209220456_alpha_cooperation_rounds.sql',
  'supabase/migrations/20261210050404_alpha12_discovery_registry.sql',
  'supabase/migrations/20261210061008_alpha12_approved_knowledge.sql',
  'supabase/migrations/20261213003312_alpha13_version_and_success.sql',
  'supabase/migrations/20261213003619_alpha13_analysis_consent.sql',
  'supabase/migrations/20261213005102_alpha13_participant_scope.sql',
  'supabase/migrations/20261213015134_alpha13_operator_knowledge.sql',
  'supabase/migrations/20261213053208_alpha13_withdrawal_version.sql',
  ...(verifyPolicies?['tests/integration/alpha-cooperation-capacity.sql']:[]),
 ];
}
export async function createIsolatedPostgres(moduleUrl,verifyPolicies=false){
 const {PGlite}=await import(moduleUrl);
 const {pgcrypto}=await import(new URL('./contrib/pgcrypto.js',moduleUrl).href);
 const db=new PGlite({extensions:{pgcrypto}});
 for(const path of isolatedSqlFiles(verifyPolicies))await db.exec(readFileSync(path,'utf8'));
 return db;
}
