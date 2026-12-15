-- Align Multilevel Reading titles with the actual passage content.
UPDATE public.reading_materials
SET title='Community notices: Local services'
WHERE id=1 AND exam_variant='multilevel' AND title='The Community Garden';

UPDATE public.reading_materials
SET title='The Community Garden'
WHERE id=5 AND exam_variant='multilevel' AND title='The Lost Bus Ticket';
