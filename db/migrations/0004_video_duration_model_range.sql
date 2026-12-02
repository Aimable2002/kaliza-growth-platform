-- Keep the platform duration guard broad; live OpenRouter model capabilities enforce the real supported values.
alter table public.platform_config
  drop constraint if exists platform_config_video_default_duration_seconds_check;

alter table public.platform_config
  add constraint platform_config_video_default_duration_seconds_check
  check (video_default_duration_seconds between 1 and 300);
