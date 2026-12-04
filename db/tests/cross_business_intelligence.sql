-- Privacy and aggregation regression test for cross-business intelligence.
-- Safe to run in the Supabase SQL editor; all fixtures and config changes roll back.

begin;

insert into auth.users (id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('f0000000-0000-4000-8000-000000000011','authenticated','authenticated','intel-a@example.invalid','','{}'::jsonb,'{}'::jsonb,now(),now()),
('f0000000-0000-4000-8000-000000000012','authenticated','authenticated','intel-b@example.invalid','','{}'::jsonb,'{}'::jsonb,now(),now()),
('f0000000-0000-4000-8000-000000000013','authenticated','authenticated','intel-c@example.invalid','','{}'::jsonb,'{}'::jsonb,now(),now());

insert into public.businesses(id,owner_id,name,business_type) values
('f1000000-0000-4000-8000-000000000011','f0000000-0000-4000-8000-000000000011','Intel A','retail'),
('f1000000-0000-4000-8000-000000000012','f0000000-0000-4000-8000-000000000012','Intel B','retail'),
('f1000000-0000-4000-8000-000000000013','f0000000-0000-4000-8000-000000000013','Intel C','retail');

update public.platform_config
set intelligence_enabled=true,
    intelligence_min_businesses=3,
    intelligence_min_campaign_days=1,
    intelligence_lookback_days=90,
    intelligence_pattern_ttl_days=30
where id=true;

insert into public.campaigns(id,business_id,created_by,provider,name,objective,status,budget_minor,reserved_minor,currency) values
('f2000000-0000-4000-8000-000000000011','f1000000-0000-4000-8000-000000000011','f0000000-0000-4000-8000-000000000011','superclerk','Intel campaign A','traffic','active',10000,0,'USD'),
('f2000000-0000-4000-8000-000000000012','f1000000-0000-4000-8000-000000000012','f0000000-0000-4000-8000-000000000012','superclerk','Intel campaign B','traffic','active',10000,0,'USD'),
('f2000000-0000-4000-8000-000000000013','f1000000-0000-4000-8000-000000000013','f0000000-0000-4000-8000-000000000013','superclerk','Intel campaign C','traffic','active',10000,0,'USD');

insert into public.campaign_performance(business_id,campaign_id,date,impressions,reach,clicks,landing_page_views,spend_minor,results,frequency,raw_metrics) values
('f1000000-0000-4000-8000-000000000011','f2000000-0000-4000-8000-000000000011',current_date-1,1000,900,20,10,500,2,1.5,'{}'::jsonb),
('f1000000-0000-4000-8000-000000000012','f2000000-0000-4000-8000-000000000012',current_date-1,2000,1800,30,15,700,3,1.6,'{}'::jsonb),
('f1000000-0000-4000-8000-000000000013','f2000000-0000-4000-8000-000000000013',current_date-1,1500,1300,25,12,600,2,1.7,'{}'::jsonb);

insert into public.business_intelligence_preferences(business_id,share_anonymized_campaign_data,consent_version,consented_at) values
('f1000000-0000-4000-8000-000000000011',true,'test-v1',now()),
('f1000000-0000-4000-8000-000000000012',true,'test-v1',now()),
('f1000000-0000-4000-8000-000000000013',true,'test-v1',now());

do $test$
declare n integer;
begin
  select count(*) into n
  from public.intelligence_patterns
  where published=true and business_type_key='retail';
  if n <> 3 then
    raise exception 'expected 3 aggregate patterns, got %', n;
  end if;
end $test$;

-- A signed-in owner can read only their own consent row; published
-- aggregate patterns contain no source business identifiers.
select set_config('request.jwt.claim.sub', 'f0000000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;

do $test$
declare n integer;
begin
  select count(*) into n
  from public.business_intelligence_preferences
  where business_id in (
    'f1000000-0000-4000-8000-000000000011',
    'f1000000-0000-4000-8000-000000000012',
    'f1000000-0000-4000-8000-000000000013'
  );
  if n <> 1 then
    raise exception 'cross-business consent rows leaked: %', n;
  end if;

  select count(*) into n
  from public.intelligence_patterns
  where business_type_key='retail';
  if n <> 3 then
    raise exception 'published aggregate patterns were not readable: %', n;
  end if;
end $test$;

reset role;

-- Revoking one contributor must immediately retract aggregates that no longer
-- meet the configured minimum cohort size.
update public.business_intelligence_preferences
set share_anonymized_campaign_data=false,
    consent_version=null,
    consented_at=null,
    revoked_at=now()
where business_id='f1000000-0000-4000-8000-000000000013';

do $$
declare n integer;
begin
  select count(*) into n
  from public.intelligence_patterns
  where published=true and business_type_key='retail';
  if n <> 0 then
    raise exception 'revoked consent did not retract under-threshold aggregate patterns: %', n;
  end if;
end $$;

rollback;
