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
  return unifiedCards.sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at)).slice(0,30);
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
