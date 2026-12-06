\set ON_ERROR_STOP on
-- 固定 SQL 測試資料，非 Function C / AI 輸出。測試在前面整合測試之後同 session 執行。
set role authenticated;
select set_config('request.jwt.claim.sub',current_setting('ifwee.test.owner'),false);
select public.ifwee_create_group('批次授權第二群組') as second_group \gset
select set_config('ifwee.test.second',:'second_group',false);
select public.ifwee_create_group('未獲授權群組') as third_group \gset
select set_config('ifwee.test.third',:'third_group',false);
reset role;
do $$ declare u uuid:=current_setting('ifwee.test.owner')::uuid; g uuid:=current_setting('ifwee.test.group')::uuid; g2 uuid:=current_setting('ifwee.test.second')::uuid; g3 uuid:=current_setting('ifwee.test.third')::uuid; v uuid; s jsonb; report jsonb; req uuid:=gen_random_uuid(); h text:=repeat('a',64); begin
 select jsonb_set(spec,'{templateKey}','"registry_test_metric"') into s from public.function_versions where template_key='sport_challenge';
 report:=jsonb_build_object('status','needs_review','sourceSha256',h,'independentSchema','PASS','template',s,'checks','["a","b","c","d","e","f"]'::jsonb);
 begin perform ifwee_private.publish_reviewed_metric(req,u,u,array[g,g2],s,h,h,report-'independentSchema','manual_spec');raise exception 'missing validation';exception when invalid_parameter_value then null;end;
 begin perform ifwee_private.publish_reviewed_metric(req,current_setting('ifwee.test.member')::uuid,u,array[g],s,h,h,report,'manual_spec');raise exception 'nonowner publication';exception when insufficient_privilege then null;end;
 v:=ifwee_private.publish_reviewed_metric(req,u,u,array[g,g2],s,h,h,report,'manual_spec');
 if ifwee_private.publish_reviewed_metric(req,u,u,array[g,g2],s,h,h,report,'manual_spec')<>v then raise exception 'publication replay';end if;
 begin perform ifwee_private.publish_reviewed_metric(req,u,u,array[g,g3],s,h,h,report,'manual_spec');raise exception 'changed grants';exception when unique_violation then null;end;
 if (select count(*) from public.generation_requests where id=req)<>1 or (select count(*) from public.template_group_grants where version_id=v)<>2 then raise exception 'atomic publication';end if;
 perform set_config('ifwee.test.shared_version',v::text,false);
end $$;
\echo PASS admin validated publication, group owner approval, idempotency
set role service_role;
do $$ declare u uuid:=current_setting('ifwee.test.owner')::uuid; g uuid:=current_setting('ifwee.test.group')::uuid; g2 uuid:=current_setting('ifwee.test.second')::uuid; g3 uuid:=current_setting('ifwee.test.third')::uuid; v uuid:=current_setting('ifwee.test.shared_version')::uuid; i1 uuid:=gen_random_uuid();i2 uuid:=gen_random_uuid();d bigint:=floor(extract(epoch from clock_timestamp()+interval '1 day')*1000)::bigint; begin
 if jsonb_array_length(public.ifwee_runtime_catalog(u,g)->'templates')<>3 or jsonb_array_length(public.ifwee_runtime_catalog(u,g2)->'templates')<>3 or jsonb_array_length(public.ifwee_runtime_catalog(u,g3)->'templates')<>2 then raise exception 'grant catalog isolation';end if;
 perform public.ifwee_runtime_create(u,g,v,i1,d);
 perform public.ifwee_runtime_create(u,g2,v,i2,d);
 if public.ifwee_runtime_load(u,i2,null)->'state'->'entries'<>'[]'::jsonb then raise exception 'instance data carried';end if;
 begin perform public.ifwee_runtime_create(u,g3,v,gen_random_uuid(),d);raise exception 'unauthorized create';exception when no_data_found then null;end;
 begin perform spec from public.function_versions;raise exception 'service direct table access';exception when insufficient_privilege then null;end;
 begin perform ifwee_private.publish_reviewed_metric(null,null,null,null,null,null,null,null,null);raise exception 'service can publish';exception when insufficient_privilege then null;end;
end $$;
\echo PASS two granted groups, fresh instance, ungranted denied, service publish denied
reset role;
set role authenticated;
do $$ begin
 begin perform * from public.generation_requests;raise exception 'direct review data';exception when insufficient_privilege then null;end;
 begin perform * from public.template_group_grants;raise exception 'direct grants';exception when insufficient_privilege then null;end;
 begin perform ifwee_private.publish_reviewed_metric(null,null,null,null,null,null,null,null,null);raise exception 'client publish';exception when insufficient_privilege then null;end;
end $$;
\echo PASS authenticated cannot publish or inspect review data
reset role;
do $$ declare v uuid:=current_setting('ifwee.test.shared_version')::uuid;g uuid:=current_setting('ifwee.test.group')::uuid;u uuid:=current_setting('ifwee.test.owner')::uuid;begin
 begin update public.function_versions set spec=jsonb_set(spec,'{title}','"tampered"') where id=v;raise exception 'template mutable';exception when invalid_parameter_value then null;end;
 update public.function_versions set status='revoked' where id=v;
 if jsonb_array_length(public.ifwee_runtime_catalog(u,g)->'templates')<>2 then raise exception 'revoked visible';end if;
 begin perform public.ifwee_runtime_create(u,g,v,gen_random_uuid(),floor(extract(epoch from now()+interval '1 day')*1000)::bigint);raise exception 'revoked new instance';exception when no_data_found then null;end;
end $$;
\echo PASS published version immutable, revocation stops reuse
