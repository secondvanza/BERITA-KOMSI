-- Enable authenticated notification clients to receive INSERT events via Supabase Realtime.
-- Row Level Security on public.notifications continues to restrict visible rows to recipient_id = auth.uid().
alter publication supabase_realtime add table public.notifications;
