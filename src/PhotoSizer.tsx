import {useState, type ChangeEvent} from "react";
import {Crop} from "lucide-react";
import {photoFormats,photoDimensions,type PhotoSize} from "./photoSizing";

export type PhotoPreset = "cover" | "wide" | "tile" | "portrait" | "square";
const presets = {
  cover:{label:"Wide cover · 1600 × 1000",width:"1600",height:"1000"},
  wide:{label:"Video thumbnail · 1280 × 720",width:"1280",height:"720"},
  tile:{label:"Gallery tile · 1200 × 900",width:"1200",height:"900"},
  portrait:{label:"Portrait · 1200 × 1500",width:"1200",height:"1500"},
  square:{label:"Square · 512 × 512",width:"512",height:"512"},
} satisfies Record<PhotoPreset,{label:string;width:string;height:string}>;

export function usePhotoSize(file:File|null) {
  const [selection,setSelection]=useState<{file:File|null; size:PhotoSize|null}>({file:null,size:null});
  const value=selection.file===file && file && photoFormats.has(file.type) ? selection.size : null;
  return {size:value,setSize:(size:PhotoSize|null)=>setSelection({file,size}),
    invalid:!!value && !photoDimensions(value.width,value.height),
    clear:()=>setSelection({file:null,size:null})};
}

export function PhotoSizer({file,source,size,setSize,preset="cover",disabled}:{
  file:File;source:string;size:PhotoSize|null;setSize:(s:PhotoSize|null)=>void;preset?:PhotoPreset;disabled?:boolean;
}) {
  const [native,setNative]=useState<{url:string;width:number;height:number}>();
  const [broken,setBroken]=useState("");
  if (file.type==="image/gif") return <p className="photo-sizing-note">GIF uploads keep their original size to preserve animation.</p>;
  if (!photoFormats.has(file.type)) return null;
  const nativeSize=native?.url===source ? native : undefined;
  const dims=size ? photoDimensions(size.width,size.height) : null;
  const start=(e:ChangeEvent<HTMLSelectElement>)=>{
    const key=e.target.value as PhotoPreset|"original"|"custom";
    if(key==="original"){setSize(null);return;}
    const p=key==="custom" ? (size ?? (nativeSize ? {width:String(nativeSize.width),height:String(nativeSize.height)} : presets[preset])) : presets[key];
    setSize({width:p.width,height:p.height,fit:size?.fit||"crop",x:size?.x??50,y:size?.y??50});
  };
  const selected=size ? Object.entries(presets).find(([,p])=>p.width===size.width && p.height===size.height)?.[0] ?? "custom" : "original";
  // Clamp only the on-screen preview, never the exported aspect ratio.
  const previewWidth=dims ? Math.min(360,276*dims.width/dims.height) : 180;
  return <div className="photo-sizer">
    <div className="photo-sizer-heading"><Crop size={16} aria-hidden="true"/><strong>Image dimensions</strong></div>
    <p className="photo-sizing-note">{nativeSize ? "Original: "+nativeSize.width+" × "+nativeSize.height+" px. " : ""}Choose an output size or keep the original file.</p>
    {source && <img className="photo-size-probe" src={source} alt="" aria-hidden="true" onLoad={e=>setNative({url:source,width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})} onError={()=>setBroken(source)}/>}
    <label>Image size
      <select value={selected} onChange={start} disabled={disabled}>
        <option value="original">Keep original</option>
        <option value="custom">Custom width × height</option>
        {[preset,...Object.keys(presets).filter(p=>p!==preset) as PhotoPreset[]].map(key=><option key={key} value={key}>{presets[key].label}{key===preset?" (recommended)":""}</option>)}
      </select>
    </label>
    {size && <>
      <div className="photo-size-fields">
        <label>Width (px)<input type="number" inputMode="numeric" min={1} max={4096} step={1} value={size.width} aria-invalid={!dims} disabled={disabled} onChange={e=>setSize({...size,width:e.target.value})}/></label>
        <label>Height (px)<input type="number" inputMode="numeric" min={1} max={4096} step={1} value={size.height} aria-invalid={!dims} disabled={disabled} onChange={e=>setSize({...size,height:e.target.value})}/></label>
      </div>
      <label>Fit mode<select value={size.fit} disabled={disabled} onChange={e=>setSize(e.target.value==="contain"?{...size,fit:"contain",x:50,y:50}:{...size,fit:"crop"})}>
        <option value="crop">Crop to fill the frame</option><option value="contain">Fit whole photo inside</option>
      </select></label>
      {size.fit==="crop" && <div className="photo-size-fields">
        <label>Horizontal focus<input type="range" min={0} max={100} step={5} value={size.x} disabled={disabled} onChange={e=>setSize({...size,x:Number(e.target.value)})}/></label>
        <label>Vertical focus<input type="range" min={0} max={100} step={5} value={size.y} disabled={disabled} onChange={e=>setSize({...size,y:Number(e.target.value)})}/></label>
      </div>}
      {!dims && <p className="photo-sizing-note" role="status">Enter whole pixels from 1 to 4096; the image can be up to 12 megapixels.</p>}
      {dims && source && source!==broken && <figure className="photo-output">
        <div className="photo-output-canvas" style={{width:previewWidth,aspectRatio:dims.width+" / "+dims.height}}>
          <img src={source} alt="Resized output preview" style={{objectFit:size.fit==="crop"?"cover":"contain",objectPosition:size.x+"% "+size.y+"%"}}/>
        </div>
        <figcaption>{dims.width} × {dims.height} px · uploaded output</figcaption>
      </figure>}
      <p className="photo-sizing-note">The website may crop a little more on some screens. Use the draft page preview before publishing.</p>
    </>}
  </div>;
}
