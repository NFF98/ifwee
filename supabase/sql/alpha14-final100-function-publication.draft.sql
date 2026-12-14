-- Apply only after reviewed graph/typed persistence and the scoped discovery draft.
-- A pending asset has no row in either runtime version catalog.
begin;

create table ifwee_private.function_factory_reviews (
 kind text not null check (kind in ('graph','typed')),
 candidate_id uuid not null,
 raw_source text not null check (octet_length(raw_source) between 1 and 65536),
 source_hash text generated always as (encode(extensions.digest(raw_source,'sha256'),'hex')) stored,
 content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
 content jsonb not null check (jsonb_typeof(content)='object' and octet_length(content::text)<=65536),
 staged_by uuid not null,
 staged_at timestamptz not null default clock_timestamp(),
 verifier_id uuid,
 verified_at timestamptz,
 manifest text check (octet_length(manifest) between 1 and 4096),
 evidence_hash text generated always as (encode(extensions.digest(manifest,'sha256'),'hex')) stored,
 approved_by uuid,
 approved_at timestamptz,
 scope jsonb,
 review_options jsonb,
 revoked_at timestamptz,
 revoked_by uuid,
 primary key (kind,candidate_id),
 check (verifier_id is distinct from staged_by and approved_by is distinct from staged_by),
 check (approved_by is null or (verifier_id is not null and approved_by<>verifier_id))
);
create unique index function_factory_one_publication on ifwee_private.function_factory_reviews(kind,content_hash) where approved_by is not null;
alter table ifwee_private.function_factory_reviews enable row level security;
revoke all on ifwee_private.function_factory_reviews from public,anon,authenticated,service_role;

