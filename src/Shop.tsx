import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import "./shop-extra.css";
import Quests from "./Quests";
import {Wallet,RefreshCw,CheckCircle,Coins,Gem,PackageCheck,Search,Sparkles,ShoppingBag,Lock} from "lucide-react";

type Rarity="common"|"rare"|"epic"|"legendary"|"mythic";
type Item={id:string;category:string;name:string;description_uz:string;price_qc:number;price_dc:number;is_active:boolean;image_url?:string|null;is_limited?:boolean;stock_remaining?:number|null;rarity?:Rarity|null;unlock_level?:number|null;frame_shape?:string|null};
type Owned={item_id:string;is_equipped:boolean;quantity:number};
type Chest={id:string;name:string;description_uz:string|null;price_dc:number;image_url:string|null;rarity?:Rarity|null};
type MyChest={id:number;chest_id:string;opened_at:string|null;reward:any};
type PlayerIdShop={player_number:string;price_dc:number};
type WalletTransaction={id:number;currency:"QC"|"DC";amount:number;reason:string;reference_id:string|null;created_at:string};

const RARITY:Record<Rarity,{label:string;short:string}>={common:{label:"Oddiy",short:"Common"},rare:{label:"Noyob",short:"Rare"},epic:{label:"Juda noyob",short:"Epic"},legendary:{label:"Afsonaviy",short:"Legendary"},mythic:{label:"Eng noyob",short:"Mythic"}};
const RARITY_ORDER:Rarity[]=["common","rare","epic","legendary","mythic"];
const categoryNames:Record<string,string>={avatars:"Avatarlar",frames:"Dumaloq ramkalar",rect_frames:"To‘rtburchak ramkalar",profile_themes:"Profil fonlari",banners:"Profil bannerlari",name_styles:"Ism effektlari",badges:"Nishonlar",titles:"Unvonlar",effects:"Maxsus effektlar",profile_customization:"Profil sozlamalari",bundles:"Jamlanmalar",chests:"Sandiqlar"};
const equipableCategories=["avatars","frames","rect_frames","profile_themes","name_styles","badges","titles","effects","banners"];
const categoryGroups=[
 {id:"avatars",label:"Avatarlar",categories:["avatars"]},
 {id:"frames",label:"Yorqin ramkalar",categories:["frames","rect_frames"]},
 {id:"decor",label:"Profil bezaklari",categories:["profile_themes","banners","name_styles","badges","effects"]},
 {id:"bundles",label:"Jamlanmalar",categories:["bundles"]}
];
const slots=[
 {id:"avatar",label:"Avatar",categories:["avatars"]},
 {id:"frames",label:"Ramka",categories:["frames","rect_frames"]},
 {id:"decor",label:"Profil bezaklari",categories:["profile_themes","banners","name_styles","badges","effects"]}
];

const itemArt=(item?:Item|null)=>item?.image_url||(item?`/shop/items/${item.id}.svg`:"");

function ItemArt({item}:{item:Item}){
 if(item.category==="name_styles") return <div className={"shop-name-demo "+item.id}>QuestHubE</div>;
 return <img className="shop-item-image" loading="lazy" decoding="async" src={itemArt(item)} alt={item.name} onError={event=>{event.currentTarget.style.display="none";}}/>;
}

