import { expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { parseProductDetails, readProductPackage } from "../product-package";
import { readFileSync } from "node:fs";

function bundle(paths:string[]) {
  const zipped=zipSync(Object.fromEntries(paths.map(path=>[path,strToU8(path.endsWith("txt")?"Name: Bag":"image")])));
  return new File([new Uint8Array(zipped)],"product.zip");
}
it("reads a wrapped ZIP and puts the numbered images in numeric order",async()=>{
  const entry=await readProductPackage([bundle(["Product/images/P10.JPG","Product/details.txt","Product/images/P2.webp","Product/images/P1.png"])],false);
  expect(entry.text).toBe("Name: Bag");
  expect(entry.images.map(i=>i.name)).toEqual(["P1.png","P2.webp","P10.JPG"]);
});
it("refuses ambiguous thumbnail numbers",async()=>{
  await expect(readProductPackage([bundle(["details.txt","images/P1.png","images/P01.jpg"])],false)).rejects.toThrow("unique");
});
it("maps the downloadable template to editable fields and converts currency exactly once",()=>{
  const template=readFileSync("public/product-details-template.txt","utf8").replace("GBP Price:","GBP Price: 19.99");
  const {draft,warning}=parseProductDetails(template,[{id:"bags",name:"Handbags"}]);
  expect(warning).toBe("");
  expect(draft).toMatchObject({categoryId:"bags",price:499000,regionalPrices:{UK:{price:1999}},variants:[{sku:"BB-NAVY-SET-OS",stock:10}],isNewArrival:true});
  expect(draft.description).toContain("\n");
});
it("leaves an unmatched category open for review",()=>{
  expect(parseProductDetails("Name: Sample\nCategory: Bags",[]).warning).toContain("Select");
});
