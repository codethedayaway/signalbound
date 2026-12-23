-- Add coarse inactivity pause/resume events without collecting detailed interaction history.
-- Apply after 0003_learning_analytics.sql.
alter table public.learning_events
  drop constraint if exists learning_events_event_type_check;

alter table public.learning_events
  add constraint learning_events_event_type_check
  check (event_type in (
    'lesson_open', 'lesson_exit', 'lesson_complete', 'hint_used',
    'practice_check', 'quiz_attempt', 'lesson_revisit', 'next_step',
    'clarity_rating', 'confidence_rating', 'section_milestone',
    'lesson_pause', 'lesson_resume'
  ));
