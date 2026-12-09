-- 隔離 PostgreSQL：實際交易、角色權限、政策與安全投影。
begin;
do $$
declare
 a constant uuid := '00000000-0000-4000-8000-000000000001';
 b constant uuid := '00000000-0000-4000-8000-000000000002';
 outsider constant uuid := '00000000-0000-4000-8000-000000000003';
 g uuid;
 proposal uuid := gen_random_uuid();
 next_proposal uuid := gen_random_uuid();
 operation uuid := gen_random_uuid();
 deadline bigint := floor(extract(epoch from clock_timestamp() + interval '1 hour')*1000);
 draft jsonb;
 ballot jsonb;
 result jsonb;
begin
 insert into public.profiles(id,display_name) values(a,'甲'),(b,'乙'),(outsider,'外人') on conflict do nothing;
 insert into public.groups(owner_id,name) values(a,'合作驗收') returning id into g;
 insert into public.group_members(group_id,user_id,role) values(g,a,'owner'),(g,b,'member');

 if has_function_privilege('authenticated','public.ifwee_cooperation(uuid,text,jsonb)','EXECUTE')
    or has_function_privilege('anon','public.ifwee_cooperation(uuid,text,jsonb)','EXECUTE')
    or has_table_privilege('authenticated','ifwee_private.cooperation_proposals','SELECT')
    or has_table_privilege('service_role','ifwee_private.cooperation_proposals','UPDATE') then
  raise exception 'FAIL: direct table or RPC permissions';
 end if;
 draft := jsonb_build_object('groupId',g,'proposalId',proposal,'title','安排接送','summary','需要六個座位',
  'policy',jsonb_build_object('kind','proposer_plus_one'),'deadline',deadline,
  'goal',jsonb_build_object('kind','resource','name','座位','amount',6));
 perform public.ifwee_cooperation(a,'propose',draft);
 result := public.ifwee_cooperation(b,'list',jsonb_build_object('groupId',g))->0;
 if result->>'status' is distinct from 'pending' or result->>'roundId' is not null
    or result->>'myVote' is not null or not (result->'allowedActions' ? 'accept') then
  raise exception 'FAIL: proposal activated without independent consent %',result;
 end if;
 if (public.ifwee_cooperation(a,'propose',draft)->>'replayed')::boolean is distinct from true then
  raise exception 'FAIL: proposal replay';
 end if;
 begin
  perform public.ifwee_cooperation(a,'propose',draft||jsonb_build_object('title','改掉目標'));
  raise exception 'FAIL: accepted altered replay';
 exception when raise_exception then
  if sqlerrm <> 'OPERATION_CONFLICT' then raise; end if;
 end;
 begin
  perform public.ifwee_cooperation(outsider,'list',jsonb_build_object('groupId',g));
  raise exception 'FAIL: outsider read';
 exception when insufficient_privilege then null;
 end;

 ballot := jsonb_build_object('groupId',g,'proposalId',proposal,'operationId',operation,'expectedRevision',0,'decision','accept');
 perform public.ifwee_cooperation(b,'respond',ballot);
 result := public.ifwee_cooperation(a,'list',jsonb_build_object('groupId',g))->0;
 if result->>'status' is distinct from 'active' or result->>'roundId' is null
    or result->>'revision' is distinct from '1' then
  raise exception 'FAIL: valid ballot did not activate round %',result;
 end if;
 if (public.ifwee_cooperation(b,'respond',ballot)->>'replayed')::boolean is distinct from true then
  raise exception 'FAIL: ballot replay';
 end if;
 begin
  perform public.ifwee_cooperation(b,'respond',ballot||jsonb_build_object('decision','decline'));
  raise exception 'FAIL: accepted altered ballot';
 exception when raise_exception then
  if sqlerrm <> 'OPERATION_CONFLICT' then raise; end if;
 end;
 begin
  perform public.ifwee_cooperation(a,'cancel',ballot-'decision'||jsonb_build_object('operationId',gen_random_uuid()));
  raise exception 'FAIL: stale cancellation';
 exception when serialization_failure then null;
 end;
 perform public.ifwee_cooperation(a,'cancel',ballot-'decision'||jsonb_build_object('operationId',gen_random_uuid(),'expectedRevision',1));

 draft := draft||jsonb_build_object('proposalId',next_proposal,'policy',jsonb_build_object('kind','all'));
 perform public.ifwee_cooperation(a,'propose',draft);
 perform public.ifwee_cooperation(b,'respond',ballot||jsonb_build_object('proposalId',next_proposal,'decision','decline'));
 result := public.ifwee_cooperation(a,'list',jsonb_build_object('groupId',g));
 if not exists(select from jsonb_array_elements(result) as row where row->>'id'=next_proposal::text
    and row->>'status'='declined' and row->>'roundId' is null) then
  raise exception 'FAIL: unanimous policy ignored decline';
 end if;

 next_proposal := gen_random_uuid();
 perform public.ifwee_cooperation(a,'propose',draft||jsonb_build_object('proposalId',next_proposal));
 update public.group_members set status='left' where group_id=g and user_id=b;
 update public.group_members set status='active' where group_id=g and user_id=b;
 result := public.ifwee_cooperation(b,'list',jsonb_build_object('groupId',g));
 if not exists(select from jsonb_array_elements(result) as row where row->>'id'=next_proposal::text
    and row->>'status'='roster_changed' and row->>'roundId' is null) then
  raise exception 'FAIL: membership generation did not invalidate proposal';
 end if;

 next_proposal := gen_random_uuid();
 perform public.ifwee_cooperation(a,'propose',draft||jsonb_build_object('proposalId',next_proposal));
 update ifwee_private.cooperation_proposals set deadline_ms=floor(extract(epoch from clock_timestamp())*1000)-1
 where id=next_proposal;
 result := public.ifwee_cooperation(b,'list',jsonb_build_object('groupId',g));
 if not exists(select from jsonb_array_elements(result) as row where row->>'id'=next_proposal::text
    and row->>'status'='expired' and row->>'roundId' is null) then
  raise exception 'FAIL: expired proposal can still activate';
 end if;
 if exists(select from realtime.messages where topic='group:'||g::text and
    (payload ? 'title' or payload ? 'summary' or payload ? 'decision')) then
  raise exception 'FAIL: broadcast contains proposal or vote content';
 end if;
 raise notice 'PASS Alpha proposal: explicit consent, terminal decline, expiry, roster change, isolation, CAS, replay, minimal notifications';
end $$;
rollback;
