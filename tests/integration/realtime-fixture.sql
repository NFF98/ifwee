-- 只供隔離 PostgreSQL CI：不代表真實 WebSocket 或 Supabase Realtime。
create schema realtime;
create table realtime.messages(topic text,extension text,payload jsonb);
alter table realtime.messages enable row level security;
grant usage on schema realtime to authenticated;
grant select on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select current_setting('ifwee.test.topic',true) $$;
create function realtime.send(payload jsonb,event text,topic text,private boolean) returns void language sql as $$
 insert into realtime.messages values(topic,'broadcast',payload)
$$;
