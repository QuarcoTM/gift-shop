export const SOURCES={direct:"Директно / без референт",facebook:"Facebook",instagram:"Instagram",google:"Google",bing:"Bing",tiktok:"TikTok",pinterest:"Pinterest",youtube:"YouTube",email:"Имейл",other:"Други сайтове / кампании",unknown:"Неустановен"};
export const SOURCE_KEY="zausmivka_analytics_source_v1";
const aliases={fb:"facebook",facebook:"facebook",ig:"instagram",instagram:"instagram",google:"google",bing:"bing",tiktok:"tiktok",pinterest:"pinterest",youtube:"youtube",email:"email",newsletter:"email"};
export function classifySource(url,referrer=""){
 const current=new URL(url),tag=(current.searchParams.get("utm_source")||"").trim().toLowerCase(),medium=(current.searchParams.get("utm_medium")||"").trim().toLowerCase();
 if(tag||medium==="email")return Object.hasOwn(aliases,tag)?aliases[tag]:medium==="email"?"email":"other";
 if(!referrer)return "direct";
 try{
  const from=new URL(referrer);if(from.origin===current.origin)return "unknown";
  const host=from.hostname.toLowerCase(),matches=d=>host===d||host.endsWith("."+d);
  if(matches("facebook.com")||matches("fb.com")||matches("fb.me"))return "facebook";
  if(matches("instagram.com"))return "instagram";
  if(/^(?:[a-z0-9-]+\.)*google\.(?:com|co\.uk|com\.tr|[a-z]{2})$/.test(host))return "google";
  if(matches("bing.com"))return "bing";if(matches("tiktok.com"))return "tiktok";if(matches("pinterest.com")||matches("pin.it"))return "pinterest";if(matches("youtube.com")||matches("youtu.be"))return "youtube";return "other";
 }catch{return "unknown"}
}
export function sessionSource(storage,url,referrer){try{const saved=storage.getItem(SOURCE_KEY);if(Object.hasOwn(SOURCES,saved))return saved;}catch{}const source=classifySource(url,referrer);try{storage.setItem(SOURCE_KEY,source);}catch{}return source;}
export function summarizeSources(rows,cutoff){const sums=new Map();for(const row of rows||[]){if(row.day<cutoff)continue;const key=Object.hasOwn(SOURCES,row.traffic_source)?row.traffic_source:"unknown";const total=sums.get(key)||{source:key,sessions:0,views:0};total.sessions+=Number(row.unique_sessions)||0;total.views+=Number(row.pageviews)||0;sums.set(key,total);}return [...sums.values()].sort((a,b)=>b.sessions-a.sessions||a.source.localeCompare(b.source));}
