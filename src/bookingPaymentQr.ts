export const validPaymentUpiId = (value:string) => /^[a-z0-9._-]{1,120}@[a-z0-9]{1,64}$/i.test(value);

export function readUpiPayQr(text:string):{upiId:string;payeeName?:string}|null {
  if(!/^upi:\/\/pay\?/i.test(text)||text.length>4096)return null;
  try {
    const uri=new URL(text);
    if(uri.protocol!=="upi:"||uri.hostname!=="pay"||uri.username||uri.password||uri.port||uri.pathname||uri.hash)return null;
    const ids=uri.searchParams.getAll("pa");
    const names=uri.searchParams.getAll("pn");
    if(ids.length!==1||!validPaymentUpiId(ids[0]))return null;
    const name=names.length===1?names[0].trim():"";
    return {upiId:ids[0],...(name&&name.length<=100&&!/[\x00-\x1f\x7f]/.test(name)?{payeeName:name}:{})};
  } catch {return null;}
}

export async function readUpiIdFromPhoto(file:File){
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size===0||file.size>2*1024*1024)return null;
  const [bitmap,reader]=await Promise.all([createImageBitmap(file),import("jsqr")]);
  try {
    const ratio=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const context=canvas.getContext("2d",{willReadFrequently:true});
    if(!context)return null;
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height);
    return readUpiPayQr(reader.default(pixels.data,pixels.width,pixels.height)?.data??"");
  }finally{bitmap.close();}
}
