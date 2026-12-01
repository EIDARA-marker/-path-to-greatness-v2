import {useCallback,useEffect,useMemo,useState} from "react";
import {supabaseClient} from "./lib/supabase";
import {ShoppingBag,Wallet,RefreshCw,CheckCircle,Coins,PackageCheck} from "lucide-react";
type Item={id:string;category:string;name:string;description_uz:string;price_qc:number;is_active:boolean;image_url?:string|null};
type Owned={item_id:string;is_equipped:boolean;quantity:number};
const categoryNames:Record<string,string>={avatars:"Avatarlar",frames:"Ramkalar",profile_themes:"Profil mavzulari",badges:"Belgilar",titles:"Unvonlar",boosters:"Bonuslar",profile_customization:"Profil sozlamalari",bundles:"Jamlanmalar"};
function ItemArt({item}:{item:Item}) {
 if(item.image_url) return <img src={item.image_url} alt={item.name}/>;
 if(item.category==="avatars") {
  const icons=item.name.includes("Nature")?["🦊","🦉","🦋","🐺","🌿"]:item.name.includes("Explorer")?["🧭","🏕️","🦅","🌍","🧗"]:["🤖","👾","🚀","🦄","⚡","🛸"];
  return <div className="shop-pack-avatars">{icons.map((x,i)=><span key={i}>{x}</span>)}</div>;
 }
 if(item.category==="frames") return <div className={"shop-frame-demo "+(item.name.includes("Neon")?"neon":item.name.includes("Crystal")?"crystal":item.name.includes("Champion")?"champion":"lime")}><span>👤</span></div>;
 if(item.category==="badges") return <div className="shop-badge-demo">{item.name.includes("Book")?"📚":item.name.includes("Flame")?"🔥":"🌍"}</div>;
 if(item.category==="profile_themes") return <div className={"shop-theme-demo "+(item.name.includes("Aurora")?"aurora":item.name.includes("Cyber")?"cyber":"midnight")}><b>QuestHubE</b><small>PROFILE PREVIEW</small><span>✦ LEVEL UP</span></div>;
 if(item.category==="boosters") return <div className="shop-badge-demo">⚡</div>;
 if(item.category==="bundles") return <div className="shop-bundle-demo"><span>🧑‍🚀</span><span>🏅</span><span>⚡</span></div>;
 if(item.category==="titles") return <div className="shop-title-demo">🏆 <b>{item.name.replace(" Title","")}</b></div>;
 return <div className="shop-badge-demo">✨</div>;
}
export default function Shop(){
 const [items,setItems]=useState<Item[]>([]),[owned,setOwned]=useState<Owned[]>([]),[balance,setBalance]=useState(0);
 const [category,setCategory]=useState("all"),[view,setView]=useState<"shop"|"inventory">("shop"),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[previewItem,setPreviewItem]=useState<Item|null>(null);
 const load=useCallback(async()=>{
  if(!supabaseClient)return;
  setBusy(true);
  const [catalog,wallet,inventory]=await Promise.all([
   supabaseClient.from("shop_items").select("id,category,name,description_uz,price_qc,is_active,image_url").eq("is_active",true).order("category").order("price_qc"),
   supabaseClient.from("user_wallets").select("qc_balance").maybeSingle(),
   supabaseClient.from("user_inventory").select("item_id,is_equipped,quantity")
  ]);
  if(catalog.error)setNotice("Do‘konni yuklashda xatolik: "+catalog.error.message);else setItems(catalog.data??[]);
  if(wallet.error)setNotice("Hamyonni yuklashda xatolik: "+wallet.error.message);else setBalance(wallet.data?.qc_balance??0);
  if(inventory.error)setNotice("Inventarni yuklashda xatolik: "+inventory.error.message);else setOwned(inventory.data??[]);
  setBusy(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const ownedIds=useMemo(()=>new Set(owned.map(x=>x.item_id)),[owned]);
 const filtered=items.filter(x=>category==="all"||x.category===category);
 async function buy(item:Item){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("shop_purchase_item",{p_item_id:item.id});
  if(error)setNotice(error.message.includes("Not enough QC")?"QC yetarli emas. Kundalik mukofotni oling yoki keyinroq qayting.":error.message);
  else setNotice("Xarid muvaffaqiyatli! Buyum inventaringizga qo‘shildi.");
  await load();setBusy(false);
 }
 async function equip(itemId:string){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {error}=await supabaseClient.rpc("shop_equip_item",{p_item_id:itemId});
  setNotice(error?"Jihozlashda xatolik: "+error.message:"Buyum profilingizga jihozlandi.");
  await load();setBusy(false);
 }
 async function daily(){
  if(!supabaseClient)return;setBusy(true);setNotice("");
  const {data,error}=await supabaseClient.rpc("shop_claim_daily_qc");
  if(error)setNotice(error.message);else setNotice(data?.claimed?"Kunlik mukofot: +20 QC!":"Bugungi 20 QC mukofotini oldingiz.");
  await load();setBusy(false);
 }
 return <div className="content narrow">
  <button className="back" onClick={()=>setView("shop")}>‹ Do‘kon</button>
  <small className="limeText">LVLUP · SHOP</small><h1>Do‘kon</h1>
  <p className="sub">QC yig‘ing, buyumlarni xarid qiling va inventaringizdan profilingizga jihozlang.</p>
  <div className="stats"><article><Wallet/><small>Hamyon</small><b>{balance.toLocaleString()} QC</b></article><article><PackageCheck/><small>Inventar</small><b>{owned.length} ta buyum</b></article></div>
  <div className="word" style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}>
   <div><b><Coins size={17} style={{verticalAlign:"middle"}}/> Kundalik mukofot</b><p>Har kuni bir marta 20 QC oling.</p></div>
   <button className="lime" disabled={busy} onClick={()=>void daily()}>+20 QC olish</button>
  </div>
  <div className="vocab-modebar"><button className={view==="shop"?"sel":""} onClick={()=>setView("shop")}>Do‘kon</button><button className={view==="inventory"?"sel":""} onClick={()=>setView("inventory")}>Inventar ({owned.length})</button><button onClick={()=>void load()} disabled={busy}><RefreshCw size={15}/> Yangilash</button></div>
  {notice&&<div className="notice">{notice}</div>}
  {view==="shop"?<>
   <div className="vocab-modebar" style={{flexWrap:"wrap"}}><button className={category==="all"?"sel":""} onClick={()=>setCategory("all")}>Barchasi</button>{[...new Set(items.map(x=>x.category))].map(c=><button key={c} className={category===c?"sel":""} onClick={()=>setCategory(c)}>{categoryNames[c]??c}</button>)}</div>
   <div className="cards">{filtered.map(item=><article className="word" key={item.id}>
    <small className="purpletag">{categoryNames[item.category]??item.category}</small><div className="shop-item-preview-art"><ItemArt item={item}/></div><h3>{item.name}</h3><p>{item.description_uz}</p>
    <b><Coins size={16} style={{verticalAlign:"middle"}}/> {item.price_qc.toLocaleString()} QC</b>
    <button className="full" onClick={()=>setPreviewItem(item)}>Ko‘rish va sinab ko‘rish</button>
    {ownedIds.has(item.id)?<button className="full" disabled> <CheckCircle size={16}/> Xarid qilingan</button>:<button className="lime full" disabled={busy||balance<item.price_qc} onClick={()=>void buy(item)}>{balance<item.price_qc?"QC yetarli emas":"Xarid qilish"}</button>}
   </article>)}</div>
  </>:<div className="cards">{owned.length?owned.map(inv=>{const item=items.find(x=>x.id===inv.item_id);return <article className="word" key={inv.item_id}><small className="purpletag">{categoryNames[item?.category??""]??item?.category??"Buyum"}</small><h3>{item?.name??inv.item_id}</h3><p>{item?.description_uz??""}</p>{inv.is_equipped?<span className="limeText"><CheckCircle size={16}/> Jihozlangan</span>:<button className="lime full" disabled={busy} onClick={()=>void equip(inv.item_id)}>Jihozlash</button>}</article>}):<div className="notice">Inventaringiz hozircha bo‘sh. Do‘kondan buyum xarid qiling.</div>}</div>}
  {previewItem&&<div className="shop-preview-backdrop" role="presentation" onClick={()=>setPreviewItem(null)}><section className="shop-preview-dialog" role="dialog" aria-modal="true" aria-label={previewItem.name+" ko‘rinishi"} onClick={event=>event.stopPropagation()}><button className="shop-preview-close" onClick={()=>setPreviewItem(null)} aria-label="Yopish">×</button><small className="purpletag">XARIDDAN OLDIN KO‘RISH</small><h2>{previewItem.name}</h2><div className="shop-preview-demo"><div className="shop-preview-avatar"><ItemArt item={previewItem}/></div><b>QuestHubE Player</b><small>{categoryNames[previewItem.category]??previewItem.category}</small><div className="shop-preview-equipped">{previewItem.name}</div></div><p>{previewItem.description_uz||"Profilingizda qanday ko‘rinishini xariddan oldin ko‘rib chiqing."}</p><b><Coins size={16} style={{verticalAlign:"middle"}}/> {previewItem.price_qc.toLocaleString()} QC</b>{ownedIds.has(previewItem.id)?<button className="lime full" onClick={()=>setPreviewItem(null)}>Inventarda mavjud</button>:<button className="lime full" disabled={busy||balance<previewItem.price_qc} onClick={()=>void buy(previewItem)}>{balance<previewItem.price_qc?"QC yetarli emas":"Xarid qilish"}</button>}</section></div>}
 </div>;
}
