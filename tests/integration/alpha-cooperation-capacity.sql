-- 本機 PostgreSQL，真實訊息與提議交易。測試身分及 Realtime 為隔離替身。
begin;
do $$
declare
 n integer;
 users uuid[];
 member uuid;
 owner uuid;
 g uuid;
 sent jsonb;
 message_page jsonb;
 proposal jsonb;
 timings double precision[];
 started timestamptz;
 p50 double precision;
 p95 double precision;
 max_ms double precision;
begin
 foreach n in array array[12,20,30,50,100,200] loop
  users:=array(select gen_random_uuid() from generate_series(1,n));
  owner:=users[1];
  insert into auth.users(id) select unnest(users);
  insert into public.profiles(id,display_name) select unnest(users),'容量測試';
  insert into public.groups(owner_id,name) values(owner,'隔離容量測試') returning id into g;
  insert into public.group_members(group_id,user_id,role)
   select g,id,case when id=owner then 'owner' else 'member' end from unnest(users) id;
  timings:='{}';
  foreach member in array users loop
   perform set_config('request.jwt.claim.sub',member::text,true);
   started:=clock_timestamp();
   sent:=public.ifwee_send_message(g,gen_random_uuid(),'容量測試訊息');
   timings:=array_append(timings,extract(epoch from clock_timestamp()-started)*1000);
   if sent->>'seq' is null then raise exception 'FAIL: lost message at % members',n; end if;
  end loop;
  select percentile_cont(.5) within group(order by ms),percentile_cont(.95) within group(order by ms),max(ms)
   into p50,p95,max_ms from unnest(timings) ms;
  message_page:=public.ifwee_list_messages(g,0,100);
  if n>100 then
   if not (message_page->>'hasMore')::boolean then raise exception 'FAIL: lost pagination'; end if;
   message_page:=public.ifwee_list_messages(g,(message_page->>'nextCursor')::bigint,100);
  end if;
  if (message_page->>'nextCursor')::integer<>n then raise exception 'FAIL: missing authoritative message sequence'; end if;
  perform public.ifwee_cooperation(owner,'propose',jsonb_build_object(
   'groupId',g,'proposalId',gen_random_uuid(),'title','共同行程','summary','容量驗收',
   'goal',jsonb_build_object('kind','activity','totalCost',n,'minParticipants',n,'maxParticipants',n),
   'policy',jsonb_build_object('kind','owner_only'),'deadline',floor(extract(epoch from clock_timestamp()+interval '1 hour')*1000)
  ));
  proposal:=public.ifwee_cooperation(users[n],'list',jsonb_build_object('groupId',g))->0;
  if (proposal->>'eligibleCount')::integer is distinct from n or proposal->>'roundId' is null then
   raise exception 'FAIL: truncated roster or missing round at % members',n;
  end if;
  raise notice '%',jsonb_build_object('participants',n,'messageCount',n,'sendP50Ms',round(p50::numeric,4),
   'sendP95Ms',round(p95::numeric,4),'sendMaxMs',round(max_ms::numeric,4),'eligibleCount',n);
 end loop;
end $$;
rollback;
