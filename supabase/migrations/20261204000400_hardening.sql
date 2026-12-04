-- Ajustes apontados pelo linter do Supabase (Security/Performance Advisors).

-- 1. search_path fixo em todas as funções
alter function public.set_updated_at() set search_path = '';
alter function public.current_period() set search_path = '';
alter function public.prevent_immutable_changes() set search_path = '';

-- 2. Funções de trigger não precisam ser executáveis via /rest/v1/rpc
--    (o privilégio EXECUTE só é checado ao criar o trigger, não ao disparar).
revoke execute on function public.set_updated_at() from authenticated;
revoke execute on function public.prevent_immutable_changes() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.quote_items_set_org() from authenticated;
revoke execute on function public.quotes_before_insert() from authenticated;

-- 3. auth.uid() avaliado uma vez por consulta, não por linha
drop policy profiles_self on public.profiles;
create policy profiles_self on public.profiles for select to authenticated
  using (id = (select auth.uid()) or exists (
    select 1 from public.memberships a join public.memberships b on a.organization_id = b.organization_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id));

drop policy profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy memberships_read on public.memberships;
create policy memberships_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.is_org_member(organization_id));

drop policy quote_activities_insert on public.quote_activities;
create policy quote_activities_insert on public.quote_activities for insert to authenticated
  with check (public.is_org_member(organization_id) and actor_type = 'user' and actor_id = (select auth.uid()));

drop policy ai_generations_insert on public.ai_generations;
create policy ai_generations_insert on public.ai_generations for insert to authenticated
  with check (public.is_org_member(organization_id) and user_id = (select auth.uid()));
