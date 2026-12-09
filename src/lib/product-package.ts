import { unzipSync } from "fflate";
import type { InitialProduct } from "@/components/admin/product-form";

const MiB = 1024 * 1024;
const maxBytes = 61 * MiB;
const mime: Record<string, string> = {jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp"};
type Entry = {path:string; file:File};

function ignored(path:string) {
  return path.split("/").some(part=>part.startsWith(".") || part==="__MACOSX") || /(^|\/)Thumbs\.db$/i.test(path);
}
function checkEntry(path:string, size:number) {
  if(path.startsWith("/") || path.includes("\\") || path.split("/").includes("..")) throw Error("The package has an invalid file path.");
  if(size > (/details\.txt$/i.test(path) ? 64*1024 : 5*MiB)) throw Error(path+" exceeds its file size limit.");
}
export async function readProductPackage(files:File[], folder:boolean) {
  let entries:Entry[];
  if(folder){
    entries=files.map(file=>({file,path:file.webkitRelativePath || file.name})).filter(e=>!ignored(e.path));
  }else{
    const zip=files[0];
    if(!zip || zip.size>maxBytes)throw Error("Choose a ZIP under 61 MB.");
    let total=0,count=0;
    const paths=new Set<string>();
    const archive=unzipSync(new Uint8Array(await zip.arrayBuffer()),{filter(entry){
      const path=entry.name;
      checkEntry(path,entry.originalSize);
      if(path.endsWith("/") || ignored(path))return false;
      total+=entry.originalSize;
      if(++count>13 || total>maxBytes)throw Error("Use one details.txt and up to 12 images.");
      if(paths.has(path))throw Error("Repeated file: "+path);
      paths.add(path);return true;
    }});
    entries=Object.entries(archive).map(([path,bytes])=>({path,file:new File([new Uint8Array(bytes)],path.split("/").pop()!)}));
  }
  const details=entries.filter(e=>/(^|\/)details\.txt$/i.test(e.path));
  if(details.length!==1)throw Error("Include exactly one details.txt beside the images folder.");
  if(entries.length>13)throw Error("Use up to 12 numbered images.");
  const detail=details[0]!;
  const root=detail.path.slice(0,detail.path.lastIndexOf("/")+1);
  const numbers=new Set<number>();
  const images=entries.filter(e=>e!==detail).map(({path,file})=>{
    if(!path.startsWith(root))throw Error("Keep all product files in the same folder.");
    const match=/^images\/p(\d+)\.(jpg|jpeg|png|webp)$/i.exec(path.slice(root.length));
    if(!match)throw Error("Unexpected file "+path+". Use images/P1.jpg, images/P2.jpg, etc.");
    const number=Number(match[1]);
    if(!Number.isSafeInteger(number)||number<1||numbers.has(number))throw Error("Each image needs a unique positive P number.");
    numbers.add(number);
    return {number,file:new File([file],file.name,{type:mime[match[2]!.toLowerCase()]})};
  }).sort((a,b)=>a.number-b.number);
  if(!numbers.has(1))throw Error("Include P1 in the images folder for the product thumbnail.");
  for(const e of entries)checkEntry(e.path,e.file.size);
  return {text:await detail.file.text(),images:images.map(i=>i.file)};
}

const fields: Record<string,string> = {
  "product name":"name",name:"name",brand:"brand",slug:"slug","short description":"shortDescription",
  "full description":"description",description:"description",sku:"sku",category:"category",gender:"gender",
  collection:"collection",fabric:"fabric","care instructions":"careInstructions","care instruction":"careInstructions",
  tags:"tags","seo title":"seoTitle","seo description":"seoDesc", price:"price","pkr price":"price","sale price":"salePrice","pkr sale price":"salePrice",
  "gbp price":"gbpPrice","gbp sale price":"gbpSale","usd price":"usdPrice","usd sale price":"usdSale",
  markets:"markets",variant:"variant",variants:"variant",published:"isPublished",featured:"isFeatured",trending:"isTrending",
  bestseller:"isBestseller","new arrival":"isNewArrival"
};
function amount(value:string){
  if(!/^\d+(\.\d{1,2})?$/.test(value) || Number(value)>1000000)throw Error("Use prices between 0 and 1000000, with at most two decimal places.");
  return Math.round(Number(value)*100);
}
function quantity(value:string,max:number){
  if(!/^\d+$/.test(value)||Number(value)>max)throw Error("Check the stock quantity and low-stock threshold in each Variant line.");
  return Number(value);
}
export function parseProductDetails(text:string,categories:{id:string;name:string}[]) {
  const values=new Map<string,string>();
  const variants:InitialProduct["variants"]=[];
  let last="";
  for(const raw of text.replace(/^\uFEFF/,"").split(/\r?\n/)){
    if(!raw.trim() || raw.trimStart().startsWith("#"))continue;
    if(/^\s/.test(raw) && ["description","shortDescription","careInstructions"].includes(last)){
      values.set(last,values.get(last)+"\n"+raw.trim());continue;
    }
    const colon=raw.indexOf(":");
    const label=raw.slice(0,colon).trim().toLowerCase();
    if(colon<1||!Object.hasOwn(fields,label))throw Error("Unknown field or missing colon: "+raw.slice(0,60));
    last=fields[label]!;
    const value=raw.slice(colon+1).trim();
    if(last==="variant"){
      if(!value)continue;
      const parts=value.split("|").map(s=>s.trim());
      if(parts.length<3 || parts.length>5)throw Error("Variant format: Size | Color | Stock | SKU | Low stock at");
      const [size="",color="",stock="",sku="",low="5"]=parts;
      variants.push({size,color,sku,stock:quantity(stock,1000000),lowStockThreshold:quantity(low||"5",1000)});continue;
    }
    if(values.has(last))throw Error("Repeated field: "+label);
    values.set(last,value);
  }
  const draft:Partial<InitialProduct>={};
  for(const key of ["name","brand","slug","shortDescription","description","sku","collection","fabric","careInstructions","tags","seoTitle","seoDesc"] as const){
    if(values.has(key))draft[key]=values.get(key);
  }
  if(!draft.name)throw Error("Add Product Name to details.txt.");
  if(!draft.slug)draft.slug=draft.name.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  if(variants.length)draft.variants=variants;
  const gender=values.get("gender")?.toUpperCase();
  if(gender){if(gender!=="WOMEN" && gender!=="MEN" && gender!=="UNISEX")throw Error("Gender must be Women, Men or Unisex.");draft.gender=gender;}
  const markets=values.get("markets");
  if(markets)draft.markets=markets.split(",").map(s=>{const code=s.trim().toUpperCase();if(code!=="UK"&&code!=="US"&&code!=="PK")throw Error("Markets must be PK, UK or US.");return code;});
  for(const key of ["price","salePrice"] as const)if(values.get(key))draft[key]=amount(values.get(key)!);
  for(const [market,prefix] of [["UK","gbp"],["US","usd"]] as const){
    const regular=values.get(prefix+"Price"),sale=values.get(prefix+"Sale");
    if(sale&&!regular)throw Error("Include the regular price for "+market);
    if(regular){draft.regionalPrices??={};draft.regionalPrices[market]={price:amount(regular),salePrice:sale?amount(sale):undefined};}
  }
  for(const key of ["isPublished","isFeatured","isTrending","isBestseller","isNewArrival"] as const){
    const val=values.get(key)?.toLowerCase();if(!val)continue;
    if(!["true","false","yes","no"].includes(val))throw Error("Use yes or no for "+key);
    draft[key]=val==="yes"||val==="true";
  }
  const category=values.get("category") || "";
  const matches=categories.filter(c=>c.id===category || c.name.trim().toLowerCase()===category.toLowerCase());
  if(matches.length===1)draft.categoryId=matches[0]!.id;
  return {draft,warning:draft.categoryId?"":"Select an existing category before creating the product."};
}
