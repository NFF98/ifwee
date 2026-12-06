\set ON_ERROR_STOP on
-- Registry 既有版本不變；單一實例可由受驗證的聊天草稿產生不同 title/config。
set role service_role;
do $$ declare u uuid:=current_setting('ifwee.test.owner')::uuid; g uuid:=current_setting('ifwee.test.group')::uuid; v uuid; s jsonb; i uuid:=gen_random_uuid();d bigint:=floor(extract(epoch from clock_timestamp()+interval '1 day')*1000)::bigint; snap jsonb; next_state jsonb; result jsonb; op uuid:=gen_random_uuid();begin
 select (x->>'id')::uuid,x->'spec' into v,s from jsonb_array_elements(public.ifwee_runtime_catalog(u,g)->'templates') x where x->'spec'->>'templateKey'='conditional_activity';
 s:=jsonb_set(jsonb_set(jsonb_set(s,'{title}','"網球活動"'),'{ui,0,label}','"網球活動"'),'{config}','{"totalCost":1600,"minParticipants":2,"maxParticipants":4}');
 perform public.ifwee_runtime_create_derived(u,g,v,i,d,s);
 if public.ifwee_runtime_create_derived(u,g,v,i,d,s)->>'instanceId'<>i::text then raise exception 'derived replay';end if;
 snap:=public.ifwee_runtime_load(u,i,null);
 if snap->'state'->'template'<>s or snap->'state'->'config'<>s->'config' then raise exception 'derived state';end if;
 if not exists(select 1 from jsonb_array_elements(public.ifwee_runtime_catalog(u,g)->'instances') x where x->>'id'=i::text and x->>'title'='網球活動') then raise exception 'derived title not visible';end if;
 begin perform public.ifwee_runtime_create_derived(u,g,v,gen_random_uuid(),d,jsonb_set(s,'{program}','{}'));raise exception 'program changed';exception when invalid_parameter_value then null;end;
 begin perform public.ifwee_runtime_create_derived(u,g,v,i,d,jsonb_set(jsonb_set(s,'{title}','"桌球活動"'),'{ui,0,label}','"桌球活動"'));raise exception 'replay changed';exception when unique_violation then null;end;
 next_state:=jsonb_set(snap->'state','{revision}','1');
 result:=jsonb_build_object('ok',true,'operationId',op,'revision',1,'projection',jsonb_build_object('revision',1,'proposalRevision',0,'title','網球活動','config',s->'config','solution',null,'confirmed','[]'::jsonb,'ranking','[]'::jsonb,'participants','[]'::jsonb,'status','collecting'));
 perform public.ifwee_runtime_commit(u,i,op,repeat('a',64),0,snap->'members',next_state,result);
 if public.ifwee_runtime_load(u,i,null)->'state'->'template'<>s then raise exception 'derived template lost';end if;
 begin perform public.ifwee_runtime_create_derived(current_setting('ifwee.test.outsider')::uuid,g,v,gen_random_uuid(),d,s);raise exception 'outsider derived';exception when insufficient_privilege then null;end;
end $$;
\echo PASS derived instance title/config, no arbitrary program, replay and commit integrity
reset role;
set role authenticated;
do $$ begin
 begin perform public.ifwee_runtime_create_derived(null,null,null,null,null,null);raise exception 'client bypass';exception when insufficient_privilege then null;end;
end $$;
\echo PASS derived RPC client denied
reset role;
