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
  source_table:"review_queue"|"learning_review_items";
};

const normalise = (value:unknown) =>
  String(value??"").trim().toLocaleLowerCase().replace(/\s+/g," ");

export async function loadDueReviewCards():Promise<ReviewCard[]>{
  if(!supabaseClient)return [];
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)return [];
  const now=new Date().toISOString();
  const [{data:queue,error:queueError},{data:generic,error:genericError}]=await Promise.all([
    supabaseClient.from("review_queue")
      .select("id,item_type,item_id,due_at,interval_days,repetitions")
      .eq("user_id",user.id).lte("due_at",now).order("due_at").limit(100),
    supabaseClient.from("learning_review_items")
      .select("id,source_id,prompt,answer,explanation,due_at,interval_days,repetitions,resolved_at")
      .eq("user_id",user.id).eq("skill","vocabulary")
      .is("resolved_at",null).lte("due_at",now).order("due_at").limit(5000),
  ]);
  if(queueError)throw queueError;
  if(genericError)throw genericError;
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
  const genericRows=generic??[];
  const genericKeys=new Set(genericRows.filter(x=>!x.resolved_at).map(x=>normalise(x.prompt)));
  let localWords=new Map<number,any>();
  if(vocabIds.some(id=>!words.has(id))){
    const localVocabulary=await import("../data/coreVocabulary.json");
    localWords=new Map((localVocabulary.default.entries as any[]).map((item:any)=>[Number(item.id),item]));
  }
  const cards:ReviewCard[]=[];
  genericRows.forEach(row=>{
    if(row.resolved_at||new Date(row.due_at).getTime()>Date.now())return;
    cards.push({
      id:row.id,
      item_type:"vocabulary",
      item_id:row.id,
      due_at:row.due_at,
      interval_days:row.interval_days,
      repetitions:row.repetitions,
      prompt:row.prompt,
      answer:row.answer,
      detail:row.explanation||"",
      source_table:"learning_review_items",
    });
  });
  rows.forEach(row=>{
    if(row.item_type==="vocabulary"){
      const item:any=words.get(row.item_id)??localWords.get(row.item_id);if(!item)return;
      if(genericKeys.has(normalise(item.word)))return;
      cards.push({
        ...row,
        prompt:item.word,
        answer:item.translation_uz||item.translationUz||"Tarjima kiritilmagan",
        detail:item.example_en||item.exampleEn||"",
        source_table:"review_queue",
      } as ReviewCard);
      return;
    }
    const item=topics.get(row.item_id);if(!item)return;
    cards.push({
      ...row,
      prompt:item.title,
      answer:item.explanation_uz||"Izoh kiritilmagan",
      detail:"Grammar topic",
      source_table:"review_queue",
    } as ReviewCard);
  });
  return cards.sort((a,b)=>a.due_at.localeCompare(b.due_at)).slice(0,30);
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
  const update={
    repetitions,interval_days:interval,due_at:due.toISOString(),last_reviewed_at:new Date().toISOString(),
    ease_factor:rating==="hard"?2.3:rating==="easy"?2.7:2.5,
  };
  const result=card.source_table==="learning_review_items"
    ?await supabaseClient.from("learning_review_items").update({...update,updated_at:new Date().toISOString()}).eq("id",card.id)
    :await supabaseClient.from("review_queue").update(update).eq("id",card.id);
  if(result.error)throw result.error;
}
