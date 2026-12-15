update public.writing_tasks
set min_words=100,max_words=150,guidance_uz='Rasmiy xat. 100–150 so‘z. Muammoni tushuntiring, takliflar bering va rasmiy uslubni saqlang.'
where task_kind='Task 1 · Formal letter' and exam_variant='multilevel';

update public.writing_tasks
set min_words=200,max_words=250,guidance_uz='200–250 so‘zli esse. Har ikki qarashni muhokama qiling va fikringizni asoslang.'
where task_kind='Task 2 · Essay' and exam_variant='multilevel';