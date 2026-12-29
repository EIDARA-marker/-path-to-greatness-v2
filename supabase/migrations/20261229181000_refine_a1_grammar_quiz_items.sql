-- Keep server-side answer keys aligned with the reviewed A1 question revisions.
update public.grammar_topic_answer_keys
set accepted_answers = '["He can swim.","Can","She can''t drive.","My brother can swim.","speak","can","She can''t drive.","Can","she can","can","Can she sing?","can","Yes, they can.","can''t","Can I use your phone?","They can play chess.","can","He can''t hear the music.","Can''t you stay a little longer?","can / can''t"]'::jsonb
where topic_id = 18;

update public.grammar_topic_answer_keys
set accepted_answers = '["I like reading books.","listening to","He hates coffee.","They hate waiting.","getting up","reading","listening","He hates getting up early.","playing","music","cooking","waking up","I love playing tennis.","waiting","dancing","I like apples.","meeting","She doesn''t like cooking.","playing","I hate waiting."]'::jsonb
where topic_id = 19;

update public.grammar_topic_answer_keys
set accepted_answers = '["I always go to school.","always","Never","He never drinks coffee.","Sometimes","usually","She is always late.","always","rarely","I usually go to school by bus.","often","never","usually on","He often drinks coffee.","hardly ever","They are never angry.","often","rarely","I sometimes walk to school.","once a week"]'::jsonb
where topic_id = 20;
