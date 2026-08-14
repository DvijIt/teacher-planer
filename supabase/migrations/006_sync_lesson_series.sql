-- Перебудова серії занять однією транзакцією.
--
-- Видалення й вставка мусять бути неподільними: якщо між ними станеться збій,
-- у вчителя зникає майбутнє серії й нічим не заміщується. Дати рахує клієнт
-- (server/utils/recurrence.ts) — сюди приходить готовий список, щоб логіка
-- ритмів лишалась в одному місці з її тестами.
--
-- Функція навмисно НЕ security definer: виклик іде або з service-role ключа
-- (ендпоінт, який уже перевірив власника), або від імені вчителя, і тоді RLS
-- на lessons сама не дасть зачепити чужу серію.
create or replace function public.sync_lesson_series(
  p_lesson_id uuid,
  p_occurrences timestamptz[]
)
returns table (created int, deleted int, kept int)
language plpgsql
as $$
declare
  v_head public.lessons%rowtype;
  v_deleted int := 0;
  v_created int := 0;
  v_kept int := 0;
begin
  -- for update: паралельний виклик для тієї самої серії чекає, а не змагається
  select * into v_head from public.lessons where id = p_lesson_id for update;

  if not found then
    raise exception 'Lesson % not found', p_lesson_id using errcode = 'no_data_found';
  end if;

  -- updated_at = created_at означає «заняття ніхто не редагував»: тригер
  -- update_lessons_updated_at піднімає updated_at на будь-який UPDATE, а
  -- скасування — це теж UPDATE, тож скасовані заняття тут не зачіпаються
  delete from public.lessons
  where parent_lesson_id = v_head.id
    and start_time > now()
    and updated_at = created_at;

  get diagnostics v_deleted = row_count;

  select count(*) into v_kept
  from public.lessons
  where parent_lesson_id = v_head.id
    and start_time > now();

  insert into public.lessons (
    teacher_id, group_id, student_id, title,
    start_time, end_time, location, is_online,
    recurrence, parent_lesson_id, is_cancelled
  )
  select
    v_head.teacher_id, v_head.group_id, v_head.student_id, v_head.title,
    occ, occ + (v_head.end_time - v_head.start_time),
    v_head.location, v_head.is_online,
    'none', v_head.id, false
  from unnest(p_occurrences) as occ
  where occ > now()
    and not exists (
      select 1 from public.lessons c
      where c.parent_lesson_id = v_head.id
        and c.start_time = occ
    );

  get diagnostics v_created = row_count;

  return query select v_created, v_deleted, v_kept;
end;
$$;
