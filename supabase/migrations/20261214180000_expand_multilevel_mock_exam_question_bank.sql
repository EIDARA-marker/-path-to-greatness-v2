-- Correct titles that did not describe their original listening transcripts.
UPDATE public.listening_materials SET title='Everyday enquiries'
WHERE id=1 AND exam_variant='multilevel';
UPDATE public.listening_materials SET title='Travel preferences'
WHERE id=3 AND exam_variant='multilevel';
UPDATE public.listening_materials SET title='Everyday situations'
WHERE id=5 AND exam_variant='multilevel';

-- Complete IELTS Writing Task 2 for Academic and General Training.
INSERT INTO public.writing_tasks
(title,prompt,cefr_level,min_words,max_words,guidance_uz,published,sort_order,task_type,task_kind,criteria,exam_variant,is_exam_material)
SELECT 'IELTS Academic Writing · Task 2 · Public transport investment',
'Some people believe governments should spend more money improving public transport, while others think building new roads is a better solution to traffic problems. Discuss both views and give your own opinion.',
'C1',250,350,'Kamida 250 so‘z yozing. Har ikki qarashni muhokama qiling, aniq misollar keltiring va o‘z fikringizni asoslang.',true,2,'IELTS','Task 2 · Academic Essay','["Task Response","Coherence and Cohesion","Lexical Resource","Grammatical Range and Accuracy"]'::jsonb,'academic',true
WHERE NOT EXISTS (SELECT 1 FROM public.writing_tasks WHERE exam_variant='academic' AND task_kind ILIKE '%task 2%' AND is_exam_material=true);

INSERT INTO public.writing_tasks
(title,prompt,cefr_level,min_words,max_words,guidance_uz,published,sort_order,task_type,task_kind,criteria,exam_variant,is_exam_material)
SELECT 'IELTS General Training Writing · Task 2 · Community facilities',
'Some people think local councils should spend more money on sports and leisure facilities for young people. Others believe that public money should be used for other services. Discuss both views and give your opinion.',
'C1',250,350,'Kamida 250 so‘z yozing. Har ikki qarashni muhokama qiling, misollar keltiring va o‘z fikringizni asoslang.',true,2,'IELTS','Task 2 · General Training Essay','["Task Response","Coherence and Cohesion","Lexical Resource","Grammatical Range and Accuracy"]'::jsonb,'general',true
WHERE NOT EXISTS (SELECT 1 FROM public.writing_tasks WHERE exam_variant='general' AND task_kind ILIKE '%task 2%' AND is_exam_material=true);
