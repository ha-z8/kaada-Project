create or replace function public.delete_library_items(p_kind text,p_ids uuid[],p_subject_id uuid default null)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer; expected integer;
begin
 if not exists(select 1 from public.app_roles r where r.user_id=(select auth.uid()) and r.role='admin') then raise exception 'Administrator required' using errcode='42501'; end if;
 expected:=cardinality(p_ids);
 if expected is null or expected<1 or expected>25000 or array_position(p_ids,null::uuid) is not null or (select count(distinct x) from unnest(p_ids) x)<>expected then raise exception 'Invalid selection' using errcode='22023'; end if;
 if p_kind='subjects' and p_subject_id is null then
   delete from public.subjects where id=any(p_ids);
 elsif p_kind='lessons' and p_subject_id is not null then
   delete from public.lessons where id=any(p_ids) and subject_id=p_subject_id;
 else raise exception 'Invalid deletion scope' using errcode='22023';
 end if;
 get diagnostics n=row_count;
 if n<>expected then raise exception 'Selection changed; refresh library before deletion' using errcode='40001'; end if;
 return n;
end $$;
revoke all on function public.delete_library_items(text,uuid[],uuid) from public,anon,authenticated;
grant execute on function public.delete_library_items(text,uuid[],uuid) to authenticated;