begin;

-- 現有知識版本沿用原本的契約。新增的排程算子只允許已驗證的參數。
create or replace function ifwee_private.valid_cooperation_knowledge(bundle jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 aliases jsonb := bundle#>'{semantic,freePickupAliases}';
begin
 if jsonb_typeof(aliases) is distinct from 'array' then return false; end if;
 return (
   bundle - array['semantic','function','interaction','operator'] = '{}'::jsonb
   and (bundle->'semantic')-array['freePickupAliases']='{}'::jsonb
   and bundle->'function' in ('{"discoveryTargets":"resources"}'::jsonb,'{"discoveryTargets":"resources-and-tasks"}'::jsonb)
   and bundle->'interaction' in ('{"entry":"statement-first"}'::jsonb,'{"entry":"fields-first"}'::jsonb)
   and (not bundle ? 'operator' or
    bundle->'operator' = '{"reservation":{"version":1,"intersection":"all","endpoint":"inclusive","placements":"all"}}'::jsonb)
   and jsonb_array_length(aliases) between 1 and 8
   and not exists(select from jsonb_array_elements(aliases) alias
    where jsonb_typeof(alias) <> 'string' or (alias#>>'{}') !~ '^[一-龥]{1,10}免費[一-龥]{1,10}$')
   and (select count(distinct alias) from jsonb_array_elements(aliases) alias)=jsonb_array_length(aliases)
 ) is true;
end
$$;
revoke all on function ifwee_private.valid_cooperation_knowledge(jsonb) from public,anon,authenticated,service_role;

commit;
