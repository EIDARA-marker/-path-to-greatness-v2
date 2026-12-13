import {supabaseClient} from "./supabase";

export type ReviewCard = {
  id:number;
  item_type:"vocabulary"|"grammar"|"reading"|"listening"|"speaking"|"writing";
  item_id:number;
  due_at:string;
  interval_days:number;
  repetitions:number;
  prompt:string;
  answer:string;
  detail:string;
  review_source?:"legacy"|"unified";
  source_id?:string;
};

export async function loadDueReviewCards():Promise<ReviewCard[]>{
  if(!supabaseClient)return [];
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)return [];
  const {data:queue,error}=await supabaseClient.from("review_queue")
    .select("id,item_type,item_id,due_at,interval_days,repetitions")
    .eq("user_id",user.id).lte("due_at",new Date().toISOString()).order("due_at").limit(30);
  if(error)throw error;
  const rows=queue??[];
  const vocabIds=rows.filter(x=>x.item_type==="vocabulary").map(x=>x.item_id);
  const grammarIds=rows.filter(x=>x.item_type==="grammar").map(x=>x.item_id);
  const [vocab,grammar]=await Promise.all([
    vocabIds.length?supabaseClient.from("vocab_words").select("id,word,translation_uz,example_en").in("id",vocabIds):Promise.resolve({data:[],error:null}),
    grammarIds.length?supabaseClient.from("grammar_topics").select("id,title,explanation_uz").in("id",grammarIds):Promise.resolve({data:[],error:null}),
  ]);
  if(vocab.error)throw vocab.error;
  if(grammar.error)throw grammar.error;
  const words=new Map((vocab.data??[]).map(x=>[x.id,x]));
  const topics=new Map((grammar.data??[]).map(x=>[x.id,x]));
  const legacyCards:ReviewCard[] = rows.flatMap(row=>{
    if(row.item_type==="vocabulary"){
      const item=words.get(row.item_id);if(!item)return [];
      return [{...row,prompt:item.word,answer:item.translation_uz||"Tarjima kiritilmagan",detail:item.example_en||"",review_source:"legacy"} as ReviewCard];
    }
    const item=topics.get(row.item_id);if(!item)return [];
    return [{...row,prompt:item.title,answer:item.explanation_uz||"Izoh kiritilmagan",detail:"Grammar topic",review_source:"legacy"} as ReviewCard];
  });
  const {data:unified,error:unifiedError}=await supabaseClient.from("learning_review_items")
    .select("id,skill,source_id,due_at,interval_days,repetitions,prompt,answer,explanation")
    .eq("user_id",user.id).is("resolved_at",null).lte("due_at",new Date().toISOString())
    .order("due_at").limit(30);
  if(unifiedError)throw unifiedError;
  const unifiedCards:ReviewCard[]=(unified??[]).map(row=>({
    id:row.id,item_type:row.skill,item_id:0,due_at:row.due_at,
    interval_days:row.interval_days,repetitions:row.repetitions,
    prompt:row.prompt,answer:row.answer,detail:row.explanation??"",
    review_source:"unified",source_id:row.source_id,
  }));
  return [...legacyCards,...unifiedCards].sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at)).slice(0,30);
}

export async function gradeReviewCard(card:ReviewCard,rating:"again"|"hard"|"good"|"easy"):Promise<void>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const intervals=[0,1,3,7,14,30,60];
  let repetitions=card.repetitions;
  let interval=card.interval_days;
  if(rating==="again"){repetitions=0;interval=0;}
  else if(rating==="hard"){repetitions+=1;interval=Math.max(1,Math.round(Math.max(1,interval)*1.2));}
  else if(rating==="good"){repetitions+=1;interval=intervals[Math.min(repetitions,intervals.length-1)];}
  else {repetitions+=2;interval=intervals[Math.min(repetitions,intervals.length-1)];}
  const due=new Date();if(interval===0)due.setMinutes(due.getMinutes()+10);else due.setDate(due.getDate()+interval);
  if(card.review_source==="unified"){
    const {error}=await supabaseClient.from("learning_review_items").update({
      repetitions,interval_days:interval,due_at:due.toISOString(),last_reviewed_at:new Date().toISOString(),
      ease_factor:rating==="hard"?2.3:rating==="easy"?2.7:2.5,updated_at:new Date().toISOString(),
    }).eq("id",card.id);
    if(error)throw error;
    return;
  }
  const {error}=await supabaseClient.from("review_queue").update({
    repetitions,interval_days:interval,due_at:due.toISOString(),last_reviewed_at:new Date().toISOString(),
    ease_factor:rating==="hard"?2.3:rating==="easy"?2.7:2.5,
  }).eq("id",card.id);
  if(error)throw error;
}
