do $migration$
declare
  r record;
  v_new_id uuid;
begin
  create temporary table _ielts_long_audio_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;
  create temporary table _ielts_long_audio_sets (
    ielts_module text primary key,
    set_id uuid not null
  ) on commit drop;

  for r in
    select id,track,ielts_module,level,version
    from public.exam_question_sets
    where id in (
      '00385df2-ae93-449b-a743-b636516423bc'::uuid,
      '1d80ad95-81f0-4fab-9baf-345f14128938'::uuid
    )
    order by ielts_module
  loop
    insert into public.exam_question_sets
      (track,ielts_module,level,version,title,status,published_at)
    values
      (r.track,r.ielts_module,r.level,r.version+1,
       case when r.ielts_module='ACADEMIC'
         then 'IELTS Academic Full Exam · v56 — full-length Listening scripts'
         else 'IELTS General Training Full Exam · v58 — full-length Listening scripts'
       end,
       'draft',null)
    returning id into v_new_id;

    insert into _ielts_long_audio_sets(ielts_module,set_id)
    values(r.ielts_module,v_new_id);

    truncate table _ielts_long_audio_map;
    insert into _ielts_long_audio_map(old_id,new_id)
    select q.id,gen_random_uuid()
    from public.exam_questions q where q.set_id=r.id;

    insert into public.exam_questions
      (id,set_id,stage,part_number,sequence_number,question_type,prompt,stimulus,options,points,metadata)
    select m.new_id,v_new_id,q.stage,q.part_number,q.sequence_number,q.question_type,
           q.prompt,q.stimulus,q.options,q.points,q.metadata
    from public.exam_questions q
    join _ielts_long_audio_map m on m.old_id=q.id;

    insert into public.exam_answer_keys
      (question_id,answer,explanation,scoring_rubric)
    select m.new_id,k.answer,k.explanation,k.scoring_rubric
    from public.exam_answer_keys k
    join _ielts_long_audio_map m on m.old_id=k.question_id;

    insert into public.exam_listening_scripts
      (set_id,part_number,part_title,part_instructions,audio_turns)
    select v_new_id,a.part_number,a.part_title,a.part_instructions,a.audio_turns
    from public.exam_listening_scripts a where a.set_id=r.id;

    update public.exam_listening_scripts s
    set audio_turns=
      jsonb_set(
        s.audio_turns,'{18,text}',
        to_jsonb('Excellent. I will email the joining instructions this afternoon. Before we finish, do you have any questions about the weekly sessions?'::text)
      )
      || jsonb_build_array(
        jsonb_build_object('speaker','Man','text',$p1a$Yes, I would like to know what we will practise during the six weeks.$p1a$),
        jsonb_build_object('speaker','Woman','text',$p1b$The first two evenings introduce camera settings, focusing and how to control exposure. Later sessions look at composition, movement and the use of natural light. The tutor demonstrates each technique before asking the group to try it. We also discuss common mistakes, such as taking photographs against a bright window or choosing a background that distracts from the main subject.$p1b$),
        jsonb_build_object('speaker','Man','text',$p1c$Will we spend time outside, or is everything taught in the classroom?$p1c$),
        jsonb_build_object('speaker','Woman','text',$p1d$Both. Most classes begin indoors, but one session takes place in the riverside gardens if the weather is suitable. If it rains, we use photographs taken by the tutor instead. You do not need to travel anywhere independently, because the group walks there together from the centre.$p1d$),
        jsonb_build_object('speaker','Man','text',$p1e$Do we need to buy any software before the course starts?$p1e$),
        jsonb_build_object('speaker','Woman','text',$p1f$No. Editing is introduced using free tools, and the tutor demonstrates each step. You can follow along on your own device or simply make notes if you prefer. There is no requirement to bring a laptop, although you may bring one if it is convenient.$p1f$),
        jsonb_build_object('speaker','Man','text',$p1g$I have not used a camera with many settings. Will that be a problem?$p1g$),
        jsonb_build_object('speaker','Woman','text',$p1h$Not at all. The course is designed for beginners, and the tutor explains technical terms in simple language. There are only twelve places, so everyone has time to ask questions. You will also receive a short practice task after each class, but it is optional and intended to help you build confidence.$p1h$),
        jsonb_build_object('speaker','Man','text',$p1i$Can I pay at reception, or do I need to use the website?$p1i$),
        jsonb_build_object('speaker','Woman','text',$p1j$You can pay online or at reception. Your place is confirmed once payment is received. If you need to cancel, please contact us at least five working days before the first class. We can then offer the place to someone on the waiting list.$p1j$),
        jsonb_build_object('speaker','Man','text',$p1k$And will I receive the address and room details by email?$p1k$),
        jsonb_build_object('speaker','Woman','text',$p1l$Yes, the joining instructions include the centre address, the room number and a short checklist. Please arrive ten minutes early for the first session. The bus stop is directly outside, and there is a public car park behind the building.$p1l$),
        jsonb_build_object('speaker','Man','text',$p1m$That answers everything. Thank you for your help.$p1m$),
        jsonb_build_object('speaker','Woman','text',$p1n$You are welcome, Daniel. We look forward to meeting you.$p1n$)
      )
    where s.set_id=v_new_id and s.part_number=1;

    update public.exam_listening_scripts s
    set audio_turns=jsonb_set(
      s.audio_turns,'{4,text}',
      to_jsonb((s.audio_turns->4->>'text') || ' ' ||
        $p2a$The park is divided into several areas, each with a different purpose. The lake is the main landmark, and a paved route follows part of its northern edge. There are benches along this route, so visitors can stop and enjoy the view. Please keep the path clear for people using wheelchairs or walking with small children. The glasshouse contains a collection of plants from different climates. It is particularly popular during the colder months, when the outdoor flower beds are less colourful. Staff give short explanations about the plants at selected times, but these are informal and do not need to be booked. In the sculpture garden, the works are changed twice a year. Some are made from stone, while others use recycled metal or wood. Visitors are welcome to look closely, but we ask everyone not to climb on the sculptures or touch delicate surfaces. The picnic lawn is available throughout the day. There are waste and recycling bins beside the path, and visitors should take all personal belongings with them when they leave. Families often use this area at weekends, so it can be busier after midday. If you prefer a quieter visit, weekday mornings are usually less crowded. The park also runs a small programme of seasonal events. In summer, local artists sometimes demonstrate their work near the glasshouse, while autumn walks focus on the trees around the lake. Details are posted on the noticeboard beside the information point and on the centre's website. Groups of ten or more should contact the office in advance, even if they do not require a guided tour. This helps staff manage the number of visitors and make sure that public paths remain accessible. Finally, please remember that the park is a shared public space. Keep dogs under control, supervise children near the water and report any damaged signs or equipment to a member of staff. We hope you enjoy exploring the grounds and return to see how the displays change during the year. There are also water fountains near the main path, and visitors are encouraged to bring a reusable bottle. During busy periods, staff may direct school groups to the picnic lawn before they enter the sculpture garden. This keeps the narrow paths clear for other visitors. If you notice a sign that is difficult to read, please tell the information team so that it can be replaced.$p2a$)
    )
    where s.set_id=v_new_id and s.part_number=2;

    update public.exam_listening_scripts s
    set audio_turns=
      jsonb_set(
        s.audio_turns,'{18,text}',
        to_jsonb('Excellent. That kind of careful conclusion will strengthen the project. Before we finish, let us check how you will organise the final stage.'::text)
      )
      || jsonb_build_array(
        jsonb_build_object('speaker','Maya','text',$p3a$We should also explain how we will compare the gardens. If we use the same observation sheet at each site, it will be easier to identify differences. We can record how many people pass through, how long they stay and which activities they take part in. We should avoid collecting names or other personal details, because they are not needed for this project.$p3a$),
        jsonb_build_object('speaker','Leo','text',$p3b$That sounds sensible. I can prepare a simple table and test it during our next visit. We should also decide what counts as a visit. Someone who walks through the garden on the way to the shops is different from someone who stays to meet friends, so perhaps we should record those activities separately.$p3b$),
        jsonb_build_object('speaker','Tutor','text',$p3c$Yes, but do not make the categories too complicated. You need a method that both of you can use consistently. Have you considered the time of day? A garden near an office may be busy at lunchtime, while a residential site might be busier after school.$p3c$),
        jsonb_build_object('speaker','Maya','text',$p3d$We can visit each location in the morning and late afternoon. We may not have enough time to observe every site at weekends, but we can explain that limitation in the report. We also need to keep a record of the weather, because rain could affect the number of visitors.$p3d$),
        jsonb_build_object('speaker','Tutor','text',$p3e$Good. What will you do with the information from the managers? The records may help you understand how the sites are organised, but you must identify where each figure came from and whether it covers the same period as your observations.$p3e$),
        jsonb_build_object('speaker','Leo','text',$p3f$One manager has offered to share a summary of monthly visitor numbers, although the records are not complete for every month. We will compare them carefully with our own observations rather than treating them as exactly the same kind of evidence.$p3f$),
        jsonb_build_object('speaker','Tutor','text',$p3g$That is important. You should also check the references for the planning records. Some documents use different names for the same site, so keep a list of alternative names and dates. Include the document titles and publication dates in your reference section.$p3g$),
        jsonb_build_object('speaker','Maya','text',$p3h$We will do that. We have also prepared a short information sheet explaining the purpose of the project, and we will show it to the managers before each visit. We will keep our notes in a shared folder so that both of us can check the figures.$p3h$),
        jsonb_build_object('speaker','Tutor','text',$p3i$Excellent. Make sure that any photographs are taken only where visitors' privacy is protected. You can photograph the layout and facilities, but avoid including identifiable people unless you have permission. It is also worth asking the garden managers before taking pictures of staff areas.$p3i$),
        jsonb_build_object('speaker','Leo','text',$p3j$We will ask first. We also need to leave enough time to check the charts and practise the presentation. The aim is to explain what our evidence shows, not to claim more than the research can support.$p3j$),
        jsonb_build_object('speaker','Tutor','text',$p3k$That is a strong approach. When you prepare your final slides, make sure every chart has a clear title and that the labels can be read from the back of the room. A short conclusion should remind the audience of your main finding and then explain the limitations. You do not need to include every detail from your notes. Choose the evidence that best answers your research question, and be ready to explain why you selected it.$p3k$)
      )
    where s.set_id=v_new_id and s.part_number=3;

    update public.exam_listening_scripts s
    set audio_turns=jsonb_set(
      s.audio_turns,'{6,text}',
      to_jsonb((s.audio_turns->6->>'text') || ' ' ||
        $p4a$There are also important differences between tree species. Some grow quickly and provide shade within a relatively short period, while others develop more slowly but may live for much longer. Local conditions should guide the choice. A tree that needs large amounts of water may not be suitable for a district where summers are becoming drier. Planners therefore consider soil type, available space, expected height and the effect of roots on nearby buildings. The location of a tree matters as much as the species. Trees planted in a continuous line can create a shaded walking route, while groups of trees may provide better shelter for birds. In some cities, small green spaces are connected to form wildlife corridors. These corridors allow insects and birds to move between parks, gardens and other habitats. They can also make streets more attractive for people walking or cycling. However, planting programmes can be expensive. Councils must pay for young trees, watering, inspections and the repair of pavements when roots cause damage. For this reason, some authorities work with schools and neighbourhood groups. Volunteers may help with watering, but technical decisions about pruning and tree health should be made by trained staff. Climate change makes long-term planning more difficult. A species that has grown successfully in one area for decades may struggle if temperatures rise or rainfall patterns change. Researchers are testing a wider range of trees and collecting information about how they respond to heat, wind and periods without rain. The results can help councils avoid relying too heavily on a single species. Public involvement is another important factor. Residents sometimes object to new trees because they are concerned about blocked views, fallen leaves or damage to paths. These concerns should be discussed before planting begins. Clear information about the benefits and the maintenance plan can help people understand why a particular location has been selected. Urban forestry is therefore not simply a matter of putting more trees into streets. It requires careful planning, regular maintenance and cooperation between specialists and local communities. When these elements are considered together, trees can make cities healthier, more comfortable and more resilient over time.$p4a$)
    )
    where s.set_id=v_new_id and s.part_number=4;

    if (select count(*) from public.exam_questions where set_id=v_new_id)<>85 then
      raise exception 'IELTS_LONG_AUDIO_TOTAL_INVALID';
    end if;
    if (select count(*) from public.exam_listening_scripts where set_id=v_new_id)<>4 then
      raise exception 'IELTS_LONG_AUDIO_PARTS_INVALID';
    end if;
    if exists(
      select 1 from public.exam_listening_scripts a
      where a.set_id=v_new_id
        and (select sum(array_length(regexp_split_to_array(coalesce(t->>'text',''),'\s+'),1))
             from jsonb_array_elements(a.audio_turns) t) not between 550 and 850
    ) then raise exception 'IELTS_LONG_AUDIO_DURATION_PROXY_INVALID'; end if;

    update public.exam_question_sets
    set status='published',published_at=now()
    where id=v_new_id;
  end loop;

  if exists(
    select 1
    from _ielts_long_audio_sets a
    join _ielts_long_audio_sets g on g.ielts_module='GENERAL_TRAINING'
    join public.exam_listening_scripts x on x.set_id=a.set_id
    join public.exam_listening_scripts y on y.set_id=g.set_id and y.part_number=x.part_number
    where a.ielts_module='ACADEMIC' and x.audio_turns<>y.audio_turns
  ) then raise exception 'IELTS_ACADEMIC_GENERAL_LISTENING_MUST_MATCH'; end if;
end;
$migration$;