export default function Shop(){
 const [allItems,setAllItems]=useState<Item[]>([]),[owned,setOwned]=useState<Owned[]>([]),[chests,setChests]=useState<Chest[]>([]),[myChests,setMyChests]=useState<MyChest[]>([]),[playerIds,setPlayerIds]=useState<PlayerIdShop[]>([]),[transactions,setTransactions]=useState<WalletTransaction[]>([]);
 const [qc,setQc]=useState(0),[dc,setDc]=useState(0),[level,setLevel]=useState(1),[isAdmin,setIsAdmin]=useState(false),[profileLook,setProfileLook]=useState<any>(null);
 const [view,setView]=useState<"shop"|"chests"|"quests"|"inventory"|"player_ids">("shop"),[category,setCategory]=useState("all"),[rarityFilter,setRarityFilter]=useState<"all"|Rarity>("all"),[search,setSearch]=useState("");
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState(""),[previewItem,setPreviewItem]=useState<Item|null>(null),[openingChest,setOpeningChest]=useState<MyChest|null>(null),[rewardResult,setRewardResult]=useState<any|null>(null);const [reel,setReel]=useState<Item[]>([]);const [reelIndex,setReelIndex]=useState(0);const [chestReel,setChestReel]=useState(false);

 const refreshAccount=useCallback(async()=>{
  if(!supabaseClient)return;
  const {data:{user}}=await supabaseClient.auth.getUser();
  if(!user){setNotice("Hamyonni ko‘rish uchun tizimga kiring.");return;}
  const [wallet,inventory,stats,admin,chestRows,profileRow,ledger]=await Promise.all([
   supabaseClient.from("user_wallets").select("qc_balance,dc_balance").eq("user_id",user.id).maybeSingle(),
   supabaseClient.from("user_inventory").select("item_id,is_equipped,quantity").eq("user_id",user.id),
   supabaseClient.from("learner_stats").select("level").eq("user_id",user.id).maybeSingle(),
   supabaseClient.rpc("current_user_is_super_admin"),
   supabaseClient.from("user_chests").select("id,chest_id,opened_at,reward").eq("user_id",user.id).order("id",{ascending:false}).limit(50),
   supabaseClient.from("profiles").select("id,username,display_name,avatar_url,player_number,equipped_avatar_id,equipped_frame_id,equipped_rect_frame_id,equipped_theme_id,equipped_banner_id,equipped_badge_id,equipped_title_id,equipped_effect_id,equipped_name_style_id").eq("id",user.id).maybeSingle(),
   supabaseClient.from("wallet_transactions").select("id,currency,amount,reason,reference_id,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30)
  ]);
  if(wallet.error)setNotice("Hamyonni yuklashda xatolik: "+wallet.error.message);else{setQc(wallet.data?.qc_balance??0);setDc(wallet.data?.dc_balance??0);}
  if(inventory.error)setNotice("Inventarni yuklashda xatolik: "+inventory.error.message);else setOwned(inventory.data??[]);
  if(!stats.error)setLevel(stats.data?.level??1);
  if(!admin.error)setIsAdmin(admin.data===true);
  if(!chestRows.error)setMyChests(chestRows.data??[]);
  if(!profileRow.error)setProfileLook(profileRow.data??null);
  if(!ledger.error)setTransactions((ledger.data??[]) as WalletTransaction[]);
 },[]);

 const loadCatalog=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);setNotice("");
  const [items,chestRes,idRes]=await Promise.all([
   supabaseClient.from("shop_items").select("id,category,name,description_uz,price_qc,price_dc,is_active,image_url,is_limited,stock_remaining,rarity,unlock_level,frame_shape"),
   supabaseClient.from("shop_chests").select("id,name,description_uz,price_dc,image_url,rarity").eq("is_active",true).order("price_dc"),
   supabaseClient.rpc("list_shop_player_ids")
  ]);
  if(items.error)setNotice("Do‘konni yuklashda xatolik: "+items.error.message);else setAllItems(items.data??[]);
  if(!chestRes.error)setChests(chestRes.data??[]);
  if(!idRes.error)setPlayerIds((idRes.data??[]) as PlayerIdShop[]);
  await refreshAccount();setLoading(false);
 },[refreshAccount]);

 useEffect(()=>{void loadCatalog()},[loadCatalog]);

 const itemById=useMemo(()=>Object.fromEntries(allItems.map(item=>[item.id,item])) as Record<string,Item>,[allItems]);
 const ownedIds=useMemo(()=>new Set(owned.map(row=>row.item_id)),[owned]);
 const shopItems=useMemo(()=>allItems.filter(item=>item.is_active&&item.category!=="titles"),[allItems]);
 const categoryTiles=useMemo(()=>{
  const order=(r:string)=>RARITY_ORDER.indexOf(r as Rarity);
  return categoryGroups.map(group=>{
    const list=shopItems.filter(item=>group.categories.includes(item.category));
    const best=[...list].sort((a,b)=>order(b.rarity??"common")-order(a.rarity??"common"))[0];
    const priced=list.map(item=>item.price_dc>0?item.price_dc:item.price_qc).filter(value=>value>0);
    return {cat:group.id,name:group.label,count:list.length,art:best?itemArt(best):"",from:priced.length?Math.min(...priced):0};
  });
},[shopItems]);
const filtered=useMemo(()=>shopItems.filter(item=>
  (category==="all"||(categoryGroups.find(group=>group.id===category)?.categories.includes(item.category)??false))&&
  (rarityFilter==="all"||item.rarity===rarityFilter)&&
  (!search.trim()||`${item.name} ${item.description_uz}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
 ),[shopItems,category,rarityFilter,search]);
 const equippedByCategory=useMemo(()=>{
  const map:Record<string,Item>={};
  owned.filter(row=>row.is_equipped).forEach(row=>{const item=itemById[row.item_id];if(item)map[item.category]=item;});
  return map;
 },[owned,itemById]);
 const unopened=useMemo(()=>myChests.filter(row=>!row.opened_at),[myChests]);
 const chestById=useMemo(()=>Object.fromEntries(chests.map(chest=>[chest.id,chest])) as Record<string,Chest>,[chests]);
 const canAfford=(item:Item)=>isAdmin||(item.price_dc>0?dc>=item.price_dc:qc>=item.price_qc);
 const locked=(item:Item)=>!isAdmin&&!!item.unlock_level&&level<item.unlock_level;

 async function buy(item:Item){
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_purchase_item",{p_item_id:item.id});
  if(error){
   const message=error.message;
   setNotice(message.includes("Not enough DC")?"DC yetarli emas. DC alohida valyuta sifatida to‘planadi.":message.includes("Not enough QC")?"QC yetarli emas. Kundalik bonusni oling.":message.includes("Requires level")?`Bu buyum uchun ${item.unlock_level}-daraja kerak.`:message);
  }else{setNotice(`“${item.name}” sotib olindi va inventarga qo‘shildi.`);setPreviewItem(null);}
  await refreshAccount();setBusy(false);
 }

 async function equip(itemId:string){
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_equip_item",{p_item_id:itemId});
  const item=itemById[itemId];
  setNotice(error?"Jihozlashda xatolik: "+error.message:`“${item?.name??itemId}” profilga qo‘llandi.`);
  await refreshAccount();setBusy(false);
 }

 async function unequip(cat:string){
  if(!supabaseClient||busy)return;
  setBusy(true);
  const {error}=await supabaseClient.rpc("shop_unequip_item",{p_category:cat});
  setNotice(error?"Yechishda xatolik: "+error.message:`${categoryNames[cat]??cat} yechildi.`);
  await refreshAccount();setBusy(false);
 }

 async function daily(){
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("shop_claim_daily_qc");
  if(error)setNotice(error.message);else setNotice(data?.claimed?"Kunlik mukofot: +20 QC!":"Bugungi 20 QC mukofotini oldin olgansiz. Balans o‘zgarmadi.");
  await refreshAccount();setBusy(false);
 }

 async function buyPlayerId(playerNumber:string){
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_purchase_player_id",{p_player_number:playerNumber});
  if(error)setNotice(error.message.includes("Not enough DC")?"Bu ID uchun DC yetarli emas.":error.message);
  else setNotice("Yangi Player ID muvaffaqiyatli olindi. Eski ID tarixingizda saqlanadi.");
  await refreshAccount();
  const {data}=await supabaseClient.rpc("list_shop_player_ids");
  setPlayerIds((data??[]) as PlayerIdShop[]);
  setBusy(false);
 }

 async function buyChest(chest:Chest){
  if(!supabaseClient||busy)return;
  setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_buy_chest",{p_chest_id:chest.id});
  if(error)setNotice(error.message.includes("Not enough DC")?"DC yetarli emas. DC alohida valyuta sifatida to‘planadi.":error.message);
  else setNotice(`“${chest.name}” sotib olindi. Uni “Sandiqlar” bo‘limida ochishingiz mumkin.`);
  await refreshAccount();setBusy(false);
 }

 const spinReel=async(target:number,total=1300)=>{
  const start=performance.now();
  await new Promise<void>(resolve=>{
   const step=()=>{
    const t=Math.min(1,(performance.now()-start)/total);
    const eased=1-Math.pow(1-t,3);
    setReelIndex(Math.round(eased*target));
    if(t<1)window.setTimeout(step,32);else resolve();
   };
   step();
  });
 };
 async function openChest(row:MyChest){
  if(!supabaseClient||busy)return;
  setBusy(true);setOpeningChest(row);setRewardResult(null);
  const pool=shopItems.filter(item=>item.category!=="name_styles");
  const strip=pool.length?Array.from({length:26},(_,i)=>pool[(i*7+i*i)%pool.length]).filter(Boolean):[];
  setReel(strip);setReelIndex(0);setChestReel(strip.length>0);
  const [{data,error}]=await Promise.all([
   supabaseClient.rpc("shop_open_chest",{p_user_chest_id:row.id}),
   new Promise(resolve=>setTimeout(resolve,450))
  ]);
  if(strip.length){
   const rewardItem=data&&data.kind==="item"?itemById[data.item_id as string]:null;
   const finalItem=rewardItem??pool[Math.floor(Math.random()*pool.length)];
   setReel(prev=>{const next=[...prev];next[24]=finalItem;return next;});
   await spinReel(24,1300);
  }
  setChestReel(false);
  if(error)setNotice("Sandiqni ochishda xatolik: "+error.message);
  else setRewardResult(data);
  await refreshAccount();setBusy(false);
 }

 const previewCanAfford=previewItem?canAfford(previewItem):false;
 const previewAsset=(id?:string|null)=>id?(itemById[id]?.image_url||`/shop/items/${id}.svg`):"";
 const previewId=(categoryName:string,current?:string|null)=>previewItem?.category===categoryName?previewItem.id:current;
 const previewAvatarId=previewId("avatars",profileLook?.equipped_avatar_id);
 const previewFrameId=previewId("frames",profileLook?.equipped_frame_id);
 const previewRectFrameId=previewId("rect_frames",profileLook?.equipped_rect_frame_id);
 const previewThemeId=previewId("profile_themes",profileLook?.equipped_theme_id);
 const previewBannerId=previewId("banners",profileLook?.equipped_banner_id);
 const previewBadgeId=previewId("badges",profileLook?.equipped_badge_id);
 const previewEffectId=previewId("effects",profileLook?.equipped_effect_id);
 const previewNameStyleId=previewId("name_styles",profileLook?.equipped_name_style_id);
 const previewAvatarItem=previewAvatarId?itemById[previewAvatarId]:null;
 const previewFrameItem=previewFrameId?itemById[previewFrameId]:null;
 const previewRectItem=previewRectFrameId?itemById[previewRectFrameId]:null;
 const previewThemeItem=previewThemeId?itemById[previewThemeId]:null;
 const previewBannerItem=previewBannerId?itemById[previewBannerId]:null;
 const previewBadgeItem=previewBadgeId?itemById[previewBadgeId]:null;
 const previewEffectItem=previewEffectId?itemById[previewEffectId]:null;

 return <div className="content narrow shop-page">
  <div className="shop-heading"><div><small className="limeText">QUESTHUBE · MARKET</small><h1>Shop</h1><p className="sub">Har bir buyum noyoblik darajasi bilan keladi: Oddiy → Noyob → Epic → Afsonaviy → Mythic.</p></div><div className="shop-heading-mark"><ShoppingBag size={27}/><Sparkles size={15}/></div></div>

  <div className="shop-wallet-row">
   <article><Wallet/><small>QC balans</small><b>{qc.toLocaleString()} QC</b></article>
   <article><Gem/><small>DC balans</small><b>{dc.toLocaleString()} DC</b></article>
   <article><PackageCheck/><small>Inventaringiz</small><b>{owned.length} ta buyum</b></article>
   <span className="shop-inline-btns">
    <button className="shop-daily" disabled={busy} onClick={()=>void daily()}><span>🎁</span><b>+20 QC</b><small>Kunlik bonus</small></button>
   </span>
  </div>

  <section className="shop-wallet-history" aria-label="Hamyon tranzaksiyalari">
   <div className="shop-section-heading"><div><small>WALLET ACTIVITY</small><h3>Hamyon tarixi</h3></div><span>{transactions.length} ta oxirgi operatsiya</span></div>
   {transactions.length?<div className="shop-transaction-list">{transactions.map(tx=><article className="shop-transaction-row" key={tx.id}>
    <div><b>{tx.reason==="daily_reward"?"Kunlik mukofot":tx.reason==="shop_purchase"?"Shop xaridi":tx.reason==="chest_purchase"?"Sandiq xaridi":tx.reason==="chest_reward"?"Sandiq mukofoti":tx.reason==="chest_duplicate"?"Takroriy buyum kompensatsiyasi":tx.reason==="nickname_change"?"Nickname o‘zgartirish":tx.reason==="shop_player_id_purchase"?"Player ID xaridi":tx.reason==="admin_reward"?"Admin mukofoti":tx.reason}</b><small>{new Date(tx.created_at).toLocaleString("uz-UZ")} {tx.reference_id?"· "+tx.reference_id:""}</small></div>
    <strong className={tx.amount>0?"wallet-credit":"wallet-debit"}>{tx.amount>0?"+":""}{tx.amount.toLocaleString()} {tx.currency}</strong>
   </article>)}</div>:<p className="sub">Hozircha tranzaksiyalar yo‘q.</p>}
  </section>

  <section className="shop-slots">
   {slots.map(slot=>{const items=slot.categories.map(cat=>equippedByCategory[cat]).filter(Boolean);const item=items[0];return <div key={slot.id} className={"shop-slot "+(items.length?"r-"+(item.rarity??"common"):"shop-slot-empty")}>
    <small>{slot.label}</small>
    <div className="shop-slot-art">{items.length?items.slice(0,3).map((entry:any)=><span className="shop-slot-mini" key={entry.id}>{entry.category==="name_styles"?<span className={"shop-name-demo "+entry.id}>Q</span>:<img src={itemArt(entry)} alt={entry.name}/>}</span>):<span className="sub">Bo‘sh</span>}</div>
    <b>{items.length?items.length+" ta jihozlangan":"—"}</b>
    {items.map((entry:any)=><button key={entry.id} className="shop-slot-clear" title={entry.name+" — yechish"} aria-label={entry.name+" — yechish"} onClick={()=>void unequip(entry.category)}>×</button>)}
   </div>;})}
  </section>

  <div className="shop-toolbar">
   <div className="shop-tabs">
    <button className={view==="shop"?"active":""} onClick={()=>setView("shop")}>Barcha buyumlar</button>
    <button className={view==="chests"?"active":""} onClick={()=>setView("chests")}>Sandiqlar{unopened.length?` (${unopened.length})`:""}</button>
    <button className={view==="quests"?"active":""} onClick={()=>setView("quests")}>Topshiriqlar</button><button className={view==="inventory"?"active":""} onClick={()=>setView("inventory")}>Inventar ({owned.length})</button>
    <button className={view==="player_ids"?"active":""} onClick={()=>setView("player_ids")}>Player ID ({playerIds.length})</button>
   </div>
   <button className="shop-refresh" onClick={()=>void loadCatalog()} disabled={loading||busy} aria-label="Yangilash"><RefreshCw size={16}/></button>
  </div>

  {notice&&<div className="notice">{notice}</div>}

  {view==="shop"&&<>
   <div className="shop-hero">
    <img className="shop-hero-bg" src="/shop/art/shop-hero.jpg" alt=""/>
    <div className="shop-hero-copy">
     <small>KOLLEKSIYA</small>
     <h2>O‘zingizni ko‘rsating</h2>
     <p>{shopItems.length} ta buyum, 5 xil noyoblik darajasi. Har bir daraja o‘z rangi, nuri va animatsiyasi bilan ajralib turadi.</p>
     <div className="shop-hero-legend">{RARITY_ORDER.map(rarity=><span key={rarity} className={"rarity-chip r-"+rarity}>{RARITY[rarity].short}</span>)}</div>
    </div>
   </div>
   {category==="all"&&!search&&<div className="shop-tiles">{categoryTiles.map(tile=><button key={tile.cat} className="shop-tile" onClick={()=>setCategory(tile.cat)}>
     <span className="shop-tile-art">{tile.cat==="name_styles"?<span className="shop-name-demo name-frost">QuestHubE</span>:<img src={tile.art} alt=""/>}</span>
     <span className="shop-tile-info"><b>{tile.name}</b><small>{tile.count} ta buyum</small><em>{tile.from?`${tile.from} DC dan`:"Bepul"}</em></span>
   </button>)}</div>}
   <div className="shop-search"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Buyum qidirish..."/></div>
   <div className="shop-rarity-filters">
    <button className={"all "+(rarityFilter==="all"?"active":"")} onClick={()=>setRarityFilter("all")}>Barchasi <span>{shopItems.length}</span></button>
    {RARITY_ORDER.map(rarity=><button key={rarity} className={"r-"+rarity+(rarityFilter===rarity?" active":"")} onClick={()=>setRarityFilter(rarity)}><i className="rarity-dot"/>{RARITY[rarity].short}</button>)}
   </div>
   <div className="shop-categories">
    <button className={category==="all"?"active":""} onClick={()=>setCategory("all")}>Barcha bo‘limlar</button>
    {categoryGroups.map(group=><button key={group.id} className={category===group.id?"active":""} onClick={()=>setCategory(group.id)}>{group.label}</button>)}
   </div>
   {loading?<div className="shop-loading"><div/><div/><div/><div/></div>:filtered.length?<div className="shop-product-grid">{filtered.map(item=>{
    const ownedRow=owned.find(row=>row.item_id===item.id);
    const isLocked=locked(item);
    return <article className={"shop-product-card r-"+(item.rarity??"common")} key={item.id}>
     <div className="shop-product-art"><ItemArt item={item}/>{ownedRow?.is_equipped&&<span className="shop-owned"><CheckCircle size={13}/> JIHOZLANGAN</span>}{!ownedRow&&item.is_limited&&<span className="shop-limited">CHEKLANGAN</span>}</div>
     <div className="shop-product-info">
      <span className={"rarity-chip r-"+(item.rarity??"common")}>{RARITY[(item.rarity??"common") as Rarity].short}</span>
      <h3>{item.name}</h3><p>{item.description_uz}</p>
      <div className="shop-product-bottom">
       <b className={"shop-price "+(item.price_dc>0?"dc":"")}>{item.price_dc>0?<><Gem size={15}/>{item.price_dc.toLocaleString()} DC</>:<><Coins size={15}/>{item.price_qc.toLocaleString()} QC</>}</b>
       <button onClick={()=>setPreviewItem(item)}>{ownedIds.has(item.id)?"Batafsil":"Ko‘rish"}</button>
      </div>
      {isLocked&&<div className="shop-lock-note"><Lock size={12}/> {item.unlock_level}-daraja kerak
       <span className="shop-progress"><i style={{width:Math.min(100,(level/(item.unlock_level||1))*100)+"%"}}/></span></div>}
     </div>
    </article>;})}</div>:<div className="shop-empty">Bu bo‘limda buyum yo‘q.</div>}
  </>}

  {view==="chests"&&<>
   <div className="shop-chest-grid">
    {chests.map(chest=><article className={"shop-chest-card r-"+(chest.rarity??"rare")} key={chest.id}>
     <img src={chest.image_url??"/shop/items/chest-bronze.svg"} alt={chest.name}/>
     <span className={"rarity-chip r-"+(chest.rarity??"rare")}>{RARITY[(chest.rarity??"rare") as Rarity].short}</span>
     <h3>{chest.name}</h3><p>{chest.description_uz}</p>
     <div className="shop-product-bottom">
      <b className="shop-price dc"><Gem size={15}/>{chest.price_dc.toLocaleString()} DC</b>
      <button disabled={busy||(!isAdmin&&dc<chest.price_dc)} onClick={()=>void buyChest(chest)}>{busy?"Kutilmoqda...":dc<chest.price_dc&&!isAdmin?"DC yetarli emas":"Sotib olish"}</button>
     </div>
    </article>)}
   </div>
   <h3 className="shop-subheading">Mening sandiqlarim {unopened.length?`(${unopened.length} ochilmagan)`:""}</h3>
   {myChests.length?<div className="shop-my-chests">{myChests.map(row=>{
    const chest=chestById[row.chest_id];
    return <div key={row.id} className={"shop-my-chest r-"+(chest?.rarity??"common")+(row.opened_at?" opened":"")}>
     <div><b>{chest?.name??row.chest_id}</b><div className="sub">{row.opened_at?`Ochilgan · ${row.reward?.label??"mukofot"}`:"Ochilmagan — istalgan vaqtda ochish mumkin"}</div></div>
     {row.opened_at?<span className={"rarity-chip ghost r-"+(chest?.rarity??"common")}>OCHILGAN</span>:<button className="lime" disabled={busy} onClick={()=>void openChest(row)}>Ochish</button>}
    </div>;})}</div>:<div className="shop-empty">Hali sandiq sotib olmadingiz. Sandiqni bir marta sotib olasiz, xohlagan paytda ochasiz — ochilgach yo‘qoladi.</div>}
  </>}

  {view==="player_ids"&&<section className="shop-player-id-section"><div className="shop-subheading"><h2>Maxsus Player ID'lar</h2><p className="sub">Noyob raqamli ID'ni DC evaziga oling. Admin uchun saqlangan eng noyob ID'lar bu yerda ko'rsatilmaydi.</p><p className="sub">Faol ID: <b>{profileLook?.player_number??"Yuklanmoqda…"}</b></p></div>{playerIds.length?<div className="shop-product-grid">{playerIds.map(row=><article className="shop-product-card r-epic" key={row.player_number}><div className="shop-product-art"><span className="shop-player-number">{row.player_number}</span></div><div className="shop-product-info"><span className="rarity-chip r-epic">RARE ID</span><h3>{row.player_number}</h3><p>Doimiy va takrorlanmas Player ID. Oldingi ID hisobingiz tarixida qoladi.</p><div className="shop-product-bottom"><b className="shop-price dc"><Gem size={15}/>{row.price_dc.toLocaleString()} DC</b><button disabled={busy||dc<row.price_dc} onClick={()=>void buyPlayerId(row.player_number)}>{busy?"Kutilmoqda…":dc<row.price_dc?"DC yetarli emas":"Sotib olish"}</button></div></div></article>)}</div>:<div className="shop-empty">Hozircha sotuvda Player ID yo'q.</div>}</section>}
  {view==="quests"&&<Quests/>}

  {view==="inventory"&&<div className="shop-product-grid">{owned.length?owned.map(row=>{
   const item=itemById[row.item_id];
   const equipable=equipableCategories.includes(item?.category??"");
   return <article className={"shop-product-card r-"+(item?.rarity??"common")} key={row.item_id}>
    <div className="shop-product-art">{item?<ItemArt item={item}/>:<span>✦</span>}</div>
    <div className="shop-product-info">
     {item&&<span className={"rarity-chip r-"+(item.rarity??"common")}>{RARITY[(item.rarity??"common") as Rarity].short}</span>}
     <small>{categoryNames[item?.category??""]??"Inventar"} · Miqdor: {row.quantity}</small>
     <h3>{item?.name??row.item_id}</h3><p>{item?.description_uz??""}</p>
     {row.is_equipped?<div className="shop-inline-btns"><span className="shop-equipped"><CheckCircle size={14}/> Jihozlangan</span><button className="shop-preview-secondary" disabled={busy||!item} onClick={()=>item&&void unequip(item.category)}>Yechish</button></div>
      :equipable?<button className="shop-equip" disabled={busy||!item} onClick={()=>item&&setPreviewItem(item)}>Ko‘rinishini ko‘rish va qo‘llash</button>
      :<span className="shop-bundle-note">Jamlanma tarkibidagi buyum</span>}
    </div>
   </article>;}) :<div className="shop-empty">Inventaringiz bo‘sh. Avval Shop’dan buyum tanlang.</div>}</div>}

  {previewItem&&<div className="shop-preview-backdrop" role="presentation" onClick={()=>setPreviewItem(null)}>
   <section className={"shop-preview-dialog r-"+(previewItem.rarity??"common")} role="dialog" aria-modal="true" aria-label={previewItem.name+" ko‘rinishi"} onClick={event=>event.stopPropagation()}>
    <button className="shop-preview-close" onClick={()=>setPreviewItem(null)} aria-label="Yopish">×</button>
    <span className={"rarity-chip r-"+(previewItem.rarity??"common")}>{RARITY[(previewItem.rarity??"common") as Rarity].label}</span>
    <h2>{previewItem.name}</h2>
    <div className="shop-profile-preview">
     <div className="shop-profile-preview-cover" style={{backgroundImage:[previewBannerItem?`url(${previewAsset(previewBannerId)})`:null,previewThemeItem?`linear-gradient(135deg,rgba(8,12,20,.55),rgba(8,12,20,.88)),url(${previewAsset(previewThemeId)})`:null].filter(Boolean).join(",")||"linear-gradient(135deg,#1d2a3a,#101722)"}}>
      <div className={"shop-profile-preview-medallion r-"+(previewFrameItem?.rarity??previewRectItem?.rarity??"common")}>
       <div className="shop-profile-preview-avatar">{previewAvatarItem?<img src={itemArt(previewAvatarItem)} alt="Avatar"/>:profileLook?.avatar_url?<img src={profileLook.avatar_url} alt="Avatar"/>:<span>✦</span>}</div>
       {previewFrameItem&&<img className="shop-profile-preview-ring" src={itemArt(previewFrameItem)} alt=""/>}
       {previewRectItem&&<img className="shop-profile-preview-rect" src={itemArt(previewRectItem)} alt=""/>}
      </div>
      {previewEffectItem&&<img className="shop-profile-preview-effect" src={itemArt(previewEffectItem)} alt=""/>}
      <div className="shop-profile-preview-identity"><b className={previewNameStyleId??undefined}>{profileLook?.username||profileLook?.display_name||"QuestHubE Player"}</b><small>QUESTHUBE PLAYER</small>
       {previewBadgeItem&&<span><img src={itemArt(previewBadgeItem)} alt=""/>{previewBadgeItem.name}</span>}
      </div>
     </div>
     <div className="shop-profile-preview-caption"><span>PROFIL KO‘RINISHI</span><b>{previewItem.name}</b><small>Jihozlashdan oldin taxminiy ko‘rinish</small></div>
    </div>
    <p>{previewItem.description_uz||"Buyum ko‘rinishini xariddan oldin tekshiring."}</p>
    <b className={"shop-preview-price "+(previewItem.price_dc>0?"dc":"")}>{previewItem.price_dc>0?<><Gem size={16}/>{previewItem.price_dc.toLocaleString()} DC</>:<><Coins size={16}/>{previewItem.price_qc.toLocaleString()} QC</>}</b>
    {ownedIds.has(previewItem.id)?<>
     {equipableCategories.includes(previewItem.category)&&<button className="lime full" disabled={busy} onClick={()=>void equip(previewItem.id)}>{owned.find(row=>row.item_id===previewItem.id)?.is_equipped?"Allaqachon jihozlangan":"Profilga qo‘llash"}</button>}
     <button className="shop-preview-secondary" onClick={()=>setPreviewItem(null)}>Yopish</button>
    </>:locked(previewItem)?<div className="shop-lock-note"><Lock size={14}/> {previewItem.unlock_level}-daraja kerak — hozir {level}-darajadasiz
     <span className="shop-progress"><i style={{width:Math.min(100,(level/(previewItem.unlock_level||1))*100)+"%"}}/></span></div>
    :<button className="lime full" disabled={busy||!previewCanAfford} onClick={()=>void buy(previewItem)}>{busy?"Kutilmoqda...":previewCanAfford?"Xarid qilish":previewItem.price_dc>0?"DC yetarli emas":"QC yetarli emas"}</button>}
   </section>
  </div>}

  {openingChest&&<div className="shop-preview-backdrop" role="presentation" onClick={()=>{if(!rewardResult)return;setOpeningChest(null);setRewardResult(null);}}>
   <section className="shop-preview-dialog" role="dialog" aria-modal="true" aria-label="Sandiq" onClick={event=>event.stopPropagation()}>
    {chestReel&&!rewardResult&&<div className="chest-reel" aria-hidden="true">
     {[-2,-1,0,1,2].map(off=>{const cell=reel[reelIndex+off];return <div key={off} className={"chest-reel-cell"+(off===0?" center":"")}>{cell?<img src={itemArt(cell)} alt=""/>:<span>✦</span>}</div>;})}
    </div>}
    <div className={"chest-stage"+(rewardResult?"":" opening")}>
     {!rewardResult&&<img src={chestById[openingChest.chest_id]?.image_url??"/shop/items/chest-bronze.svg"} alt={chestById[openingChest.chest_id]?.name??"Sandiq"}/>}
     {rewardResult?<div className={"chest-reward r-"+((rewardResult.kind==="item"?itemById[rewardResult.item_id]?.rarity:undefined)??"epic")}>
      <span className="rarity-chip">MUKOFOT</span>
      <strong>{rewardResult.label}</strong>
      <em>{rewardResult.kind==="duplicate"?`Sizda bor edi — ${rewardResult.amount} DC qaytarildi`:rewardResult.kind==="item"?"Inventarga qo‘shildi":"Hamyoningizga qo‘shildi"}</em>
     </div>:<b>{reel.length?"Aylanmoqda…":"Ochilmoqda…"}</b>}
    </div>
    {rewardResult&&<button className="lime full" onClick={()=>{setOpeningChest(null);setRewardResult(null);}}>Yopish</button>}
   </section>
  </div>}
 </div>;
}
