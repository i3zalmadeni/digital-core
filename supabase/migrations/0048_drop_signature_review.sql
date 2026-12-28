-- 0048 · قرار المالك: فحص النظام عند الحفظ يكفي، فيُلغى الاعتماد اليدوي للتواقيع.
create or replace function public.core_set_my_signature(p_image text) returns jsonb
language plpgsql security definer set search_path to '' as $f$
declare sid uuid := public.current_staff_id();
begin
  if auth.uid() is null or sid is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_image is null then delete from public.staff_signatures where staff_id = sid;
  else
    if p_image !~ '^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$' or length(p_image) > 200000 then return jsonb_build_object('ok', false, 'error', 'invalid_image'); end if;
    insert into public.staff_signatures (staff_id, image, updated_at) values (sid, p_image, now())
      on conflict (staff_id) do update set image = excluded.image, updated_at = now();
  end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id) values (auth.uid(), 'UPDATE', 'staff_signatures', sid);
  return jsonb_build_object('ok', true);
end $f$;
drop function public.core_signature_decide(uuid, timestamptz, boolean);
drop function public.core_signature_reviews();
drop function public.core_can_review_signatures();
alter table public.staff_signatures drop column approved_at, drop column approved_by;
