import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {Wallet,RefreshCw,CheckCircle,Coins,PackageCheck,Search,Sparkles,ShoppingBag} from "lucide-react";

type Item={id:string;category:string;name:string;description_uz:string;price_qc:number;is_active:boolean;image_url?:string|null;is_limited?:boolean;stock_remaining?:number|null};
type Owned={item_id:string;is_equipped:boolean;quantity:number};
const categoryNames:Record<string,string>={avatars:"Avatarlar",frames:"Ramkalar",profile_themes:"Profil dizaynlari",badges:"Nishonlar",titles:"Unvonlar",effects:"Profil effektlari",profile_customization:"Profil sozlamalari",bundles:"Maxsus jamlanmalar"};
const itemSymbols:Record<string,string>={"avatar-pack-03":"🦊","avatar-pack-01":"🧭","avatar-pack-02":"👾","badge-02":"📚","badge-01":"🔥","badge-03":"🌍","boost-01":"⚡","boost-04":"💡","boost-03":"🛡️","boost-02":"🚀","bundle-01":"🎒","bundle-02":"🎓","bundle-03":"🏆","frame-01":"🟢","frame-02":"💜","frame-03":"💎","frame-04":"👑","profile-01":"🎨","profile-02":"✍️","theme-01":"🌑","theme-02":"🌌","theme-03":"🤖","title-01":"📖","title-02":"🧠","title-03":"📚"};
function ItemArt({item}:{item:Item}) {
 return <img className="shop-item-image" loading="lazy" decoding="async" src={item.image_url||`/shop/items/${item.id}.svg`} alt={item.name} onError={event=>{event.currentTarget.style.display="none";}}/>;
}
const canEquip=(item?:Item)=>Boolean(item&&["avatars","frames","profile_themes","badges","titles","effects"].includes(item.category));
export default function Shop(){
 const [items,setItems]=useState<Item[]>([]),[owned,setOwned]=useState<Owned[]>([]),[balance,setBalance]=useState(0),[dcBalance,setDcBalance]=useState(0);
 const [category,setCategory]=useState("all"),[view,setView]=useState<"shop"|"inventory">("shop"),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[notice,setNotice]=useState(""),[previewItem,setPreviewItem]=useState<Item|null>(null),[search,setSearch]=useState("");
 const refreshAccount=useCallback(async()=>{
  if(!supabaseClient)return;
  const me=(await supabaseClient.auth.getUser()).data.user?.id??"";
  const [wallet,inventory]=await Promise.all([
   supabaseClient.from("user_wallets").select("qc_balance,dc_balance").eq("user_id",me).maybeSingle(),
   supabaseClient.from("user_inventory").select("item_id,is_equipped,quantity").eq("user_id",me)
  ]);
  if(wallet.error)setNotice("Hamyonni yuklashda xatolik: "+wallet.error.message);else {setBalance(wallet.data?.qc_balance??0);setDcBalance(wallet.data?.dc_balance??0);}
  if(inventory.error)setNotice("Inventarni yuklashda xatolik: "+inventory.error.message);else setOwned(inventory.data??[]);
 },[]);
 const loadCatalog=useCallback(async()=>{
  if(!supabaseClient){setLoading(false);return;}
  setLoading(true);setNotice("");
  const {data,error}=await supabaseClient.from("shop_items").select("id,category,name,description_uz,price_qc,is_active,image_url,is_limited,stock_remaining").eq("is_active",true).order("category").order("price_qc");
  if(error)setNotice("Do‘konni yuklashda xatolik: "+error.message);else setItems(data??[]);
  await refreshAccount();setLoading(false);
 },[refreshAccount]);
 useEffect(()=>{void loadCatalog()},[loadCatalog]);
 const ownedIds=useMemo(()=>new Set(owned.map(x=>x.item_id)),[owned]);
 const equippedItems=useMemo(()=>owned.filter(x=>x.is_equipped).map(x=>items.find(i=>i.id===x.item_id)).filter(Boolean) as Item[],[owned,items]);
 const equippedByCategory=useMemo(()=>Object.fromEntries(equippedItems.map(item=>[item.category,item])),[equippedItems]);
 const shopItems=useMemo(()=>items.filter(x=>x.category!=="titles"),[items]);
 const categories=useMemo(()=>[...new Set(shopItems.map(x=>x.category))],[shopItems]);
 const filtered=useMemo(()=>shopItems.filter(x=>(category==="all"||x.category===category)&&(!search.trim()||(`${x.name} ${x.description_uz}`).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))),[shopItems,category,search]);
 async function buy(item:Item){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_purchase_item",{p_item_id:item.id});
  if(error)setNotice(error.message.includes("Not enough QC")?"QC yetarli emas. Kundalik mukofotni oling yoki keyinroq qayting.":error.message);
  else {setNotice("Xarid muvaffaqiyatli! Buyum inventaringizga qo‘shildi.");setPreviewItem(null);}
  await refreshAccount();setBusy(false);
 }
 async function equip(itemId:string){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_equip_item",{p_item_id:itemId});
  setNotice(error?"Jihozlashda xatolik: "+error.message:"Buyum profilingizga jihozlandi.");
  await refreshAccount();setBusy(false);
 }
 async function daily(){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("shop_claim_daily_qc");
  if(error)setNotice(error.message);else setNotice(data?.claimed?"Kunlik mukofot: +20 QC!":"Bugungi 20 QC mukofotini oldingiz.");
  await refreshAccount();setBusy(false);
 }
 return <div className="content narrow shop-page">
  <div className="shop-heading"><div><small className="limeText">QUESTHUBE · MARKET</small><h1>Shop</h1><p className="sub">Profilingizni o‘zingizga xos qiling. Avval ko‘ring, keyin xarid qiling.</p></div><div className="shop-heading-mark"><ShoppingBag size={27}/><Sparkles size={15}/></div></div>
  <div className="shop-wallet-row"><article><Wallet/><small>QC balans</small><b>{balance.toLocaleString()} QC</b></article><article><Coins/><small>DC balans</small><b>{dcBalance.toLocaleString()} DC</b></article><article><PackageCheck/><small>Inventaringiz</small><b>{owned.length} ta buyum</b></article><button className="shop-daily" disabled={busy} onClick={()=>void daily()}><span>🎁</span><b>+20 QC</b><small>Kunlik bonus</small></button></div>
  <section className="shop-profile-showcase"><div className="shop-profile-avatar">{equippedByCategory.avatars?<ItemArt item={equippedByCategory.avatars}/>:<span>👤</span>}{equippedByCategory.frames&&<div className="shop-profile-frame"><ItemArt item={equippedByCategory.frames}/></div>}</div><div className="shop-profile-details"><small>YOUR PLAYER CARD</small><h2>QuestHubE Player</h2><p>{equippedByCategory.profile_themes?.name??"Standart profil skin"}</p><div className="shop-equipped-chips">{equippedItems.map(item=><span key={item.id}>{item.name}</span>)}</div></div>{equippedByCategory.effects&&<div className="shop-profile-effect"><ItemArt item={equippedByCategory.effects}/></div>}</section>
  <div className="shop-toolbar"><div className="shop-tabs"><button className={view==="shop"?"active":""} onClick={()=>setView("shop")}>Barcha buyumlar</button><button className={view==="inventory"?"active":""} onClick={()=>setView("inventory")}>Inventar ({owned.length})</button></div><button className="shop-refresh" onClick={()=>void loadCatalog()} disabled={loading||busy} aria-label="Yangilash"><RefreshCw size={16}/></button></div>
  {notice&&<div className="notice">{notice}</div>}<div className="shop-achievement-note">🏅 Unvonlar do‘konda sotilmaydi — ular faqat yutuq va natijalar orqali ochiladi.</div>
  {view==="shop"?<>
   <div className="shop-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buyum qidirish..."/></div>
   <div className="shop-categories"><button className={category==="all"?"active":""} onClick={()=>setCategory("all")}>Barchasi <span>{items.length}</span></button>{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{categoryNames[c]??c}</button>)}</div>
   {loading?<div className="shop-loading"><div/><div/><div/><div/></div>:filtered.length?<div className="shop-product-grid">{filtered.map(item=><article className="shop-product-card" key={item.id}>
    <div className="shop-product-art"><ItemArt item={item}/>{item.is_limited&&<span className="shop-limited">CHEKLANGAN</span>}{ownedIds.has(item.id)&&<span className="shop-owned"><CheckCircle size={13}/> SIZDA BOR</span>}</div>
    <div className="shop-product-info"><small>{categoryNames[item.category]??item.category}</small><h3>{item.name}</h3><p>{item.description_uz}</p><div className="shop-product-bottom"><b><Coins size={15}/>{item.price_qc.toLocaleString()} QC</b><button onClick={()=>setPreviewItem(item)}>Ko‘rish</button></div>
    </div>
   </article>)}</div>:<div className="shop-empty">Bu bo‘limda hozircha buyum yo‘q.</div>}
  </>:<div className="shop-product-grid">{owned.length?owned.map(inv=>{const item=items.find(x=>x.id===inv.item_id);return <article className="shop-product-card" key={inv.item_id}><div className="shop-product-art">{item?<ItemArt item={item}/>:<span>✦</span>}</div><div className="shop-product-info"><small>{categoryNames[item?.category??""]??"Inventar"}</small><h3>{item?.name??inv.item_id}</h3><p>{item?.description_uz??""}</p>{inv.is_equipped?<span className="shop-equipped"><CheckCircle size={14}/> Jihozlangan</span>:canEquip(item)?<button className="shop-equip" disabled={busy||!item} onClick={()=>void equip(inv.item_id)}>Profilga jihozlash</button>:<span className="shop-bundle-note">Jamlanma tarkibidagi buyumlar inventarda</span>}</div></article>}):<div className="shop-empty">Inventaringiz hozircha bo‘sh. Avval Shop’dan buyum tanlang.</div>}</div>}
  {previewItem&&<div className="shop-preview-backdrop" role="presentation" onClick={()=>setPreviewItem(null)}><section className="shop-preview-dialog" role="dialog" aria-modal="true" aria-label={previewItem.name+" ko‘rinishi"} onClick={event=>event.stopPropagation()}><button className="shop-preview-close" onClick={()=>setPreviewItem(null)} aria-label="Yopish">×</button><small className="purpletag">BUYUMNI KO‘RISH</small><h2>{previewItem.name}</h2><div className="shop-preview-demo"><div className="shop-preview-avatar"><ItemArt item={previewItem}/></div><b>QuestHubE Player</b><small>{categoryNames[previewItem.category]??previewItem.category}</small><div className="shop-preview-equipped">{previewItem.name}</div></div><p>{previewItem.description_uz||"Buyum ko‘rinishini xariddan oldin tekshiring."}</p><b className="shop-preview-price"><Coins size={16}/>{previewItem.price_qc.toLocaleString()} QC</b>{ownedIds.has(previewItem.id)?<>{canEquip(previewItem)&&<button className="lime full" disabled={busy} onClick={()=>void equip(previewItem.id)}>{busy?"Kutilmoqda...":owned.find(x=>x.item_id===previewItem.id)?.is_equipped?"Profilga qo‘llangan":"Profilga qo‘llash"}</button>}<button className="shop-preview-secondary" onClick={()=>setPreviewItem(null)}>Inventarda mavjud</button></>:<button className="lime full" disabled={busy||balance<previewItem.price_qc} onClick={()=>void buy(previewItem)}>{busy?"Kutilmoqda...":balance<previewItem.price_qc?"QC yetarli emas":"Xarid qilish"}</button>}</section></div>}
 </div>;
}
