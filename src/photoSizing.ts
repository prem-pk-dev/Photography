export type PhotoFit = "crop" | "contain";
export type PhotoSize = {width:string; height:string; fit:PhotoFit; x:number; y:number};
export const photoFormats = new Set(["image/jpeg","image/png","image/webp"]);
export const maxPhotoPixels = 12_000_000;
export const maxPhotoEdge = 4096;
export const maxUploadBytes = 20 * 1024 * 1024;

export function photoDimensions(width: string, height: string) {
  if (!/^\d{1,4}$/.test(width) || !/^\d{1,4}$/.test(height)) return null;
  const w=Number(width), h=Number(height);
  return w>0 && h>0 && w<=maxPhotoEdge && h<=maxPhotoEdge && w*h<=maxPhotoPixels ? {width:w,height:h} : null;
}

// CSS object-position uses the same fraction of the remaining area, including overflow.
export function photoFrame(sw:number,sh:number,w:number,h:number,fit:PhotoFit,x=50,y=50) {
  const scale=(fit==="crop"?Math.max:Math.min)(w/sw,h/sh);
  const width=sw*scale, height=sh*scale;
  return {width,height,left:(w-width)*x/100,top:(h-height)*y/100};
}

export class PhotoSizingError extends Error {}

export async function createSizedPhoto(file:File,source:string,size:PhotoSize|null):Promise<File> {
  if (!size) return file;
  const output=photoDimensions(size.width,size.height);
  if (!output || !photoFormats.has(file.type) || !source) throw new PhotoSizingError("Enter valid width and height before uploading.");
  const image=new Image();
  image.src=source;
  try { await image.decode(); } catch { throw new PhotoSizingError("The photo could not be decoded. Choose a different file or keep the original."); }
  if (!image.naturalWidth || !image.naturalHeight) throw new PhotoSizingError("This file has no readable image dimensions.");
  const canvas=document.createElement("canvas");
  canvas.width=output.width;
  canvas.height=output.height;
  const ctx=canvas.getContext("2d");
  if (!ctx) throw new PhotoSizingError("Photo resizing is unavailable in this browser. Use Keep original.");
  if (file.type==="image/jpeg") {ctx.fillStyle="#101216";ctx.fillRect(0,0,canvas.width,canvas.height);}
  const frame=photoFrame(image.naturalWidth,image.naturalHeight,output.width,output.height,size.fit,size.x,size.y);
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(image,frame.left,frame.top,frame.width,frame.height);
  let blob:Blob|null;
  try { blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,file.type,.90)); }
  finally {canvas.width=1;canvas.height=1;}
  if (!blob || !photoFormats.has(blob.type)) throw new PhotoSizingError("The browser could not prepare this photo. Try a smaller size.");
  if (blob.size>maxUploadBytes) throw new PhotoSizingError("The resized file is over 20 MiB. Choose smaller dimensions or a JPG.");
  const extension=blob.type==="image/jpeg"?"jpg":blob.type==="image/webp"?"webp":"png";
  return new File([blob],file.name.replace(/\.[^.]+$/,"")+"-"+output.width+"x"+output.height+"."+extension,{type:blob.type});
}
