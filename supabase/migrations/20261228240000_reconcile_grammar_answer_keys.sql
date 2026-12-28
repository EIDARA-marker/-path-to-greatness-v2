-- Reconcile four server answer-key rows with the authored question bank.
-- The source question bank is the reviewed authority for these four answer arrays.
update public.grammar_topic_answer_keys
set accepted_answers = '["He plays tennis.","study","goes","I usually walk to school.","boils","goes","They play chess on Fridays.","boils","studies","have","I eat breakfast at 7 every day.","leaves","watches","play","The sun rises in the east.","does","cries","live","explains","fly"]'::jsonb
where topic_id = 12;

update public.grammar_topic_answer_keys
set accepted_answers = '["Are you ready?","Can","Does he work here?","Are they at home?","Are they happy?","Are","Does","Are you ready?","Do","Yes, he is.","Yes, I do.","Do","Is it cold?","Has","Yes, she can.","Do","Have you got a pen?","No, they aren't.","Does","Does your sister like art?"]'::jsonb
where topic_id = 16;

update public.grammar_topic_answer_keys
set accepted_answers = '["He can swim.","Can","She can''t drive.","My brother can swim.","speak","can","She can''t drive.","Can","He can swim.","can","Can she sing?","can","Yes, they can.","can't","Can I use your phone?","They can play chess.","Can","He can't hear the music.","Can't you stay a little longer?","can / can't"]'::jsonb
where topic_id = 18;

update public.grammar_topic_answer_keys
set accepted_answers = '["Despite","Although","Despite being tired","Although","Although","despite","Even though","Nevertheless","Despite","several","despite","Although","arriving","not having","Despite","they were","despite","Although","Despite","Nevertheless"]'::jsonb
where topic_id = 97;
