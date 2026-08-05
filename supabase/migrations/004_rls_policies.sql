ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_statuses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can read own record"
  ON public.teachers FOR SELECT USING (id = auth.uid());

CREATE POLICY "Teachers can update own record"
  ON public.teachers FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Teachers can read own subscription"
  ON public.subscriptions FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can read own subscription payments"
  ON public.subscription_payments FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own students"
  ON public.students FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own groups"
  ON public.groups FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own group_students"
  ON public.group_students FOR ALL
  USING (
    group_id IN (SELECT id FROM public.groups WHERE teacher_id = auth.uid())
  );

CREATE POLICY "Teachers can manage own lessons"
  ON public.lessons FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own homework"
  ON public.homework FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own homework statuses"
  ON public.homework_statuses FOR ALL
  USING (
    homework_id IN (SELECT id FROM public.homework WHERE teacher_id = auth.uid())
  );
