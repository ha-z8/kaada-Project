-- Administrator-only deletion and explicit new survey cycle.
alter table public.site_feedback_form add column if not exists cycle_nonce uuid not null default gen_random_uuid();
grant update(cycle_nonce) on public.site_feedback_form to authenticated;
create or replace function public.site_feedback_form_version()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.version := old.version + case when new.questions is distinct from old.questions or new.title is distinct from old.title or new.cycle_nonce is distinct from old.cycle_nonce then 1 else 0 end;
 new.revision := old.revision+1;
 new.updated_at := now();
 return new;
end $$;
grant delete on public.site_feedback_responses to authenticated;
create policy feedback_responses_admin_delete on public.site_feedback_responses for delete to authenticated using(exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create or replace function public.delete_site_feedback_responses(p_version integer,p_ids uuid[],p_expected_count integer)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if not exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin') then raise exception 'Administrator required' using errcode='42501'; end if;
 if p_expected_count is null or p_expected_count<1 or (p_ids is not null and (p_version is null or cardinality(p_ids)=0)) then raise exception 'Invalid deletion scope' using errcode='22023'; end if;
 delete from public.site_feedback_responses r where (p_version is null or r.form_version=p_version) and (p_ids is null or r.id=any(p_ids));
 get diagnostics n=row_count;
 if n<>p_expected_count then raise exception 'Feedback count changed; refresh before deleting' using errcode='40001'; end if;
 return n;
end $$;
revoke all on function public.delete_site_feedback_responses(integer,uuid[],integer) from public,anon,authenticated;
grant execute on function public.delete_site_feedback_responses(integer,uuid[],integer) to authenticated;
