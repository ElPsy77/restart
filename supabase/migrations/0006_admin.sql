-- Админка (/admin): кто администратор, права на контент, файлы, сообщения об ошибках, заявки и бонусы.
-- Сделать человека администратором (после регистрации в приложении):
--   insert into public.admins (user_id)
--   select id from public.profiles where phone = '77001234567';

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "own admin row" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Контент: администраторы создают, меняют и удаляют ----------
create policy "admin write" on public.subjects for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin write" on public.chapters for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin write" on public.lessons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin write" on public.tasks for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- правильные ответы видят и меняют только администраторы
create policy "admin all" on public.task_answers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admin all" on public.news for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin all" on public.notifications for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Сообщения об ошибках ----------
alter table public.task_reports add column resolved_at timestamptz;
create policy "admin read" on public.task_reports for select to authenticated
  using ((select public.is_admin()));
create policy "admin update" on public.task_reports for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin delete" on public.task_reports for delete to authenticated
  using ((select public.is_admin()));

-- ---------- Ученики, заявки на вывод, история баланса: только чтение ----------
create policy "admin read" on public.profiles for select to authenticated
  using ((select public.is_admin()));
create policy "admin read" on public.withdraw_requests for select to authenticated
  using ((select public.is_admin()));
create policy "admin read" on public.balance_transactions for select to authenticated
  using ((select public.is_admin()));

-- Заявка на вывод: одобрить (списать с баланса) или отклонить
create or replace function public.admin_resolve_withdraw(p_id bigint, p_approve boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_req public.withdraw_requests;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into v_req from public.withdraw_requests where id = p_id for update;
  if not found then raise exception 'not found'; end if;
  if v_req.status <> 'pending' then raise exception 'already resolved'; end if;

  if p_approve then
    update public.profiles set balance = balance - v_req.amount
      where id = v_req.user_id and balance >= v_req.amount;
    if not found then raise exception 'insufficient balance'; end if;
    insert into public.balance_transactions (user_id, title, amount, kind)
      values (v_req.user_id, 'Ақша шығару', -v_req.amount, 'withdraw');
    update public.withdraw_requests set status = 'approved' where id = p_id;
  else
    update public.withdraw_requests set status = 'rejected' where id = p_id;
  end if;
end;
$$;

-- Начислить ученику бонус на баланс (₸)
create or replace function public.admin_credit(p_user uuid, p_amount numeric, p_title text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid amount'; end if;
  update public.profiles set balance = balance + p_amount where id = p_user;
  if not found then raise exception 'not found'; end if;
  insert into public.balance_transactions (user_id, title, amount, kind)
    values (p_user, coalesce(nullif(trim(p_title), ''), 'Бонус'), p_amount, 'cashback');
end;
$$;

revoke execute on function public.is_admin(), public.admin_resolve_withdraw(bigint, boolean),
  public.admin_credit(uuid, numeric, text) from public, anon;
grant execute on function public.is_admin(), public.admin_resolve_withdraw(bigint, boolean),
  public.admin_credit(uuid, numeric, text) to authenticated;

-- ---------- Файлы для уроков, заданий и новостей: публичное чтение, загрузка — администраторы ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('content', 'content', true, 52428800)
on conflict (id) do nothing;

create policy "content admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'content' and (select public.is_admin()));
create policy "content admin update" on storage.objects for update to authenticated
  using (bucket_id = 'content' and (select public.is_admin()));
create policy "content admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'content' and (select public.is_admin()));
