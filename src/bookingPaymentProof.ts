export const paymentScreenshotTypes=["image/jpeg","image/png","image/webp"];
export const maxProofBytes=512*1024;
export const maxProofSourceBytes=10*1024*1024;

export function validProofSource(file:Blob){
  return file.size>0&&file.size<=maxProofSourceBytes&&paymentScreenshotTypes.includes(file.type);
}

export async function preparePaymentProof(source:File):Promise<Blob>{
  if(!validProofSource(source))throw new Error("invalid_proof_source");
  if(source.size<=maxProofBytes)return source;
  const image=await createImageBitmap(source);
  const canvas=document.createElement("canvas");
  try {
    const context=canvas.getContext("2d",{alpha:false});
    if(!context)throw new Error("proof_canvas_unavailable");
    for(const dimension of [1600,1400,1200,1000]) {
      const scale=Math.min(1,dimension/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      context.fillStyle="#fff";
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      for(const [type,quality] of [["image/webp",.92],["image/jpeg",.9],["image/webp",.78],["image/jpeg",.76]] as const) {
        const output=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,quality));
        if(output&&output.size>0&&output.size<=maxProofBytes&&paymentScreenshotTypes.includes(output.type))return output;
      }
    }
    throw new Error("proof_compression_failed");
  } finally {
    image.close();
    canvas.width=1;
    canvas.height=1;
  }
}
