-- Store original project-hosted Speaking illustrations.
UPDATE public.speaking_prompts
SET image_path='/exam-speaking-images/multilevel-part-1-2.svg'
WHERE id=10 AND exam_variant='multilevel' AND exam_part=2;

UPDATE public.speaking_prompts
SET image_path='/exam-speaking-images/multilevel-part-2.svg'
WHERE id=11 AND exam_variant='multilevel' AND exam_part=3;
