begin;

create function ifwee_private.valid_cooperation_knowledge(bundle jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 aliases jsonb := bundle#>'{semantic,freePickupAliases}';
begin
 if jsonb_typeof(aliases) is distinct from 'array' then return false; end if;
 return (
   bundle - array['semantic','function','interaction'] = '{}'::jsonb
   and (bundle->'semantic')-array['freePickupAliases']='{}'::jsonb
   and bundle->'function' in ('{"discoveryTargets":"resources"}'::jsonb,'{"discoveryTargets":"resources-and-tasks"}'::jsonb)
   and bundle->'interaction' in ('{"entry":"statement-first"}'::jsonb,'{"entry":"fields-first"}'::jsonb)
   and jsonb_array_length(aliases) between 1 and 8
   and not exists(select from jsonb_array_elements(aliases) alias
    where jsonb_typeof(alias) <> 'string' or (alias#>>'{}') !~ '^[一-龥]{1,10}免費[一-龥]{1,10}$')
   and (select count(distinct alias) from jsonb_array_elements(aliases) alias)=jsonb_array_length(aliases)
 ) is true;
end
$$;
revoke all on function ifwee_private.valid_cooperation_knowledge(jsonb) from public,anon,authenticated,service_role;

alter table ifwee_private.cooperation_discovery_versions
 drop constraint cooperation_discovery_versions_spec_check1,
 add constraint cooperation_discovery_version_contract check (
  spec ?& array['semanticVersion','maxQuestions','questionCost','openOptions','minRemainingMinutes']
  and spec - array['semanticVersion','maxQuestions','questionCost','openOptions','minRemainingMinutes','bundle'] = '{}'::jsonb
  and (not spec ? 'bundle' or (goal_kind='composition' and ifwee_private.valid_cooperation_knowledge(spec->'bundle')))
 );

-- 以已驗證的服務入口重用輪次權限及版本檢查，回傳額外詢問資格給 Edge。
alter function public.ifwee_cooperation_round(uuid,text,jsonb) set schema ifwee_private;
revoke all on function ifwee_private.ifwee_cooperation_round(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.ifwee_cooperation_round(p_actor uuid,p_action text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 snapshot jsonb := ifwee_private.ifwee_cooperation_round(p_actor,p_action,p_args);
begin
 if p_action<>'load' then return snapshot; end if;
 return snapshot || jsonb_build_object('deferredActors',(
  select coalesce(jsonb_agg(actor_id),'[]'::jsonb) from (
   select distinct actor_id from ifwee_private.cooperation_round_operations
   where round_id=(p_args->>'roundId')::uuid and revision=(snapshot->>'revision')::int
    and not inquiry_answer and inquiry_request_hash is not null
  ) deferred
 ));
end
$$;
revoke all on function public.ifwee_cooperation_round(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ifwee_cooperation_round(uuid,text,jsonb) to service_role;

commit;
