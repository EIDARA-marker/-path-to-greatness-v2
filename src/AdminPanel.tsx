import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Plus,Save,Trash2,RefreshCw,ShieldCheck,Lock} from "lucide-react";
import AdminUsers from "./AdminUsers";

type Field={key:string;label:string;kind?:"text"|"number"|"textarea"|"json"|"boolean"|"audio"|"hidden"|"select";required?:boolean;placeholder?:string;options?:string[]};
type Config={key:string;label:string;table:string;order:string;fields:Field[];titleField:string;idField?:string;userPanel?:boolean};
const configs:Config[]=[
 {key:"users",label:"Foydalanuvchilar · sovg‘a",table:"",order:"id",titleField:"email",fields:[],userPanel:true},
 {key:"champions",label:"Season Champions · Hall of Fame",table:"season_champion_records",order:"created_at",titleField:"username_snapshot",fields:[
  {key:"season_id",label:"Season ID",required:true},{key:"season_code",label:"Season code",required:true},{key:"user_id",label:"Winner user UUID",required:true},{key:"username_snapshot",label:"Winner display name",required:true},{key:"rating_scope",label:"Competition category",required:true,placeholder:"overall"},{key:"final_rating",label:"Final rating",kind:"number"},{key:"wins",label:"Wins",kind:"number"},{key:"losses",label:"Losses",kind:"number"},{key:"champion_title",label:"Champion title",required:true,placeholder:"Season Champion"},{key:"frame_item_id",label:"Reward frame item ID"}]},
 {key:"season",label:"Global Season",table:"global_season_settings",order:"id",titleField:"season",fields:[{key:"id",label:"Settings ID (1)",kind:"number",required:true},{key:"season",label:"Season (spring/summer/autumn/winter)",required:true,placeholder:"winter"}]},

 {key:"competitions",label:"Musobaqalar",table:"competitions",order:"created_at",titleField:"title",fields:[
  {key:"title",label:"Musobaqa nomi",required:true},{key:"description",label:"Tavsif",kind:"textarea"},{key:"competition_type",label:"Turi (battle/vocabulary/grammar/reading/speaking/writing/mixed)",required:true,placeholder:"battle"},{key:"status",label:"Holati (draft/published/finished/cancelled)",required:true,placeholder:"draft"},{key:"starts_at",label:"Boshlanish vaqti (ISO 8601)"},{key:"ends_at",label:"Tugash vaqti (ISO 8601)"},{key:"rules",label:"Qoidalar (JSON)",kind:"json"}]},
 {key:"units",label:"Vocabulary · Units",table:"vocab_units",order:"unit_number",titleField:"title",fields:[
  {key:"title",label:"Unit nomi",required:true},{key:"description",label:"Tavsif",kind:"textarea"},{key:"cefr_level",label:"CEFR",required:true,placeholder:"A1–C2"},{key:"book_source",label:"Manba"},{key:"unit_number",label:"Unit raqami",kind:"number",required:true},{key:"is_published",label:"Nashr qilingan",kind:"boolean"}]},
 {key:"words",label:"Vocabulary · Words",table:"vocab_words",order:"sort_order",titleField:"word",fields:[
  {key:"unit_id",label:"Unit ID",kind:"number",required:true},{key:"word",label:"English so‘z",required:true},{key:"pronunciation",label:"Talaffuz"},{key:"translation_uz",label:"O‘zbekcha tarjima",required:true},{key:"definition_en",label:"English definition",kind:"textarea"},{key:"example_en",label:"English example",kind:"textarea"},{key:"example_uz",label:"O‘zbekcha misol",kind:"textarea"},{key:"sort_order",label:"Tartib",kind:"number"}]},
 {key:"grammar",label:"Grammar",table:"grammar_topics",order:"sort_order",titleField:"title",fields:[
  {key:"title",label:"Mavzu nomi",required:true},{key:"cefr_level",label:"CEFR",required:true},{key:"explanation_uz",label:"O‘zbekcha to‘liq izoh",kind:"textarea",required:true},{key:"explanation_en",label:"English explanation",kind:"textarea"},{key:"examples",label:"Misollar (JSON)",kind:"json"},{key:"sort_order",label:"Tartib",kind:"number"},{key:"is_published",label:"Nashr qilingan",kind:"boolean"}]},
 {key:"reading",label:"Reading",table:"reading_materials",order:"sort_order",titleField:"title",fields:[
  {key:"title",label:"Matn sarlavhasi",required:true},{key:"cefr_level",label:"CEFR",required:true},{key:"exam_variant",label:"Imtihon varianti (multilevel/academic/general/standard)",placeholder:"standard"},{key:"exam_part",label:"Passage raqami",kind:"number"},{key:"passage",label:"Reading matni",kind:"textarea",required:true},{key:"is_exam_material",label:"Imtihon bankiga kiritish",kind:"boolean"},{key:"translation_uz",label:"O‘zbekcha tarjima",kind:"textarea"},{key:"questions",label:"Savollar (JSON)",kind:"json"},{key:"vocabulary_notes",label:"Lug‘at izohlari (JSON)",kind:"json"},{key:"published",label:"Nashr qilingan",kind:"boolean"},{key:"sort_order",label:"Tartib",kind:"number"}]},
{key:"listening",label:"Listening",table:"listening_materials",order:"sort_order",titleField:"title",fields:[
  {key:"title",label:"Audio topshiriq nomi",required:true},{key:"cefr_level",label:"CEFR",required:true},{key:"exam_variant",label:"Imtihon varianti (multilevel/academic/general/standard)",placeholder:"standard"},{key:"exam_part",label:"Listening part raqami",kind:"number"},{key:"transcript",label:"Audio matni (foydalanuvchiga ko‘rsatilmaydi)",kind:"textarea",required:true},{key:"questions",label:"Savollar (JSON)",kind:"json",required:true},{key:"audio_path",label:"Haqiqiy audioyozuv (MP3/WAV/OGG)",kind:"audio"},{key:"audio_source",label:"Audio manbasi (faqat inson ovozida yozilgan faylni authentic_recording deb belgilang)",kind:"select",options:["pending_upload","authentic_recording","tts_demo"]},{key:"is_exam_material",label:"Imtihon bankiga kiritish",kind:"boolean"},{key:"voice_locale",label:"Ovoz tili",placeholder:"en-GB"},{key:"guidance_uz",label:"O‘zbekcha ko‘rsatma",kind:"textarea"},{key:"published",label:"Nashr qilingan",kind:"boolean"},{key:"sort_order",label:"Tartib",kind:"number"}]}, {key:"speaking",label:"Speaking",table:"speaking_prompts",order:"sort_order",titleField:"title",fields:[
  {key:"title",label:"Topshiriq nomi",required:true},{key:"prompt",label:"Savol/topshiriq",kind:"textarea",required:true},{key:"cefr_level",label:"CEFR",required:true},{key:"suggested_duration_seconds",label:"Vaqt (soniya)",kind:"number"},{key:"exam_variant",label:"Imtihon varianti",placeholder:"multilevel / academic / general"},{key:"exam_part",label:"Speaking qismi",kind:"number"},{key:"is_exam_material",label:"Imtihon bankiga kiritish",kind:"boolean"},{key:"follow_up_questions",label:"Qo‘shimcha savollar (JSON)",kind:"json"},{key:"guidance_uz",label:"O‘zbekcha ko‘rsatma",kind:"textarea"},{key:"published",label:"Nashr qilingan",kind:"boolean"},{key:"sort_order",label:"Tartib",kind:"number"}]},
 {key:"writing",label:"Writing",table:"writing_tasks",order:"sort_order",titleField:"title",fields:[
  {key:"title",label:"Topshiriq nomi",required:true},{key:"prompt",label:"Writing topshirig‘i",kind:"textarea",required:true},{key:"task_type",label:"Yo‘nalish (CEFR/IELTS)",required:true,placeholder:"CEFR"},{key:"task_kind",label:"Topshiriq turi",required:true,placeholder:"Task 1 · Academic"},{key:"cefr_level",label:"Daraja (CEFR yoki IELTS)",required:true},{key:"min_words",label:"Minimal so‘z",kind:"number"},{key:"max_words",label:"Maksimal so‘z",kind:"number"},{key:"guidance_uz",label:"O‘zbekcha ko‘rsatma",kind:"textarea"},{key:"criteria",label:"Baholash mezonlari (JSON)",kind:"json"},{key:"exam_variant",label:"Imtihon varianti",placeholder:"multilevel / academic / general"},{key:"is_exam_material",label:"Imtihon bankiga kiritish",kind:"boolean"},{key:"published",label:"Nashr qilingan",kind:"boolean"},{key:"sort_order",label:"Tartib",kind:"number"}]},
 {key:"shop",label:"Shop items",table:"shop_items",order:"category",titleField:"name",fields:[
  {key:"id",label:"Item ID",required:true},{key:"category",label:"Kategoriya",required:true},{key:"name",label:"Nomi",required:true},{key:"description_uz",label:"O‘zbekcha tavsif",kind:"textarea"},{key:"price_qc",label:"QC narxi",kind:"number",required:true},{key:"price_dc",label:"DC narxi (0 bo‘lsa QC ishlatiladi)",kind:"number",required:true,placeholder:"0"},{key:"rarity",label:"Noyoblik (common/rare/epic/legendary/mythic)",placeholder:"common"},{key:"unlock_level",label:"Ochish uchun kerakli level",kind:"number"},{key:"frame_shape",label:"Ramka shakli",placeholder:"circle / rectangle"},{key:"acquisition",label:"Olish usuli",placeholder:"shop / quest / achievement"},{key:"image_url",label:"Rasm URL"},{key:"is_active",label:"Faol",kind:"boolean"},{key:"is_limited",label:"Cheklangan",kind:"boolean"},{key:"stock_remaining",label:"Qoldiq (bo‘sh = cheksiz)",kind:"number"}]},
 {key:"questions",label:"Quiz questions",table:"quiz_questions",order:"sort_order",titleField:"prompt",fields:[
  {key:"content_type",label:"Bo‘lim (vocabulary/grammar/reading)",required:true},{key:"cefr_level",label:"CEFR"},{key:"unit_id",label:"Unit ID",kind:"number"},{key:"grammar_topic_id",label:"Grammar topic ID",kind:"number"},{key:"reading_material_id",label:"Reading ID",kind:"number"},{key:"prompt",label:"Savol",kind:"textarea",required:true},{key:"choices",label:"Variantlar JSON",kind:"json",required:true},{key:"question_format",label:"Savol formati"},{key:"explanation_uz",label:"O‘zbekcha izoh",kind:"textarea"},{key:"points",label:"Ball",kind:"number"},{key:"published",label:"Nashr qilingan",kind:"boolean"},{key:"sort_order",label:"Tartib",kind:"number"}]},
 {key:"answerKeys",label:"Test javob kalitlari",table:"quiz_answer_keys",order:"question_id",titleField:"question_id",idField:"question_id",fields:[
  {key:"question_id",label:"Savol ID",kind:"number",required:true},{key:"accepted_answers",label:"Qabul qilinadigan javoblar (JSON array)",kind:"json",required:true},{key:"explanation_uz",label:"Javob izohi",kind:"textarea"}]}
];
function blankFor(config:Config){return Object.fromEntries(config.fields.map(f=>[f.key,f.kind==="json"?"[]":f.kind==="boolean"?false:f.kind==="select"?(f.options?.[0]??""):""]));}
export default function AdminPanel(){
 const [allowed,setAllowed]=useState(false),[checking,setChecking]=useState(true),[section,setSection]=useState(configs[0].key);
 const [rows,setRows]=useState<any[]>([]),[form,setForm]=useState<Record<string,any>>({}),[editing,setEditing]=useState<string|number|null>(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const [audioUploading,setAudioUploading]=useState(false),[audioPreviewUrl,setAudioPreviewUrl]=useState("");
 const config=useMemo(()=>configs.find(x=>x.key===section)??configs[0],[section]);
 const load=useCallback(async()=>{
  if(!supabaseClient||config.userPanel)return;
  setBusy(true);
  const {data,error}=await supabaseClient.from(config.table).select("*").order(config.order,{ascending:true}).limit(150);
  if(error)setNotice(error.message);else setRows(data??[]);
  setBusy(false);
 },[config]);
 useEffect(()=>{let live=true;(async()=>{if(!supabaseClient){if(live){setNotice("Supabase sozlamalari topilmadi.");setChecking(false);}return;}
  const {data,error}=await supabaseClient.rpc("current_user_is_admin");
  if(live){setAllowed(!error&&data===true);if(error)setNotice("Admin huquqini tekshirib bo‘lmadi: "+error.message);setChecking(false);}
 })();return()=>{live=false};},[]);
 useEffect(()=>{if(allowed)void load();},[allowed,load]);
 const beginNew=()=>{setEditing(null);setForm(blankFor(config));setNotice("");setAudioPreviewUrl("");};
 const beginEdit=(row:any)=>{setEditing(row[config.idField??"id"]);const next:Record<string,any>={};for(const f of config.fields){const value=row[f.key];next[f.key]=f.kind==="json"?JSON.stringify(value??[],null,2):value??(f.kind==="boolean"?false:"");}setForm(next);setNotice("");setAudioPreviewUrl("");if(config.key==="listening"&&row.audio_path&&supabaseClient){void supabaseClient.storage.from("exam-listening-audio").createSignedUrl(row.audio_path,3600).then(({data})=>setAudioPreviewUrl(data?.signedUrl??""));}};
 const uploadExamAudio=async(file:File,fieldKey:string)=>{if(!supabaseClient)return;if(!file.type.startsWith("audio/")){setNotice("Faqat audio fayl yuklang.");return;}if(file.size>50*1024*1024){setNotice("Audio fayl 50 MB dan katta bo‘lmasligi kerak.");return;}setAudioUploading(true);setNotice("");try{const {data:{user},error:userError}=await supabaseClient.auth.getUser();if(userError)throw userError;if(!user)throw new Error("Admin hisobiga qayta kiring.");const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");const fileToken=typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);const path=`${user.id}/${fileToken}-${safeName}`;const {error}=await supabaseClient.storage.from("exam-listening-audio").upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;setForm(v=>({...v,[fieldKey]:path,audio_source:"pending_upload"}));const {data:signed}=await supabaseClient.storage.from("exam-listening-audio").createSignedUrl(path,3600);setAudioPreviewUrl(signed?.signedUrl??"");setNotice("Haqiqiy audioyozuv yuklandi. Saqlashni bosing.");}catch(e:any){setNotice("Audio yuklanmadi: "+(e?.message||"xatolik"));}finally{setAudioUploading(false);}};
 const save=async()=>{
  if(!supabaseClient)return;
  const payload:Record<string,any>={};
  try{
   for(const f of config.fields){const raw=form[f.key];if(f.required&&(raw===undefined||raw===null||String(raw).trim()===""))throw new Error(f.label+" maydoni majburiy.");
    if(f.kind==="json")payload[f.key]=typeof raw==="string"?JSON.parse(raw||"[]"):raw;
    else if(f.kind==="number")payload[f.key]=raw===""||raw===null?null:Number(raw);
    else if(f.kind==="boolean")payload[f.key]=Boolean(raw);
    else payload[f.key]=raw??"";
   }
  }catch(e:any){setNotice("Saqlash xatosi: "+(e.message||"Ma’lumotni tekshiring."));return;}
  setBusy(true);setNotice("");
  const result=editing===null?await supabaseClient.from(config.table).insert(payload):await supabaseClient.from(config.table).update(payload).eq(config.idField??"id",editing);
  if(result.error)setNotice("Saqlanmadi: "+result.error.message);
  else{setNotice("Ma’lumot muvaffaqiyatli saqlandi.");setForm({});setEditing(null);await load();}
  setBusy(false);
 };
 const remove=async(id:string|number)=>{if(!supabaseClient||!window.confirm("Ushbu yozuvni o‘chirishni tasdiqlaysizmi?"))return;setBusy(true);const {error}=await supabaseClient.from(config.table).delete().eq(config.idField??"id",id);setNotice(error?"O‘chirish xatosi: "+error.message:"Yozuv o‘chirildi.");await load();setBusy(false);};
 if(checking)return <div className="word"><p>Admin huquqi tekshirilmoqda…</p></div>;
 if(!allowed)return <div className="word"><Lock/><h2>Ruxsat yo‘q</h2><p>Bu bo‘lim faqat tasdiqlangan Super Admin va administratorlar uchun.</p>{notice&&<div className="notice">{notice}</div>}</div>;
 if(config.userPanel)return <div className="word admin-panel">
  <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}><ShieldCheck/><div><h2>Admin boshqaruv paneli</h2><small>Foydalanuvchilarga Pro, QC, XP va admin huquqi berish</small></div></div>
  <div className="vocab-modebar" style={{flexWrap:"wrap",marginTop:16}}>{configs.map(c=><button key={c.key} className={section===c.key?"sel":""} onClick={()=>{setSection(c.key);setForm({});setEditing(null);setNotice("");}}>{c.label}</button>)}</div>
  <div style={{marginTop:16}}><AdminUsers/></div>
 </div>;
 return <div className="word admin-panel">
  <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}><ShieldCheck/><div><h2>Admin boshqaruv paneli</h2><small>Kontentni xavfsiz boshqarish · RLS orqali himoyalangan</small></div></div>
  <div className="vocab-modebar" style={{flexWrap:"wrap",marginTop:16}}>{configs.map(c=><button key={c.key} className={section===c.key?"sel":""} onClick={()=>{setSection(c.key);setForm({});setEditing(null);setNotice("");}}>{c.label}</button>)}</div>
  <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",margin:"16px 0"}}><b>{config.label}</b><span>{rows.length} ta yozuv (150 tagacha ko‘rsatiladi)</span><button onClick={beginNew}><Plus size={16}/> Yangi qo‘shish</button><button onClick={()=>void load()} disabled={busy}><RefreshCw size={16}/> Yangilash</button></div>
  {notice&&<div className="notice">{notice}</div>}
  {Object.keys(form).length>0&&<section className="example" style={{display:"grid",gap:10}}>
   <h3>{editing===null?"Yangi yozuv":"Yozuvni tahrirlash"}</h3>
   {config.fields.filter(f=>f.kind!=="hidden").map(f=><label key={f.key} style={{display:"grid",gap:5}}>
    <span>{f.label}{f.required?" *":""}</span>
    {f.kind==="select"?<select value={String(form[f.key]??"")} onChange={e=>setForm(v=>({...v,[f.key]:e.target.value}))}>{(f.options??[]).map(option=><option key={option} value={option}>{option}</option>)}</select>:f.kind==="audio"?<><input type="file" accept="audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm" disabled={audioUploading} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadExamAudio(file,f.key);e.currentTarget.value="";}}/>{form[f.key]&&<small>Yuklangan: {String(form[f.key])}</small>}{audioPreviewUrl&&<audio controls src={audioPreviewUrl} style={{width:"100%"}}/>}{audioUploading&&<small>Audio yuklanmoqda…</small>}</>:f.kind==="boolean"?<input type="checkbox" checked={Boolean(form[f.key])} onChange={e=>setForm(v=>({...v,[f.key]:e.target.checked}))}/>:f.kind==="textarea"||f.kind==="json"?<textarea rows={f.kind==="json"?5:4} value={String(form[f.key]??"")} placeholder={f.kind==="json"?"JSON formatida kiriting":""} onChange={e=>setForm(v=>({...v,[f.key]:e.target.value}))}/>:<input type={f.kind==="number"?"number":"text"} value={String(form[f.key]??"")} placeholder={f.placeholder??""} onChange={e=>setForm(v=>({...v,[f.key]:e.target.value}))}/>}
   </label>)}
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="lime" onClick={()=>void save()} disabled={busy}><Save size={16}/> Saqlash</button><button onClick={()=>{setForm({});setEditing(null);}}>Bekor qilish</button></div>
  </section>}
  <div style={{display:"grid",gap:8,marginTop:14}}>{rows.map(row=><div key={row[config.idField??"id"]} className="example" style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
   <div><b>#{row[config.idField??"id"]} · {String(row[config.titleField]??"Untitled").slice(0,110)}</b><small style={{display:"block"}}>{row.cefr_level??row.content_type??""} {row.is_published===false||row.published===false?"· Draft":"· Published"}</small></div>
   <div style={{display:"flex",gap:6}}><button onClick={()=>beginEdit(row)}>Tahrirlash</button><button onClick={()=>void remove(row[config.idField??"id"])} disabled={busy}><Trash2 size={15}/></button></div>
  </div>)}</div>
 </div>;
}
