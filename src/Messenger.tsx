import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabaseClient } from "./lib/supabase";
import { Search, Plus, Send, Users, Megaphone, MessageCircle, ArrowLeft, Paperclip, Video, Smile, MoreHorizontal, ShieldAlert, Trash2, Pencil, Radio, CircleDot, X, Pin, Reply, Forward, Ban, Flag, UserPlus, LogOut, Eye, Download } from "lucide-react";

type Profile = { id:string; username:string|null; display_name:string|null; avatar_url:string|null; bio?:string; player_number?:string|null; pro_active?:boolean };
type Chat = { id:string; type:"direct"|"group"|"channel"; title:string|null; last_message_at:string|null; created_at:string; other?:Profile; members?:Profile[]; role?:string; lastMessage?:string|null; lastSenderId?:string|null; unreadCount?:number };
type Msg = { id:string; conversation_id:string; sender_id:string; body:string; message_type:string; created_at:string; edited_at:string|null; deleted_at:string|null; reply_to_id?:string|null };
type Story = { id:string; user_id:string; media_path:string; media_type:"image"|"video"; caption:string; expires_at:string; profile?:Profile };

const nickname=(profile?:Pick<Profile,"username"|"display_name">|null,fallback="Foydalanuvchi")=>profile?.username?.trim()||profile?.display_name?.trim()||fallback;

