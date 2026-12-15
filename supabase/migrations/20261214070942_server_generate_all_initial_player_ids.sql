create or replace function public.assign_initial_player_number()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.player_number := public.generate_player_number();
  return new;
end;
$$;
