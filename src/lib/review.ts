import {supabaseClient} from "./supabase";

export type ReviewCard = {
  id:number;
  item_type:"vocabulary"|"grammar";
  item_id:number;
  due_at:string;
  interval_days:number;
  repetitions:number;
  ease_factor:number;
  prompt:string;
  answer:string;
  detail:string;
};

export async function loadDueReviewCards():Promise<ReviewCard[]>{
  if(!supabaseClient)return [];
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)return [];
  const {data:queue,error}=await supabaseClient.from("review_queue")
    .select("id,item_type,item_id,due_at,interval_days,repetitions,ease_factor")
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
  return rows.flatMap(row=>{
    if(row.item_type==="vocabulary"){
      const item=words.get(row.item_id);if(!item)return [];
      return [{...row,prompt:item.word,answer:item.translation_uz||"Tarjima kiritilmagan",detail:item.example_en||""} as ReviewCard];
    }
    const item=topics.get(row.item_id);if(!item)return [];
    return [{...row,prompt:item.title,answer:item.explanation_uz||"Izoh kiritilmagan",detail:"Grammar topic"} as ReviewCard];
  });
}

export async function gradeReviewCard(card:ReviewCard,rating:"again"|"hard"|"good"|"easy"):Promise<void>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Takrorlash natijasini saqlash uchun tizimga kiring.");
  if(!Number.isSafeInteger(card.id)||card.id<=0)throw new Error("Takrorlash kartasi noto‘g‘ri.");

  // SM-2-inspired scheduling: retain each card's ease factor instead of
  // resetting it to a fixed value after every answer.
  const previousEase=Number.isFinite(card.ease_factor)?card.ease_factor:2.5;
  const easeFactor=Math.max(1.3,Math.min(3.0,previousEase+(rating==="again"?-0.2:rating==="hard"?-0.15:rating==="easy"?0.15:0)));
  let repetitions=card.repetitions;
  let interval=card.interval_days;

  if(rating==="again"){
    repetitions=0;
    interval=0;
  }else{
    repetitions+=1;
    if(rating==="hard"){
      interval=Math.max(1,Math.round(Math.max(1,interval)*1.2));
    }else if(rating==="good"){
      interval=repetitions===1?1:repetitions===2?3:Math.max(1,Math.round(Math.max(1,interval)*easeFactor));
    }else{
      interval=repetitions===1?2:repetitions===2?4:Math.max(1,Math.round(Math.max(1,interval)*easeFactor*1.3));
    }
  }

  const reviewedAt=new Date();
  const due=new Date(reviewedAt);
  if(interval===0)due.setMinutes(due.getMinutes()+10);
  else due.setDate(due.getDate()+interval);

  const {data,error}=await supabaseClient.from("review_queue").update({
    repetitions,
    interval_days:interval,
    due_at:due.toISOString(),
    last_reviewed_at:reviewedAt.toISOString(),
    ease_factor:Number(easeFactor.toFixed(2)),
  }).eq("id",card.id).eq("user_id",user.id).select("id").maybeSingle();
  if(error)throw error;
  if(!data)throw new Error("Takrorlash kartasi topilmadi yoki unga kirish ruxsati yo‘q.");
}
