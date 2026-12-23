-- Roll back the cancelled public web-push subscription feature.
drop table if exists public.push_subscriptions;