create function public.ifwee_factory_function(p_actor uuid,p_kind text,p_action text,p_candidate uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 review ifwee_private.function_factory_reviews%rowtype;
 job ifwee_private.graph_batch_jobs%rowtype;
 artifact jsonb;
 content_value jsonb;
 content_digest text;
 raw text;
 approved_groups uuid[];
 options jsonb;
begin
 perform from ifwee_private.discovery_factory_authorities where actor_id=p_actor and capability=p_action for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('graph','typed') or p_candidate is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_payload is null then
  -- The Edge precheck may read the immutable typed contract to validate approval labels.
  if p_action='approve' and p_kind='typed' then
   return (select jsonb_build_object('spec',content) from ifwee_private.function_factory_reviews
    where kind=p_kind and candidate_id=p_candidate);
  end if;
  return '{}'::jsonb;
 end if;
 if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='approve' then approved_groups:=ifwee_private.lock_factory_scope(p_payload->'scope'); end if;

 if p_action='stage' then
  raw:=p_payload->>'source';
  perform ifwee_private.factory_json(raw,65536);
  content_value:=p_payload#>(case when p_kind='graph' then '{prepared,candidate}' else '{prepared,spec}' end)::text[];
  content_digest:=p_payload#>>'{prepared,hash}';
  if p_kind='graph' then
   select * into job from ifwee_private.graph_batch_jobs where id=p_candidate;
   if not found then raise exception 'NOT_FOUND' using errcode='P0002'; end if;
   if job.status not in ('queued','running') and not exists(select from ifwee_private.function_factory_reviews
    where kind=p_kind and candidate_id=p_candidate and staged_by=p_actor and raw_source=raw) then
    raise exception 'REVISION_CONFLICT' using errcode='40001';
   end if;
  end if;
  insert into ifwee_private.function_factory_reviews(kind,candidate_id,raw_source,content_hash,content,staged_by)
   values(p_kind,p_candidate,raw,content_digest,content_value,p_actor) on conflict(kind,candidate_id) do nothing;
 end if;
 if p_action='evidence' then
  select * into review from ifwee_private.function_factory_reviews where kind=p_kind and candidate_id=p_candidate for share;
 else
  select * into review from ifwee_private.function_factory_reviews where kind=p_kind and candidate_id=p_candidate for update;
 end if;
 if not found then raise exception 'NOT_FOUND' using errcode='P0002'; end if;

 if p_action='stage' then
  if review.raw_source is distinct from raw or review.content_hash is distinct from content_digest
   or review.content is distinct from content_value or review.staged_by is distinct from p_actor then
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='attest' then
  if p_actor=review.staged_by then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  raw:=p_payload->>'manifest';
  artifact:=ifwee_private.factory_json(raw,4096);
  content_value:=p_payload#>(case when p_kind='graph' then '{result,candidate}' else '{result,spec}' end)::text[];
  if artifact - array['contract','kind','sourceHash','contentHash','schemaArtifactHash','behaviorArtifactHash','runtimeArtifactHash',
   'oracleHash','privacyArtifactHash','publicationOptionsHash','outcome'] <> '{}'
   or artifact->>'contract' is distinct from 'ifwee-function-evidence-v1' or artifact->>'kind' is distinct from p_kind
   or artifact->>'outcome' is distinct from 'verified' or artifact->>'sourceHash' is distinct from review.source_hash
   or artifact->>'contentHash' is distinct from review.content_hash or review.raw_source is distinct from p_payload->>'source'
   or content_value is distinct from review.content or p_payload#>>'{result,hash}' is distinct from review.content_hash
   or p_payload#>>'{result,status}' is distinct from 'needs_review'
   or not coalesce((artifact->'schemaArtifactHash')::text ~ '^"[0-9a-f]{64}"$'
    and (artifact->'behaviorArtifactHash')::text ~ '^"[0-9a-f]{64}"$'
    and (artifact->'runtimeArtifactHash')::text ~ '^"[0-9a-f]{64}"$',false) then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if p_kind='typed' then
   perform ifwee_private.factory_json(' {"cases":' || (p_payload->>'oracle') || '}',65536);
   if artifact->>'oracleHash' is null or artifact->>'oracleHash' is distinct from
    encode(extensions.digest(convert_to(p_payload->>'oracle','UTF8'),'sha256'),'hex')
    or not coalesce((artifact->'privacyArtifactHash')::text ~ '^"[0-9a-f]{64}"$'
      and (artifact->'publicationOptionsHash')::text ~ '^"[0-9a-f]{64}"$',false) then
    raise exception 'INVALID_INPUT' using errcode='22023';
   end if;
  elsif artifact ?| array['oracleHash','privacyArtifactHash','publicationOptionsHash'] then raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if review.manifest is null then
   if p_kind='graph' then
    artifact:=ifwee_private.graph_batch_claim(p_candidate);
    select * into job from ifwee_private.graph_batch_jobs where id=p_candidate;
    if job.requester_id=p_actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
    perform ifwee_private.graph_batch_review(p_candidate,review.content,(p_payload->'result') || jsonb_build_object(
     'independentSchema','PASS','sourceSha256',review.source_hash,'requestSha256',artifact->>'requestSha256',
     'evidenceSha256',encode(extensions.digest(convert_to(raw,'UTF8'),'sha256'),'hex')));
   end if;
   update ifwee_private.function_factory_reviews set manifest=raw,verifier_id=p_actor,verified_at=clock_timestamp()
    where kind=p_kind and candidate_id=p_candidate returning * into review;
  elsif review.manifest is distinct from raw or review.verifier_id is distinct from p_actor then
   raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='approve' then
  if p_actor=review.staged_by or p_actor=review.verifier_id then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if review.evidence_hash is null or p_payload->>'sourceHash' is distinct from review.source_hash
   or p_payload->>'contentHash' is distinct from review.content_hash or p_payload->>'evidenceHash' is distinct from review.evidence_hash then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  options:=p_payload-array['sourceHash','contentHash','evidenceHash','scope'];
  if p_kind='typed' and (options->>'privacyArtifactHash' is distinct from review.manifest::jsonb->>'privacyArtifactHash'
     or encode(extensions.digest(options::text,'sha256'),'hex') is distinct from review.manifest::jsonb->>'publicationOptionsHash') then
   raise exception 'INVALID_INPUT' using errcode='22023';
  end if;
  if review.approved_by is null then
   if not exists(select from public.profiles where id=p_actor) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   update ifwee_private.function_factory_reviews set approved_by=p_actor,approved_at=clock_timestamp(),
    scope=p_payload->'scope',review_options=options where kind=p_kind and candidate_id=p_candidate returning * into review;
   if p_kind='typed' then
    insert into ifwee_private.typed_versions(hash,spec,labels,reviewed_outputs,reviewed_by,privacy_review_sha)
     values(review.content_hash,review.content,options->'labels',array(select jsonb_array_elements_text(options->'reviewedOutputs')),
      p_actor,options->>'privacyArtifactHash');
    insert into ifwee_private.typed_grants(group_id,version_hash) select g,review.content_hash from unnest(approved_groups) g;
   else
    select * into job from ifwee_private.graph_batch_jobs where id=p_candidate for update;
    if not found or job.status<>'needs_review' or job.candidate is distinct from review.content
     or job.report->>'evidenceSha256' is distinct from review.evidence_hash
     or job.report->>'hash' is distinct from review.content_hash or not (job.group_id=any(approved_groups)) then
     raise exception 'REVISION_CONFLICT' using errcode='40001';
    end if;
    if job.requester_id=p_actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
    -- Legacy publication requires the requester to own each approved group.
    if exists(select from ifwee_private.graph_versions where hash=review.content_hash) then
     raise exception 'OPERATION_CONFLICT' using errcode='23505';
    end if;
    perform ifwee_private.publish_reviewed_graph(job.requester_id,p_actor,approved_groups,job.candidate,job.report);
    perform ifwee_private.graph_batch_publish(p_candidate,p_actor);
   end if;
  elsif review.approved_by is distinct from p_actor or review.scope is distinct from p_payload->'scope'
   or review.review_options is distinct from options then raise exception 'OPERATION_CONFLICT' using errcode='23505';
  end if;
 elsif p_action='revoke' then
  if p_payload - 'contentHash' <> '{}' or p_payload->>'contentHash' is distinct from review.content_hash
   or review.approved_by is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if review.revoked_at is null then
   if p_kind='typed' then
    update ifwee_private.typed_versions set status='revoked' where hash=review.content_hash and status='published';
   else
    update ifwee_private.graph_versions set status='revoked' where hash=review.content_hash and status='published';
   end if;
   update ifwee_private.function_factory_reviews set revoked_at=clock_timestamp(),revoked_by=p_actor
    where kind=p_kind and candidate_id=p_candidate returning * into review;
  end if;
 elsif p_action='evidence' and p_payload<>'{}' then raise exception 'INVALID_INPUT' using errcode='22023';
 end if;

 return jsonb_build_object('kind',review.kind,'candidateId',review.candidate_id,'content',review.content,
  'sourceHash',review.source_hash,'contentHash',review.content_hash,'evidenceHash',review.evidence_hash,
  'stage',case when review.revoked_at is not null then 'revoked' when review.approved_by is not null then 'published'
   when review.manifest is not null then 'validated' else 'needs_review' end,
  'stagedBy',review.staged_by,'stagedAt',review.staged_at,'verifierId',review.verifier_id,'verifiedAt',review.verified_at,
  'manifest',review.manifest,'reviewerId',review.approved_by,'approvedAt',review.approved_at,'scope',review.scope,
  'scopeHash',encode(extensions.digest(review.scope::text,'sha256'),'hex'),'reviewOptions',review.review_options,
  'revokedAt',review.revoked_at,'revokedBy',review.revoked_by);
exception
 when unique_violation then raise exception 'OPERATION_CONFLICT' using errcode='23505';
 when check_violation or not_null_violation or data_exception then raise exception 'INVALID_INPUT' using errcode='22023';
end $$;

-- Graph context already requires non-revoked grants on every read/write. Reuse that
-- fence and keep historical rows when the reviewed owner or roster changes.
create function ifwee_private.revoke_stale_graph_factory_grants() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update ifwee_private.graph_grants gr set revoked_at=clock_timestamp()
 from ifwee_private.function_factory_reviews review
 where gr.group_id=new.id and gr.revoked_at is null and review.approved_by is not null
  and review.kind='graph' and review.content_hash=gr.hash
  and review.scope ? new.id::text;
 return null;
end $$;
create trigger ifwee_stale_graph_factory_grants after update of owner_id,typed_roster_revision on public.groups
 for each row when (old.owner_id is distinct from new.owner_id or old.typed_roster_revision is distinct from new.typed_roster_revision)
 execute function ifwee_private.revoke_stale_graph_factory_grants();

create function ifwee_private.protect_factory_graph_grant() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.revoked_at is null and exists (
  select from ifwee_private.function_factory_reviews review
  where review.kind='graph' and review.content_hash=new.hash and review.approved_by is not null
   and (review.revoked_at is not null or not exists (
    select from public.groups g where g.id=new.group_id
     and review.scope->g.id::text=jsonb_build_object('ownerId',g.owner_id,'rosterRevision',g.typed_roster_revision::text,
      'memberIds',array(select user_id from public.group_members where group_id=g.id and status='active' order by user_id))
   ))
 ) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return new;
end $$;
create trigger ifwee_factory_graph_scope before insert or update on ifwee_private.graph_grants
 for each row execute function ifwee_private.protect_factory_graph_grant();

create function ifwee_private.typed_factory_in_scope(p_group uuid,p_hash text) returns boolean
language sql stable set search_path='' as $$
 select not exists (
  select from ifwee_private.function_factory_reviews review
  where review.kind='typed' and review.content_hash=p_hash and review.approved_by is not null and not exists (
   select from public.groups g where g.id=p_group
    and review.scope->g.id::text=jsonb_build_object('ownerId',g.owner_id,'rosterRevision',g.typed_roster_revision::text,
     'memberIds',array(select user_id from public.group_members where group_id=g.id and status='active' order by user_id))
  )
 )
$$;
create or replace function public.ifwee_typed_runtime(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; g uuid;
begin
 -- The existing runtime authorizes and locks the group in this transaction.
 -- Raising after a mismatched create rolls back that insert and its notification.
 snapshot:=ifwee_private.typed_runtime(p_actor,p_action,p_args);
 if p_action in ('catalog','prepare','create') then g:=(p_args->>'groupId')::uuid; end if;
 if p_action in ('prepare','create') and not ifwee_private.typed_factory_in_scope(g,p_args->>'hash') then
  raise exception 'TEMPLATE_REVOKED' using errcode='22023';
 end if;
 if p_action='catalog' then
  return jsonb_set(snapshot,'{templates}',(select coalesce(jsonb_agg(t.template order by t.position),'[]')
   from jsonb_array_elements(snapshot->'templates') with ordinality as t(template,position)
   where ifwee_private.typed_factory_in_scope(g,t.template->>'hash')));
 end if;
 return snapshot;
end $$;
revoke all on function ifwee_private.revoke_stale_graph_factory_grants(),ifwee_private.protect_factory_graph_grant(),ifwee_private.typed_factory_in_scope(uuid,text),
 ifwee_private.typed_runtime(uuid,text,jsonb),public.ifwee_typed_runtime(uuid,text,jsonb),
 public.ifwee_factory_function(uuid,text,text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ifwee_typed_runtime(uuid,text,jsonb),public.ifwee_factory_function(uuid,text,text,uuid,jsonb) to service_role;

commit;
