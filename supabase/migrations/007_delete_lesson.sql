create or replace function public.delete_lesson(
  p_lesson_id uuid,
  p_scope text
)
returns int
language plpgsql
as $$
declare
  v_lesson public.lessons%rowtype;
  v_head_id uuid;
  v_heir public.lessons%rowtype;
  v_deleted int := 0;
begin
  if p_scope not in ('single', 'series') then
    raise exception 'Unknown scope %', p_scope using errcode = 'invalid_parameter_value';
  end if;

  -- for update: паралельне видалення тієї самої серії чекає, а не змагається
  select * into v_lesson from public.lessons where id = p_lesson_id for update;

  if not found then
    raise exception 'Lesson % not found', p_lesson_id using errcode = 'no_data_found';
  end if;

  if p_scope = 'series' then
    -- голова серії — або сам запис, або той, на кого він посилається
    v_head_id := coalesce(v_lesson.parent_lesson_id, v_lesson.id);
    delete from public.lessons where id = v_head_id or parent_lesson_id = v_head_id;
    get diagnostics v_deleted = row_count;
    return v_deleted;
  end if;

  -- Спадкоємець потрібен лише голові серії: у дитини дітей не буває.
  select * into v_heir
  from public.lessons
  where parent_lesson_id = v_lesson.id
  order by start_time
  limit 1;

  if found then
    update public.lessons
    set parent_lesson_id = null,
        recurrence = v_lesson.recurrence,
        recurrence_end_date = v_lesson.recurrence_end_date
    where id = v_heir.id;

    -- решту серії перевішуємо на нову голову ДО видалення старої,
    -- інакше ON DELETE CASCADE забере їх разом із нею
    update public.lessons
    set parent_lesson_id = v_heir.id
    where parent_lesson_id = v_lesson.id;
  end if;

  delete from public.lessons where id = v_lesson.id;
  get diagnostics v_deleted = row_count;

  return v_deleted;
end;
$$;