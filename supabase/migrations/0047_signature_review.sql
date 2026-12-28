-- 0047 · صورة التوقيع: تُقبل صورة PNG خالصة فقط (كان الفحص على بداية النص)، ومراجعتها واعتمادها من المدير أو مسؤول النواة.
-- الاعتماد مراجعة لاحقة: لا يوقف استعمال التوقيع، والرفض يحذفه ليُعاد رسمه.
alter table public.staff_signatures drop constraint if exists staff_signatures_image_check;
alter table public.staff_signatures add constraint staff_signatures_image_check check (image ~ '^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$' and length(image) <= 200000);
alter table public.staff_signatures add column approved_at timestamptz, add column approved_by uuid references public.staff_members(id);
-- الموجود عند التطبيق فُحص (2026-12-28) فيُعدّ معتمدًا
update public.staff_signatures set approved_at = now();

-- القيد نفسه على نسخ التوقيع المحفوظة في الأنظمة
do $$ declare t text; c text; begin
  foreach t in array array['ex_absence_signs.signature','ex_attests.signature','ex_committee_handover.signature','ex_committee_handover.receiver_signature',
      'ex_duty_acks.signature','ex_envelope_moves.signature','ex_observer_acks.signature','ex_plan_approvals.signature','qm_cs_signatures.signature'] loop
    c := split_part(t, '.', 2); t := split_part(t, '.', 1);
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('alter table public.%I add constraint %I check (%I = %L or %I ~ %L)', t, t || '_' || c || '_png', c, '', c, '^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$');
  end loop;
end $$;

create or replace function public.core_set_my_signature(p_image text) returns jsonb
language plpgsql security definer set search_path to '' as $f$
declare sid uuid := public.current_staff_id();
begin
  if auth.uid() is null or sid is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_image is null then delete from public.staff_signatures where staff_id = sid;
  else
    if p_image !~ '^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$' or length(p_image) > 200000 then return jsonb_build_object('ok', false, 'error', 'invalid_image'); end if;
    insert into public.staff_signatures (staff_id, image, updated_at) values (sid, p_image, now())
      on conflict (staff_id) do update set image = excluded.image, updated_at = now(), approved_at = null, approved_by = null;
  end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id) values (auth.uid(), 'UPDATE', 'staff_signatures', sid);
  return jsonb_build_object('ok', true);
end $f$;

create function public.core_can_review_signatures() returns boolean language sql stable security definer set search_path to '' as $f$
  select coalesce(public.is_core_admin(), false) or exists (select 1 from public.staff_roles r where r.staff_id = public.current_staff_id() and r.role_code = 'principal' and r.ended_on is null)
$f$;

create function public.core_signature_reviews() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if not public.core_can_review_signatures() then raise exception 'غير مصرّح' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('staff_id', s.staff_id, 'name', m.full_name, 'image', s.image, 'updated_at', s.updated_at, 'approved_at', s.approved_at, 'approver', a.full_name)
      order by (s.approved_at is not null), m.full_name)
    from public.staff_signatures s join public.staff_members m on m.id = s.staff_id left join public.staff_members a on a.id = s.approved_by), '[]'::jsonb);
end $f$;

-- p_seen: وقت التوقيع الذي عاينه المعتمِد، فلا يُعتمد ما تغيّر بعده
create function public.core_signature_decide(p_staff uuid, p_seen timestamptz, p_approve boolean) returns void language plpgsql security definer set search_path to '' as $f$
begin
  if not public.core_can_review_signatures() then raise exception 'غير مصرّح' using errcode = '42501'; end if;
  perform 1 from public.staff_signatures where staff_id = p_staff and date_trunc('milliseconds', updated_at) = date_trunc('milliseconds', p_seen) for update;
  if not found then raise exception 'تغيّر التوقيع أو حُذف، حدّث الصفحة'; end if;
  if p_approve then
    update public.staff_signatures set approved_at = now(), approved_by = public.current_staff_id() where staff_id = p_staff;
  else
    delete from public.staff_signatures where staff_id = p_staff;
    begin perform public.lb_push_staff(array[p_staff], 'core', 'أعد حفظ توقيعك', 'لم يُعتمد توقيعك المحفوظ، ارسمه من جديد في حسابك', '/digital-core/profile.html');
    exception when others then raise warning 'signature notify: %', sqlerrm; end;
  end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id) values (auth.uid(), case when p_approve then 'UPDATE' else 'DELETE' end, 'staff_signatures', p_staff);
end $f$;

revoke all on function public.core_can_review_signatures(), public.core_signature_reviews(), public.core_signature_decide(uuid, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.core_signature_reviews(), public.core_signature_decide(uuid, timestamptz, boolean) to authenticated;
