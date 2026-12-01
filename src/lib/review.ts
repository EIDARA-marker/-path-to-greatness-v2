import {supabaseClient} from "./supabase";

export type ReviewCard = {
  id:number;
  item_type:"vocabulary"|"grammar";
  item_id:number;
  due_at:string;
  interval_days:number;
  repetitions:number;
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
  return rows.flatMap(row=>{
    if(row.item_type==="vocabulary"){
      const item=words.get(row.item_id);if(!item)return [];
      return [{...row,prompt:item.word,answer:item.translation_uz||"Tarjima kiritilmagan",detail:item.example_en||""} as ReviewCard];
    }
    const item=topics.get(row.item_id);if(!item)return [];
    return [{...row,prompt:item.title,answer:item.explanation_uz||"Izoh kiritilmagan",detail:"Grammar topic"} as ReviewCard];
  });
}

/**
 * Adaptive spaced repetition scheduler.
 * Uses the existing review_queue columns so no database migration is required.
 * Battle Lab is the product basis for the review experience; this scheduler
 * adds adaptive intervals and keeps the queue compatible with current content.
 */
export async function gradeReviewCard(card:ReviewCard,rating:"again"|"hard"|"good"|"easy"):Promise<void>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");

  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Takrorlash natijasini saqlash uchun tizimga kiring.");

  const {data:stored,error:readError}=await supabaseClient
    .from("review_queue")
    .select("ease_factor,repetitions,interval_days")
    .eq("id",card.id)
    .eq("user_id",user.id)
    .maybeSingle();
  if(readError)throw readError;
  if(!stored)throw new Error("Takrorlash kartasi topilmadi.");

  const previousEase=Number(stored.ease_factor??2.5);
  const previousRepetitions=Math.max(0,Number(stored.repetitions??0));
  const previousInterval=Math.max(0,Number(stored.interval_days??0));
  let ease=Math.min(2.8,Math.max(1.3,previousEase));
  let repetitions=previousRepetitions;
  let interval=previousInterval;

  if(rating==="again"){
    repetitions=0;
    interval=0;
    ease=Math.max(1.3,ease-0.2);
  }else if(rating==="hard"){
    repetitions+=1;
    ease=Math.max(1.3,ease-0.15);
    interval=previousInterval===0?1:Math.max(1,Math.round(previousInterval*1.2));
  }else if(rating==="good"){
    repetitions+=1;
    interval=previousRepetitions===0?1:previousRepetitions===1?3:Math.max(4,Math.round(Math.max(3,previousInterval)*ease));
  }else{
    repetitions+=1;
    ease=Math.min(2.8,ease+0.1);
    interval=previousRepetitions===0?3:previousRepetitions===1?6:Math.max(7,Math.round(Math.max(3,previousInterval)*ease*1.3));
  }

  // Cap intervals to one year; missed cards can be reviewed again without runaway dates.
  interval=Math.min(interval,365);
  const now=new Date();
  const due=new Date(now);
  if(interval===0)due.setMinutes(due.getMinutes()+10);
  else due.setDate(due.getDate()+interval);

  const {error}=await supabaseClient.from("review_queue").update({
    repetitions,
    interval_days:interval,
    due_at:due.toISOString(),
    last_reviewed_at:now.toISOString(),
    ease_factor:Number(ease.toFixed(2)),
  }).eq("id",card.id).eq("user_id",user.id);
  if(error)throw error;
  const {error:xpError}=await supabaseClient.rpc("award_learning_xp",{p_source_type:"review",p_source_id:String(card.id)});
  if(xpError)console.warn("Review XP could not be awarded.",xpError);
}
