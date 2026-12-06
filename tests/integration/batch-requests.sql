\set ON_ERROR_STOP on
select set_config('ifwee.test.batch_hash',encode(extensions.digest('Synthetic metric request','sha256'),'hex'),false);
select set_config('ifwee.test.batch_diff_hash',encode(extensions.digest('different','sha256'),'hex'),false);
set role service_role;
do $ declare u uuid:=current_setting('ifwee.test.owner')::uuid;g uuid:=current_setting('ifwee.test.group')::uuid;i uuid:=gen_random_uuid();s text:='Synthetic metric request';h text:=current_setting('ifwee.test.batch_hash');begin
 perform public.ifwee_batch_submit(u,g,i,s,h);
 if public.ifwee_batch_submit(u,g,i,s,h)->>'status'<>'queued' then raise exception 'queue replay';end if;
 if jsonb_array_length(public.ifwee_batch_list(u,g))<>1 then raise exception 'queue list';end if;
 begin perform public.ifwee_batch_submit(u,g,i,'different',current_setting('ifwee.test.batch_diff_hash'));raise exception 'conflicting request';exception when unique_violation then null;end;
 begin perform public.ifwee_batch_submit(current_setting('ifwee.test.outsider')::uuid,g,gen_random_uuid(),s,h);raise exception 'outsider submit';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_batch_submit(u,g,gen_random_uuid(),s,repeat('a',64));raise exception 'bad hash';exception when invalid_parameter_value then null;end;
 begin perform ifwee_private.batch_transition(i,'running');raise exception 'service transition';exception when insufficient_privilege then null;end;
 begin perform description from public.batch_jobs;raise exception 'service table read';exception when insufficient_privilege then null;end;
 begin perform public.ifwee_batch_list(current_setting('ifwee.test.outsider')::uuid,g);raise exception 'outsider list';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.ifwee_batch_list(u,current_setting('ifwee.test.second')::uuid))<>0 then raise exception 'other group leaked';end if;
 perform public.ifwee_batch_submit(u,g,gen_random_uuid(),s,h);
 perform public.ifwee_batch_submit(u,g,gen_random_uuid(),s,h);
 begin perform public.ifwee_batch_submit(u,g,gen_random_uuid(),s,h);raise exception 'quota bypass';exception when invalid_parameter_value then if sqlerrm<>'RATE_LIMITED' then raise;end if;end;
 perform set_config('ifwee.test.batch_id',i::text,false);
end $$;
\echo PASS consent-queue storage, owner authorization, idempotency, service isolation
reset role;
do $$ declare i uuid:=current_setting('ifwee.test.batch_id')::uuid;u uuid:=current_setting('ifwee.test.owner')::uuid;g uuid:=current_setting('ifwee.test.group')::uuid;s jsonb;h text:=repeat('c',64);rep jsonb;v uuid;begin
 select jsonb_set(spec,'{templateKey}','"batch_job_test_metric"') into s from public.function_versions where template_key='sport_challenge';
 rep:=jsonb_build_object('status','needs_review','sourceSha256',h,'independentSchema','PASS','template',s,'checks','["a","b","c","d","e","f"]'::jsonb);
 begin perform ifwee_private.batch_publish(i,u,array[g],'manual_spec');raise exception 'unreviewed published';exception when invalid_parameter_value then null;end;
 perform ifwee_private.batch_transition(i,'running');
 begin perform ifwee_private.batch_transition(i,'needs_review',s,h,rep-'independentSchema');raise exception 'validation skipped';exception when invalid_parameter_value then null;end;
 perform ifwee_private.batch_transition(i,'needs_review',s,h,rep);
 if not exists(select 1 from jsonb_array_elements(public.ifwee_batch_list(u,g)) x where x->>'id'=i::text and x->'candidate'=s) then raise exception 'candidate hidden';end if;
 v:=ifwee_private.batch_publish(i,u,array[g],'manual_spec');
 if ifwee_private.batch_publish(i,u,array[g],'manual_spec')<>v then raise exception 'publication replay';end if;
 if not exists(select 1 from jsonb_array_elements(public.ifwee_batch_list(u,g)) x where x->>'id'=i::text and x->>'templateVersionId'=v::text) then raise exception 'published receipt';end if;
end $$;
\echo PASS manual review transition, publication gate, idempotency, result visibility
set role authenticated;
do $$ begin
 begin perform public.ifwee_batch_list(null,null);raise exception 'direct client list';exception when insufficient_privilege then null;end;
 begin perform description from public.batch_jobs;raise exception 'direct client table';exception when insufficient_privilege then null;end;
end $$;
\echo PASS client batch RPC and private table denied
reset role;