export default function Messenger(){
 const [userId,setUserId]=useState("");
 const [myProfile,setMyProfile]=useState<Profile|null>(null);
 const [profileView,setProfileView]=useState<Profile|null>(null);
 const [profileEditing,setProfileEditing]=useState(false);
 const [profileUsernameDraft,setProfileUsernameDraft]=useState("");
 const [profileBioDraft,setProfileBioDraft]=useState("");
 const [chats,setChats]=useState<Chat[]>([]);
 const [active,setActive]=useState<Chat|null>(null);
 const [messages,setMessages]=useState<Msg[]>([]);
 const [readCounts,setReadCounts]=useState<Record<string,number>>({});
 const [reactionsByMessage,setReactionsByMessage]=useState<Record<string,Record<string,number>>>({});
 const [profiles,setProfiles]=useState<Record<string,Profile>>({});
 const [search,setSearch]=useState("");
 const [people,setPeople]=useState<Profile[]>([]);
 const [draft,setDraft]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [stories,setStories]=useState<Story[]>([]);
 const [online,setOnline]=useState<string[]>([]);
 const [typing,setTyping]=useState(false);
 const [showCreate,setShowCreate]=useState<"group"|"channel"|null>(null);
 const [newTitle,setNewTitle]=useState("");
 const [newDescription,setNewDescription]=useState("");
 const [activePanel,setActivePanel]=useState<"chats"|"people"|"stories"|"channels">("chats");
 const [editing,setEditing]=useState<string|null>(null);
 const [editDraft,setEditDraft]=useState("");
 const [uploadBusy,setUploadBusy]=useState(false);
 const [attachments,setAttachments]=useState<Record<string,{url:string;name:string;mime:string}>>({});
 const [replying,setReplying]=useState<Msg|null>(null);
 const [pinned,setPinned]=useState<string[]>([]);
 const [publicChannels,setPublicChannels]=useState<any[]>([]);
 const [storyViewer,setStoryViewer]=useState<{url:string;story:Story;views:string[]}|null>(null);
 const messagesEnd=useRef<HTMLDivElement|null>(null);
 const fileRef=useRef<HTMLInputElement|null>(null);
 const storyRef=useRef<HTMLInputElement|null>(null);

 const loadChats=useCallback(async(uid:string)=>{
  const client=supabaseClient;
  if(!client)return;
  const {data:members,error}=await client.from("conversation_members").select("conversation_id,role,last_read_at").eq("user_id",uid).eq("archived",false);
  if(error)throw error;
  const ids=(members??[]).map(x=>x.conversation_id);
  if(!ids.length){setChats([]);return;}
  const [{data:rows,error:chatError},{data:allMembers,error:memberError}]=await Promise.all([
   client.from("conversations").select("id,type,title,last_message_at,created_at").in("id",ids).order("last_message_at",{ascending:false,nullsFirst:false}),
   client.from("conversation_members").select("conversation_id,user_id,role,last_read_at").in("conversation_id",ids)
  ]);
  if(chatError)throw chatError;if(memberError)throw memberError;
  const userIds=Array.from(new Set((allMembers??[]).map(x=>x.user_id)));
  const {data:peopleRows}=await client.from("profiles").select("id,username,display_name,avatar_url,bio,player_number").in("id",userIds);
  const map=new Map((peopleRows??[]).map(p=>[p.id,p as Profile]));
  const {data:recentMessages}=await client.from("messages").select("conversation_id,body,sender_id,created_at,deleted_at").in("conversation_id",ids).order("created_at",{ascending:false}).limit(300);
  const latestByChat=new Map<string,any>();
  for(const msg of recentMessages??[]){if(!latestByChat.has(msg.conversation_id))latestByChat.set(msg.conversation_id,msg);}
  const next=await Promise.all((rows??[]).map(async row=>{
   const roomMembers=(allMembers??[]).filter(m=>m.conversation_id===row.id);
   const selfMember=(members??[]).find(m=>m.conversation_id===row.id);
   const other=roomMembers.find(m=>m.user_id!==uid);
   const last=latestByChat.get(row.id);
   let unreadCount=0;
   let unreadQuery=client.from("messages").select("id",{count:"exact",head:true}).eq("conversation_id",row.id).neq("sender_id",uid).is("deleted_at",null);
   if(selfMember?.last_read_at)unreadQuery=unreadQuery.gt("created_at",selfMember.last_read_at);
   const {count,error:unreadError}=await unreadQuery;
   if(unreadError)console.warn("Unread count failed",unreadError.message);else unreadCount=count??0;
   return {...row,lastMessage:last?.deleted_at?"Xabar o‘chirildi":last?.body??null,lastSenderId:last?.sender_id??null,unreadCount,other:other?map.get(other.user_id):undefined,members:roomMembers.map(m=>map.get(m.user_id)).filter(Boolean) as Profile[],role:roomMembers.find(m=>m.user_id===uid)?.role} as Chat;
  }));
  setProfiles(Object.fromEntries((peopleRows??[]).map(p=>[p.id,p as Profile])));
  setChats(next);
 },[]);

 const loadPublicChannels=useCallback(async()=>{
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("messenger_channels").select("conversation_id,name,description,created_at").eq("is_public",true).limit(50);
  if(error){setNotice(error.message);return;}
  const ids=(data??[]).map(x=>x.conversation_id);
  const {data:joined}=ids.length?await supabaseClient.from("conversation_members").select("conversation_id").eq("user_id",userId).in("conversation_id",ids):{data:[] as any[]};
  const joinedIds=new Set((joined??[]).map(x=>x.conversation_id));
  setPublicChannels((data??[]).map(x=>({...x,joined:joinedIds.has(x.conversation_id)})));
 },[userId]);
 const loadStories=useCallback(async()=>{
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("stories").select("id,user_id,media_path,media_type,caption,expires_at").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(40);
  if(error){console.warn(error);return;}
  const ids=Array.from(new Set((data??[]).map(s=>s.user_id)));
  const {data:ps}=ids.length?await supabaseClient.from("profiles").select("id,username,display_name,avatar_url,bio,player_number").in("id",ids):{data:[] as any[]};
  const map=new Map((ps??[]).map(p=>[p.id,p as Profile]));
  setStories((data??[]).map(s=>({...s,profile:map.get(s.user_id)})));
 },[]);

 const loadMessages=useCallback(async(chat:Chat,uid:string)=>{
  if(!supabaseClient)return;
  const {data,error}=await supabaseClient.from("messages").select("id,conversation_id,sender_id,body,message_type,created_at,edited_at,deleted_at,reply_to_id").eq("conversation_id",chat.id).order("created_at",{ascending:false}).limit(150);
  if(error){setNotice(error.message);return;}
  setMessages(((data??[]) as Msg[]).slice().reverse());
  const ownMessageIds=(data??[]).filter(m=>m.sender_id===uid).map(m=>m.id);
  if(ownMessageIds.length){
   const {data:receipts}=await supabaseClient.from("message_reads").select("message_id,user_id").in("message_id",ownMessageIds);
   const counts:Record<string,number>={};
   for(const receipt of receipts??[]){if(receipt.user_id!==uid)counts[receipt.message_id]=(counts[receipt.message_id]??0)+1;}
   setReadCounts(counts);
  }else setReadCounts({});
  const ids=(data??[]).map(m=>m.id);
  if(ids.length){
   const {data:reactionRows}=await supabaseClient.from("message_reactions").select("message_id,reaction").in("message_id",ids);
   const grouped:Record<string,Record<string,number>>={};
   for(const reaction of reactionRows??[]){grouped[reaction.message_id]??={};grouped[reaction.message_id][reaction.reaction]=(grouped[reaction.message_id][reaction.reaction]??0)+1;}
   setReactionsByMessage(grouped);
  }else setReactionsByMessage({});
  if(ids.length){
   const {data:files}=await supabaseClient.from("message_attachments").select("message_id,storage_path,file_name,mime_type").in("message_id",ids);
   const fileMap:Record<string,{url:string;name:string;mime:string}>={};
   for(const file of files??[]){const {data:link}=await supabaseClient.storage.from("messenger-media").createSignedUrl(file.storage_path,3600);if(link?.signedUrl)fileMap[file.message_id]={url:link.signedUrl,name:file.file_name,mime:file.mime_type};}
   setAttachments(fileMap);
  }else setAttachments({});
  const {data:pins}=await supabaseClient.from("message_pins").select("message_id").eq("conversation_id",chat.id);
  setPinned((pins??[]).map(p=>p.message_id));
  const unread=(data??[]).filter(m=>m.sender_id!==uid);
  if(unread.length){
   await supabaseClient.from("message_reads").upsert(unread.map(m=>({message_id:m.id,user_id:uid})),{onConflict:"message_id,user_id"});
   await supabaseClient.from("conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",chat.id).eq("user_id",uid);
   await loadChats(uid);
  }
 },[loadChats]);

 useEffect(()=>{
  let mounted=true;
  async function init(){
   if(!supabaseClient){setNotice("Supabase ulanishi topilmadi. VITE_SUPABASE_URL va anon key sozlamalarini tekshiring.");return;}
   const {data:{user},error}=await supabaseClient.auth.getUser();
   if(error||!user){setNotice("Messenger’dan foydalanish uchun hisobga kiring.");return;}
   if(!mounted)return;
   setUserId(user.id);
   const {data:profile}=await supabaseClient.from("profiles").select("id,username,display_name,avatar_url,bio,player_number").eq("id",user.id).maybeSingle();
   if(mounted)setMyProfile(profile as Profile|null);
   try{await loadChats(user.id);await loadStories();}catch(e:any){setNotice(e?.message??"Messenger yuklanmadi.");}
  }
  void init();
  const authSub=supabaseClient?.auth.onAuthStateChange((_event,session)=>{if(session?.user&&mounted){setUserId(session.user.id);void loadChats(session.user.id);}});
  return()=>{mounted=false;authSub?.data.subscription.unsubscribe();};
 },[loadChats,loadStories]);
 useEffect(()=>{if(userId)void loadPublicChannels();},[userId,loadPublicChannels]);
 useEffect(()=>{if(!supabaseClient||!userId)return;
  const unreadChannel=supabaseClient.channel("messenger-unread-"+userId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},payload=>{
    const incoming=payload.new as Msg;
    if(incoming.sender_id!==userId)void loadChats(userId);
   }).subscribe();
  return()=>{void supabaseClient?.removeChannel(unreadChannel);};
 },[userId,loadChats]);


 useEffect(()=>{
  if(!supabaseClient||!userId)return;
  const presence=supabaseClient.channel("ptg-messenger-presence",{config:{presence:{key:userId}}});
  presence.on("presence",{event:"sync"},()=>setOnline(Object.keys(presence.presenceState())));
  presence.subscribe(async status=>{if(status==="SUBSCRIBED")await presence.track({user_id:userId,online_at:new Date().toISOString()});});
  return()=>{void supabaseClient?.removeChannel(presence);};
 },[userId]);

 useEffect(()=>{
  if(!active||!userId||!supabaseClient)return;
  void loadMessages(active,userId);
  const channel=supabaseClient.channel("messenger-chat-"+active.id)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"conversation_id=eq."+active.id},payload=>{
    const next=payload.new as Msg;
    setMessages(current=>current.some(m=>m.id===next.id)?current:[...current,next].sort((a,b)=>new Date(a.created_at).getTime()-new Date(b.created_at).getTime()));
    void loadChats(userId);
    if(next.sender_id!==userId)void supabaseClient?.from("message_reads").upsert({message_id:next.id,user_id:userId},{onConflict:"message_id,user_id"});
   })
   .on("postgres_changes",{event:"UPDATE",schema:"public",table:"messages",filter:"conversation_id=eq."+active.id},payload=>{
    const next=payload.new as Msg;setMessages(current=>current.map(m=>m.id===next.id?next:m));
   })
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"message_attachments"},()=>{void loadMessages(active,userId);})
   .on("broadcast",{event:"typing"},payload=>{if(payload.payload?.user_id!==userId){setTyping(true);window.setTimeout(()=>setTyping(false),1800);}})
   .subscribe();
  return()=>{void supabaseClient?.removeChannel(channel);setTyping(false);};
 },[active?.id,userId,loadMessages]);

 useEffect(()=>{messagesEnd.current?.scrollIntoView({behavior:"smooth"});},[messages]);

 const searchPeople=async()=>{
  if(!supabaseClient||!search.trim())return;
  setBusy(true);setNotice("");
  const term=search.trim().replace(/[,%()]/g," ");
  const {data,error}=await supabaseClient.from("profiles").select("id,username,display_name,avatar_url,bio,player_number").neq("id",userId).or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%").limit(20);
  if(error)setNotice(error.message);else setPeople((data??[]) as Profile[]);
  setBusy(false);setActivePanel("people");
 };
 const openDirect=async(person:Profile)=>{
  if(!supabaseClient)return;
  setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("messenger_create_direct_chat",{p_other_user:person.id});
  if(error){setNotice(error.message);setBusy(false);return;}
  await loadChats(userId);
  const chatId=data as string;
  const found=chats.find(c=>c.id===chatId);
  setActive(found??{id:chatId,type:"direct",title:null,last_message_at:null,created_at:new Date().toISOString(),other:person});
  setActivePanel("chats");setPeople([]);setSearch("");setBusy(false);
 };
 const sendMessage=async()=>{
  if(!supabaseClient||!active||!draft.trim())return;
  const body=draft.trim();setDraft("");
  const {error}=await supabaseClient.from("messages").insert({conversation_id:active.id,sender_id:userId,body,message_type:"text",reply_to_id:replying?.id??null});
  if(error){setDraft(body);setNotice(error.message);return;} setReplying(null);
  await loadChats(userId);
  if(active.type==="channel"){
   const {data:latest}=await supabaseClient.from("messages").select("id").eq("conversation_id",active.id).eq("sender_id",userId).order("created_at",{ascending:false}).limit(1).maybeSingle();
   if(latest)await supabaseClient.from("channel_posts").insert({conversation_id:active.id,message_id:latest.id});
  }
 };
 const sendTyping=()=>{if(active&&supabaseClient)void supabaseClient.channel("messenger-chat-"+active.id).send({type:"broadcast",event:"typing",payload:{user_id:userId}});};
 const createSpace=async()=>{
  if(!supabaseClient||!showCreate||!newTitle.trim())return;
  setBusy(true);setNotice("");
  const rpc=showCreate==="group"?"messenger_create_group":"messenger_create_channel";
  const args=showCreate==="group"?{p_name:newTitle.trim(),p_description:newDescription,p_member_ids:[]}:{p_name:newTitle.trim(),p_description:newDescription,p_is_public:true};
  const {data,error}=await supabaseClient.rpc(rpc,args);
  if(error)setNotice(error.message);else{await loadChats(userId);const c={id:data as string,type:showCreate,title:newTitle,last_message_at:null,created_at:new Date().toISOString()} as Chat;setActive(c);setShowCreate(null);setNewTitle("");setNewDescription("");}
  setBusy(false);
 };
 const uploadAttachment=async(file:File)=>{
  if(!supabaseClient||!active)return;
  const maxSize=50*1024*1024;
  const allowed=["image/jpeg","image/png","image/gif","image/webp","video/mp4","video/webm","audio/mpeg","audio/ogg","audio/webm","application/pdf","text/plain"];
  if(file.size>maxSize){setNotice("Fayl 50 MB dan katta. Kichikroq fayl tanlang.");return;}
  if(!allowed.includes(file.type)){setNotice("Bu fayl turi Messenger’da qo‘llab-quvvatlanmaydi.");return;}
  setUploadBusy(true);setNotice("");
  let uploadedPath:string|null=null;
  try{
   const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
   const path=active.id+"/"+userId+"/"+crypto.randomUUID()+"-"+safeName;
   const {error:uploadError}=await supabaseClient.storage.from("messenger-media").upload(path,file,{contentType:file.type,upsert:false});
   if(uploadError)throw uploadError;
   uploadedPath=path;
   const kind=file.type.startsWith("image/")?"image":file.type.startsWith("video/")?"video":file.type.startsWith("audio/")?"voice":"file";
   const {data:msg,error:msgError}=await supabaseClient.from("messages").insert({conversation_id:active.id,sender_id:userId,body:file.name,message_type:kind}).select("id").single();
   if(msgError)throw msgError;
   const {error:attachError}=await supabaseClient.from("message_attachments").insert({message_id:msg.id,storage_path:path,file_name:file.name,mime_type:file.type||"application/octet-stream",file_size:file.size});
   if(attachError){
    // Remove the placeholder message too, so a failed attachment leaves no orphan chat entry.
    await supabaseClient.from("messages").delete().eq("id",msg.id).eq("sender_id",userId);
    throw attachError;
   }
   void loadMessages(active,userId);void loadChats(userId);
  }catch(e:any){
   if(uploadedPath)await supabaseClient.storage.from("messenger-media").remove([uploadedPath]);
   setNotice(e?.message??"Fayl yuborilmadi.");
  }
  finally{setUploadBusy(false);}
 };
 const uploadStory=async(file:File)=>{
  if(!supabaseClient)return;
  const maxSize=150*1024*1024;
  if(file.size>maxSize){setNotice("Story 150 MB dan oshmasligi kerak.");return;}
  if(!["image/jpeg","image/png","image/webp","video/mp4","video/webm"].includes(file.type)){setNotice("Story faqat JPG, PNG, WEBP yoki MP4/WEBM bo‘lishi mumkin.");return;}
  setUploadBusy(true);setNotice("");
  let uploadedPath:string|null=null;
  try{
   const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
   const path=userId+"/"+crypto.randomUUID()+"-"+safeName;
   const {error:upErr}=await supabaseClient.storage.from("messenger-stories").upload(path,file,{contentType:file.type});
   if(upErr)throw upErr;
   uploadedPath=path;
   const {error}=await supabaseClient.from("stories").insert({user_id:userId,media_path:path,media_type:file.type.startsWith("video/")?"video":"image"});
   if(error)throw error;
   await loadStories();
  }catch(e:any){
   if(uploadedPath)await supabaseClient.storage.from("messenger-stories").remove([uploadedPath]);
   setNotice(e?.message??"Story yuklanmadi.");
  }
  finally{setUploadBusy(false);}
 };
 const editMessage=async(id:string)=>{
  if(!supabaseClient||!editDraft.trim())return;
  const {error}=await supabaseClient.from("messages").update({body:editDraft.trim(),edited_at:new Date().toISOString()}).eq("id",id).eq("sender_id",userId);
  if(error)setNotice(error.message);else{setEditing(null);setEditDraft("");}
 };
 const deleteMessage=async(id:string)=>{
  if(!supabaseClient)return;
  const {error}=await supabaseClient.from("messages").update({body:"Xabar o‘chirildi",deleted_at:new Date().toISOString()}).eq("id",id).eq("sender_id",userId);
  if(error)setNotice(error.message);
 };
 const joinChannel=async(id:string)=>{
  if(!supabaseClient)return;
  const {error}=await supabaseClient.rpc("messenger_join_public_channel",{p_conversation:id});
  if(error)setNotice(error.message);else{await loadChats(userId);await loadPublicChannels();setActivePanel("chats");}
 };
 const manageMember=async(member:Profile)=>{
  if(!supabaseClient||!active)return;
  const roster=(active.members??[]).filter(x=>x.id!==userId);const chosen=window.prompt("A’zoni raqam bilan tanlang:\\n"+roster.map((x,i)=>(i+1)+". "+nickname(x)).join("\n"));const target=roster[Number(chosen)-1];if(!target){setNotice("A’zo tanlanmadi.");return;}const action=window.prompt(nickname(target)+" uchun amal: remove yoki role (admin/moderator/member)","role");
  if(!action)return;
  if(action==="remove"||action==="leave"){
   const {error}=await supabaseClient.rpc("messenger_manage_member",{p_conversation:active.id,p_user:target.id,p_action:action,p_role:"member"});
   if(error)setNotice(error.message);else await loadChats(userId);
  }else if(action==="role"){
   const role=window.prompt("Yangi rol: admin, moderator yoki member","moderator");
   if(!role)return;
   const {error}=await supabaseClient.rpc("messenger_manage_member",{p_conversation:active.id,p_user:target.id,p_action:"role",p_role:role});
   if(error)setNotice(error.message);else await loadChats(userId);
  }else setNotice("Amal noto‘g‘ri kiritildi.");
 };
 const togglePin=async(m:Msg)=>{
  if(!supabaseClient||!active)return;
  const pin=!pinned.includes(m.id);
  const {error}=await supabaseClient.rpc("messenger_toggle_pin",{p_conversation:active.id,p_message:m.id,p_pin:pin});
  if(error)setNotice(error.message);else setPinned(old=>pin?[...old,m.id]:old.filter(id=>id!==m.id));
 };
 const forwardMessage=async(m:Msg)=>{
  if(!supabaseClient)return;
  const choices=chats.filter(c=>c.id!==active?.id);
  const selected=window.prompt("Xabarni qaysi chatga yuboramiz? Raqamini tanlang:\n"+choices.map((c,i)=>(i+1)+". "+titleFor(c)).join("\n"));
  const index=Number(selected)-1, target=choices[index];
  if(!target)return;
  const {error}=await supabaseClient.from("messages").insert({conversation_id:target.id,sender_id:userId,body:m.body,message_type:"text"});
  if(error)setNotice(error.message);else setNotice("Xabar "+titleFor(target)+" chatiga uzatildi.");
 };
 const blockUser=async()=>{
  if(!supabaseClient||!active?.other)return;
  if(!window.confirm(nickname(active.other)+" foydalanuvchisini bloklaysizmi?"))return;
  const {error}=await supabaseClient.from("user_blocks").upsert({blocker_id:userId,blocked_id:active.other.id},{onConflict:"blocker_id,blocked_id"});
  if(error)setNotice(error.message);else{setNotice("Foydalanuvchi bloklandi.");setActive(null);await loadChats(userId);}
 };
 const reportUser=async()=>{
  if(!supabaseClient||!active)return;
  const reason=window.prompt("Shikoyat sababini yozing:");
  if(!reason?.trim())return;
  const {error}=await supabaseClient.from("user_reports").insert({reporter_id:userId,reported_user_id:active.other?.id??null,conversation_id:active.id,reason:reason.trim()});
  if(error)setNotice(error.message);else setNotice("Shikoyat adminlarga yuborildi.");
 };
 const reactToMessage=async(id:string,emoji:string)=>{
  if(!supabaseClient)return;
  const {error}=await supabaseClient.from("message_reactions").upsert({message_id:id,user_id:userId,reaction:emoji},{onConflict:"message_id,user_id,reaction"});
  if(error)setNotice(error.message);else if(active)void loadMessages(active,userId);
 };
 const saveProfile=async()=>{
  if(!supabaseClient||!profileView||profileView.id!==userId)return;
  const username=profileUsernameDraft.trim().replace(/^@/,"").toLowerCase().replace(/\s+/g,"_");
  const display_name=username;
  if(!/^[a-z0-9_]{3,24}$/.test(username)){setNotice("Nickname 3–24 belgidan iborat bo‘lsin: a–z, 0–9 yoki _.");return;}
  setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.from("profiles").update({display_name,username:username||null,bio:profileBioDraft.trim()}).eq("id",userId).select("id,username,display_name,avatar_url,bio,player_number").single();
  if(error){setNotice(error.code==="23505"||error.message.includes("Bu nickname band")?"Bu nickname band":error.message.includes("Nickname change costs 100 DC")?"Nickname o‘zgartirish uchun 100 DC kerak.":error.message);setBusy(false);return;}
  const updated=data as Profile;setMyProfile(updated);setProfileView(updated);setProfileEditing(false);setBusy(false);
 };
 const formatChatTime=(value:string|null)=>{if(!value)return "";const date=new Date(value);if(Number.isNaN(date.getTime()))return "";const now=new Date();if(date.toDateString()===now.toDateString())return date.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);if(date.toDateString()===yesterday.toDateString())return "Kecha";return date.toLocaleDateString([],{day:"2-digit",month:"short"});};
 const titleFor=(chat:Chat)=>chat.type==="direct"?nickname(chat.other,"Yangi suhbat"):(chat.title??(chat.type==="group"?"Guruh":"Kanal"));
 const activeName=active?titleFor(active):"";
 const filteredChats=useMemo(()=>chats.filter(c=>titleFor(c).toLowerCase().includes(search.toLowerCase())),[chats,search]);
 if(!userId)return <section className="messenger-shell"><div className="messenger-empty"><MessageCircle size={38}/><h2>Messenger</h2><p>{notice||"Hisob ma’lumotlari yuklanmoqda..."}</p></div></section>;
 return <section className="messenger-shell">
  <div className="messenger-top"><div><small>PATH TO GREATNESS</small><h1>Messenger</h1></div><div className="messenger-top-actions"><button className="messenger-user" onClick={()=>myProfile&&setProfileView(myProfile)} title="Profilni ochish">{nickname(myProfile)}</button><button onClick={()=>setShowCreate("group")} title="Yangi guruh"><Users/></button><button onClick={()=>setShowCreate("channel")} title="Yangi kanal"><Megaphone/></button></div></div>
  {notice&&<div className="messenger-notice"><span>{notice}</span><button onClick={()=>setNotice("")}><X size={15}/></button></div>}
  <div className="messenger-tabs"><button className={activePanel==="chats"?"selected":""} onClick={()=>setActivePanel("chats")}><MessageCircle size={16}/> Chatlar</button><button className={activePanel==="people"?"selected":""} onClick={()=>setActivePanel("people")}><Search size={16}/> Odamlar</button><button className={activePanel==="channels"?"selected":""} onClick={()=>setActivePanel("channels")}><Megaphone size={16}/> Kanallar</button><button className={activePanel==="stories"?"selected":""} onClick={()=>setActivePanel("stories")}><CircleDot size={16}/> Stories</button></div>
  {activePanel==="channels"?<div className="messenger-discover">{publicChannels.map(ch=><article key={ch.conversation_id}><div><b>{ch.name}</b><p>{ch.description}</p></div><button onClick={()=>ch.joined?setActive(chats.find(c=>c.id===ch.conversation_id)??{id:ch.conversation_id,type:"channel",title:ch.name,last_message_at:null,created_at:ch.created_at} as Chat):void joinChannel(ch.conversation_id)}>{ch.joined?"Ochish":"Obuna bo‘lish"}</button></article>)}</div>:activePanel==="stories"?<div className="messenger-stories"><button className="story-add" onClick={()=>storyRef.current?.click()}><Plus/><span>Story qo‘shish</span></button>{stories.map(s=><button className="story-card" key={s.id} onClick={async()=>{if(!supabaseClient)return;const {data}=await supabaseClient.storage.from("messenger-stories").createSignedUrl(s.media_path,300);if(data?.signedUrl){const {data:views}=await supabaseClient.from("story_views").select("viewer_id").eq("story_id",s.id);const viewerIds=(views??[]).map(v=>v.viewer_id);let names:string[]=[];if(viewerIds.length){const {data:vp}=await supabaseClient.from("profiles").select("username,display_name").in("id",viewerIds);names=(vp??[]).map(v=>nickname(v));}setStoryViewer({url:data.signedUrl,story:s,views:names});}await supabaseClient.rpc("messenger_increment_story_view",{p_story:s.id});}}><span className="story-ring">{s.profile?.avatar_url?<img src={s.profile.avatar_url}/>:<b>{nickname(s.profile,"U").slice(0,1)}</b>}</span><span>{nickname(s.profile,"User")}</span><small>{new Date(s.expires_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})} gacha</small></button>)}<input ref={storyRef} hidden type="file" accept="image/*,video/mp4,video/webm" onChange={e=>{const f=e.target.files?.[0];if(f)void uploadStory(f);e.currentTarget.value="";}}/></div>:<div className="messenger-workspace">
   <aside className={"messenger-list "+(active?"mobile-hidden":"")}>
    <div className="messenger-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void searchPeople();}} placeholder="Chat yoki username qidirish"/><button onClick={()=>void searchPeople()}><Search size={15}/></button></div>
    {activePanel==="people"?<div className="people-results">{people.map(p=><button className="messenger-person" key={p.id} onClick={()=>void openDirect(p)}><span className="messenger-avatar">{p.avatar_url?<img src={p.avatar_url}/>:nickname(p).slice(0,1)}</span><span><b>{nickname(p)}</b><small>@{p.username??"username-yo‘q"}</small></span><MessageCircle size={16}/></button>)}{!people.length&&<p className="messenger-hint">Username yoki ism yozib qidiring.</p>}</div>:<div className="messenger-chat-list">{filteredChats.map(c=><button className={"messenger-chat-preview "+(active?.id===c.id?"chosen":"")} key={c.id} onClick={()=>setActive(c)}><span className="messenger-avatar">{c.other?.avatar_url&&c.type==="direct"?<img src={c.other.avatar_url}/>:c.type==="channel"?<Megaphone size={18}/>:c.type==="group"?<Users size={18}/>:titleFor(c).slice(0,1)}</span><span className="messenger-chat-meta"><b>{titleFor(c)} {c.type==="channel"&&<Radio size={12}/>}</b><small className="messenger-preview">{c.lastMessage?(c.lastSenderId===userId?"Siz: ":"")+c.lastMessage:(c.type==="direct"?(online.includes(c.other?.id??"")?"● onlayn":"shaxsiy chat"):c.type==="group"?"Guruh · "+(c.members?.length??0)+" a’zo":"Kanal")}</small></span><small className="messenger-time">{formatChatTime(c.last_message_at)}{c.unreadCount? <span className="messenger-unread-badge">{c.unreadCount>99?"99+":c.unreadCount}</span>:null}</small></button>)}{!filteredChats.length&&<p className="messenger-hint">Hozircha chat yo‘q. Odamlarni qidirib, suhbat boshlang.</p>}</div>}
    <button className="messenger-new" onClick={()=>setActivePanel("people")}><Plus size={17}/> Yangi suhbat</button>
   </aside>
   <main className={"messenger-chat "+(!active?"no-active":"")}>
    {active?<><div className="messenger-chat-head"><button className="back-mobile" onClick={()=>setActive(null)}><ArrowLeft/></button><span className="messenger-avatar">{active.other?.avatar_url&&active.type==="direct"?<img src={active.other.avatar_url}/>:active.type==="group"?<Users/>:active.type==="channel"?<Megaphone/>:activeName.slice(0,1)}</span><span className="messenger-head-profile" onClick={()=>active.type==="direct"&&active.other&&setProfileView(active.other)} role={active.type==="direct"?"button":undefined} tabIndex={active.type==="direct"?0:undefined}><b>{activeName}</b><small>{active.type==="direct"?(online.includes(active.other?.id??"")?"onlayn":"shaxsiy suhbat"):active.type==="group"?"Guruh · "+(active.members?.length??0)+" a’zo":"Kanal · "+(active.members?.length??0)+" obunachi"}</small></span><div className="messenger-chat-tools">{active.type==="group"&&<button title="A’zolarni boshqarish" onClick={()=>{const member=active.members?.find(x=>x.id!==userId);if(member)void manageMember(member);}}><Users/></button>}<button title="Shikoyat qilish" onClick={()=>void reportUser()}><Flag/></button>{active.type==="direct"&&<button title="Bloklash" onClick={()=>void blockUser()}><Ban/></button>}<button title="Audio/video qo‘ng‘iroq: signaling tayyor, WebRTC media serveri sozlanmagan" disabled><Video/></button></div></div>
     <div className="messenger-messages">{messages.map(m=><article key={m.id} className={"messenger-bubble "+(m.sender_id===userId?"mine":"")}>{m.sender_id!==userId&&<small>{nickname(profiles[m.sender_id])}</small>}{m.reply_to_id&&<small className="messenger-reply-ref">↳ {(()=>{const parent=messages.find(x=>x.id===m.reply_to_id);return parent?(nickname(profiles[parent.sender_id],"Xabar"))+": "+(parent.deleted_at?"O‘chirilgan xabar":parent.body.slice(0,90)): "Oldingi xabar";})()}</small>}{editing===m.id?<div className="messenger-edit"><input value={editDraft} onChange={e=>setEditDraft(e.target.value)}/><button onClick={()=>void editMessage(m.id)}>Saqlash</button><button onClick={()=>setEditing(null)}>Bekor</button></div>:<p>{m.deleted_at?"Bu xabar o‘chirildi":m.body}</p>}{attachments[m.id]&&<div className="messenger-attachment">{attachments[m.id].mime.startsWith("image/")?<a href={attachments[m.id].url} target="_blank" rel="noreferrer"><img src={attachments[m.id].url} alt={attachments[m.id].name}/></a>:attachments[m.id].mime.startsWith("video/")?<video controls src={attachments[m.id].url}/>:attachments[m.id].mime.startsWith("audio/")?<audio controls src={attachments[m.id].url}/>:<a href={attachments[m.id].url} target="_blank" rel="noreferrer"><Download size={14}/> {attachments[m.id].name}</a>}</div>}<footer><time>{new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time>{m.sender_id===userId&&!m.deleted_at&&<time className="messenger-read-status" title={readCounts[m.id]?"Ko‘rildi":"Yuborildi"}>{readCounts[m.id]?"✓✓":"✓"}</time>}{m.edited_at&&<time> · tahrirlangan</time>}{m.sender_id===userId&&!m.deleted_at&&<span className="messenger-msg-actions"><button title="Tahrirlash" onClick={()=>{setEditing(m.id);setEditDraft(m.body);}}><Pencil size={12}/></button><button title="O‘chirish" onClick={()=>void deleteMessage(m.id)}><Trash2 size={12}/></button></span>}<span className="messenger-reactions"><button title="Javob berish" onClick={()=>setReplying(m)}><Reply size={12}/></button><button title="Uzatish" onClick={()=>void forwardMessage(m)}><Forward size={12}/></button><button title="Mahkamlash" onClick={()=>void togglePin(m)}><Pin size={12} color={pinned.includes(m.id)?"#55ddff":"currentColor"}/></button><button onClick={()=>void reactToMessage(m.id,"👍")}>👍{reactionsByMessage[m.id]?.["👍"]?` ${reactionsByMessage[m.id]["👍"]}`:""}</button><button onClick={()=>void reactToMessage(m.id,"❤️")}>❤️{reactionsByMessage[m.id]?.["❤️"]?` ${reactionsByMessage[m.id]["❤️"]}`:""}</button></span></footer></article>)}{typing&&<small className="messenger-typing">yozmoqda…</small>}<div ref={messagesEnd}/></div>
     <div className="messenger-composer">{replying&&<div className="messenger-replying">Javob: {replying.body.slice(0,70)} <button onClick={()=>setReplying(null)}><X size={13}/></button></div>}<input ref={fileRef} hidden type="file" accept="image/*,video/*,audio/*,.pdf,.txt" onChange={e=>{const f=e.target.files?.[0];if(f)void uploadAttachment(f);e.currentTarget.value="";}}/><button title="Rasm, video yoki fayl" disabled={uploadBusy} onClick={()=>fileRef.current?.click()}><Paperclip/></button><input value={draft} onChange={e=>{setDraft(e.target.value);sendTyping();}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void sendMessage();}}} placeholder={active.type==="channel"&&active.role==="member"?"Kanalga faqat admin post joylaydi":"Xabar yozing…"} disabled={active.type==="channel"&&active.role==="member"}/><button title="Emoji" onClick={()=>setDraft(v=>v+" 🙂")}><Smile/></button><button className="send" onClick={()=>void sendMessage()} disabled={!draft.trim()}><Send size={18}/></button></div>
    </>:<div className="messenger-empty"><MessageCircle size={42}/><h2>Suhbatni tanlang</h2><p>Chap tomondan chat oching yoki yangi odam qidirib yozing.</p><button onClick={()=>setActivePanel("people")}><Plus size={16}/> Suhbat boshlash</button></div>}
   </main>
  </div>}
  {showCreate&&<div className="messenger-modal-backdrop"><div className="messenger-modal"><button className="modal-close" onClick={()=>setShowCreate(null)}><X/></button><small>YANGI {showCreate==="group"?"GURUH":"KANAL"}</small><h2>{showCreate==="group"?"Guruh yaratish":"Kanal yaratish"}</h2><label>Nomi<input value={newTitle} onChange={e=>setNewTitle(e.target.value)} maxLength={80} placeholder="Masalan: English Club"/></label><label>Tavsif<textarea value={newDescription} onChange={e=>setNewDescription(e.target.value)} maxLength={500} placeholder="Qisqacha ma’lumot..."/></label><button className="messenger-primary" disabled={busy||!newTitle.trim()} onClick={()=>void createSpace()}>{busy?"Yaratilmoqda…":"Yaratish"}</button></div></div>}
  {profileView&&<div className="messenger-modal-backdrop messenger-profile-backdrop" onClick={()=>setProfileView(null)}><div className="messenger-profile-card" onClick={e=>e.stopPropagation()}><button className="messenger-profile-close" onClick={()=>setProfileView(null)}><X/></button><div className="messenger-profile-cover"/><div className="messenger-profile-avatar">{profileView.avatar_url?<img src={profileView.avatar_url}/>:<span>{nickname(profileView,"U").slice(0,1).toUpperCase()}</span>}</div><h2>{nickname(profileView)}</h2><p className="messenger-profile-online">{profileView.id===userId?"Sizning profilingiz":online.includes(profileView.id)?"onlayn":"so‘nggi holat ko‘rinmayapti"}</p>{profileEditing&&profileView.id===userId?<div className="messenger-profile-edit"><label>Nickname<input value={profileUsernameDraft} onChange={e=>setProfileUsernameDraft(e.target.value)} placeholder="nickname" maxLength={24}/><small>3–24 belgi, a–z, 0–9 yoki _. Birinchi nickname bepul, keyingi o‘zgartirish 100 DC.</small></label><label>Bio<textarea value={profileBioDraft} onChange={e=>setProfileBioDraft(e.target.value)} maxLength={160} placeholder="O‘zingiz haqida qisqacha"/></label><div className="messenger-profile-edit-actions"><button onClick={()=>setProfileEditing(false)}>Bekor</button><button onClick={()=>void saveProfile()} disabled={busy}>{busy?"Saqlanmoqda…":"Saqlash"}</button></div></div>:<>{profileView.username&&<div className="messenger-profile-field"><small>USERNAME</small><b>@{profileView.username}</b></div>}<div className="messenger-profile-field"><small>PLAYER ID</small><b>{profileView.player_number||"ID mavjud emas"}</b></div><div className="messenger-profile-field"><small>BIO</small><b>{profileView.bio?.trim()||"Bio kiritilmagan"}</b></div><div className="messenger-profile-field"><small>PROFIL</small><b>{profileView.id===userId?"Shaxsiy profil":"Messenger foydalanuvchisi"}</b></div>{profileView.id===userId&&<button className="messenger-profile-message" onClick={()=>{setProfileUsernameDraft(profileView.username??profileView.display_name??"");setProfileBioDraft(profileView.bio??"");setProfileEditing(true);}}>Profilni tahrirlash</button>}</>}{profileView.id!==userId&&<button className="messenger-profile-message" onClick={()=>{setProfileView(null);void openDirect(profileView);}}>Xabar yozish</button>}</div></div>}
  {storyViewer&&<div className="messenger-modal-backdrop" onClick={()=>setStoryViewer(null)}><div className="messenger-story-viewer" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setStoryViewer(null)}><X/></button>{storyViewer.story.media_type==="video"?<video controls autoPlay src={storyViewer.url}/>:<img src={storyViewer.url} alt="Story"/>}<h3>{nickname(storyViewer.story.profile,"Story")}</h3><small><Eye size={13}/> Ko‘rganlar: {storyViewer.views.length}</small>{storyViewer.story.user_id===userId&&<ul>{storyViewer.views.map((v,i)=><li key={i}>{v}</li>)}</ul>}</div></div>}
  <div className="messenger-footnote"><ShieldAlert size={13}/> Chatlar, guruhlar va media maxfiy RLS siyosatlari bilan himoyalangan. Qo‘ng‘iroq signaling qatlami tayyor; WebRTC media serveri ulanmaguncha qo‘ng‘iroq ishlamaydi.</div>
 </section>;
}
