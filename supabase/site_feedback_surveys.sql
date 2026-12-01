-- Site feedback: versioned anonymous surveys, administrator-only reporting.
create or replace function public.site_feedback_questions_valid(q jsonb)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare v jsonb;
begin
 if q is null or jsonb_typeof(q) <> 'array' then return false; end if;
 if jsonb_array_length(q)>30 then return false; end if;
 for v in select value from jsonb_array_elements(q) loop
  if jsonb_typeof(v)<>'string' or length(btrim(v#>>'{}')) not between 1 and 300 then return false; end if;
 end loop;
 return true;
end $$;
create or replace function public.site_feedback_answers_valid(q jsonb,a jsonb)
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare v jsonb;
begin
 if not public.site_feedback_questions_valid(q) or jsonb_typeof(a) is distinct from 'array' then return false; end if;
 if jsonb_array_length(q)=0 or jsonb_array_length(a)<>jsonb_array_length(q) then return false; end if;
 for v in select value from jsonb_array_elements(a) loop
  if jsonb_typeof(v) is distinct from 'object' then return false; end if;
  if (v-'rating'-'note')<>'{}'::jsonb or jsonb_typeof(v->'rating') is distinct from 'number' or coalesce(v->>'rating','') !~ '^[1-5]$' or jsonb_typeof(v->'note') is distinct from 'string' or length(v->>'note')>1500 then return false; end if;
 end loop;
 return true;
end $$;
revoke all on function public.site_feedback_questions_valid(jsonb),public.site_feedback_answers_valid(jsonb,jsonb) from public;
grant execute on function public.site_feedback_questions_valid(jsonb),public.site_feedback_answers_valid(jsonb,jsonb) to anon,authenticated;
create table public.site_feedback_form (
 id integer primary key default 1 check(id=1),
 title text not null default 'تقييم المنصة' check(length(btrim(title)) between 1 and 120),
 description text not null default 'نقدّر رأيك في تطوير تجربة المذاكرة.' check(length(description)<=1000),
 published boolean not null default false,
 questions jsonb not null default '[]'::jsonb check(public.site_feedback_questions_valid(questions)),
 version integer not null default 1 check(version>0),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now(),
 check(not published or jsonb_array_length(questions)>0)
);
insert into public.site_feedback_form(id) values(1);
create or replace function public.site_feedback_form_version()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.version := old.version + case when new.questions is distinct from old.questions or new.title is distinct from old.title then 1 else 0 end;
 new.revision := old.revision+1;
 new.updated_at := now();
 return new;
end $$;
revoke all on function public.site_feedback_form_version() from public,anon,authenticated;
create trigger feedback_form_version before update on public.site_feedback_form for each row execute function public.site_feedback_form_version();
create table public.site_feedback_responses(
 id uuid primary key,
 form_version integer not null check(form_version>0),
 questions jsonb not null,
 answers jsonb not null,
 created_at timestamptz not null default now(),
 check(public.site_feedback_answers_valid(questions,answers))
);
create index site_feedback_responses_version_idx on public.site_feedback_responses(form_version,created_at);
alter table public.site_feedback_form enable row level security;
alter table public.site_feedback_responses enable row level security;
revoke all on public.site_feedback_form,public.site_feedback_responses from public,anon,authenticated;
grant select on public.site_feedback_form to anon,authenticated;
grant update(title,description,published,questions) on public.site_feedback_form to authenticated;
grant insert(id,form_version,questions,answers) on public.site_feedback_responses to anon,authenticated;
grant select on public.site_feedback_responses to authenticated;
create policy feedback_form_public on public.site_feedback_form for select to anon,authenticated using(published);
create policy feedback_form_admin_read on public.site_feedback_form for select to authenticated using(exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create policy feedback_form_admin_edit on public.site_feedback_form for update to authenticated using(exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin')) with check(exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create policy feedback_responses_submit on public.site_feedback_responses for insert to anon,authenticated with check(
 exists(select 1 from public.site_feedback_form f where f.id=1 and f.published and f.version=site_feedback_responses.form_version and f.questions=site_feedback_responses.questions)
);
create policy feedback_responses_admin_read on public.site_feedback_responses for select to authenticated using(exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
