import {useEffect,useRef,useState,type FormEvent} from "react";
import type {Language} from "./data";
import {readUpiIdFromPhoto,validPaymentUpiId} from "./bookingPaymentQr";
import {maxProofBytes,paymentScreenshotTypes,preparePaymentProof,validProofSource} from "./bookingPaymentProof";

type Destinations={upiId?:string;payeeName?:string;bankName?:string;accountNumber?:string;ifsc?:string};
type Quote={totalPaise:number;depositPaise:number;destinations:Destinations};
type Payment={status:"awaiting_payment"|"proof_submitted"|"verified";totalPaise:number;depositPaise:number;revision?:string;method?:"upi"|"bank";reference?:string};
type PaymentData={payment:Payment|null;destinations?:Destinations};
type PaymentProps={id:string;bookingStatus:string;language:Language};
const paymentProfilePath="/api/admin/booking-payment-profile";
const paymentPanel={marginTop:16,borderTop:"1px solid currentColor",paddingTop:10,overflowWrap:"anywhere"} as const;
const paymentSummary={cursor:"pointer",paddingBlock:10,fontWeight:700} as const;
const paymentStack={display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:12,paddingBlockEnd:4} as const;
const paymentImage={display:"block",maxWidth:"100%",height:"auto",margin:"8px 0"} as const;

function currency(paise:number,language:Language){
  return new Intl.NumberFormat(language==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(paise/100);
}
function upiUri(id:string,name:string,paise:number){
  const query=new URLSearchParams({pa:id,pn:name,am:(paise/100).toFixed(2),cu:"INR"});
  return "upi://pay?"+query.toString();
}
function usePayment(id:string,side:"admin"|"customer",open:boolean){
  const endpoint="/api/"+side+"/bookings/"+encodeURIComponent(id)+"/payment";
  const [state,setState]=useState<{data:PaymentData|null;phase:"loading"|"ready"|"error"}>({data:null,phase:"loading"});
  const [version,reload]=useState(0);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    setState(current=>({...current,phase:"loading"}));
    fetch(endpoint,{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async response=>{if(!response.ok)throw new Error();return await response.json() as PaymentData;})
      .then(data=>{if(!controller.signal.aborted)setState({data,phase:"ready"});})
      .catch(()=>{if(!controller.signal.aborted)setState({data:null,phase:"error"});});
    return ()=>controller.abort();
  },[endpoint,open,version]);
  return {endpoint,...state,refresh:()=>reload(v=>v+1)};
}
function Money({payment,language}:{payment:Payment;language:Language}){
  const hi=language==="hi";
  return <p>{hi?"कुल":"Total"}: <strong>{currency(payment.totalPaise,language)}</strong><br/>
    {hi?"एडवांस":"Advance"}: <strong>{currency(payment.depositPaise,language)}</strong></p>;
}
function PaymentOptions({destinations,payment,language}:{destinations:Destinations;payment:Payment;language:Language}){
  const hi=language==="hi", id=destinations.upiId??"", name=destinations.payeeName??"";
  const uri=validPaymentUpiId(id)&&name ? upiUri(id,name,payment.depositPaise):"";
  const [qr,setQr]=useState<{uri:string;src:string}|null>(null);
  useEffect(()=>{
    if(!uri)return;
    let active=true;
    import("qrcode").then(q=>q.default.toDataURL(uri,{width:220,margin:3,errorCorrectionLevel:"M"}))
      .then(src=>{if(active)setQr({uri,src});}).catch(()=>undefined);
    return ()=>{active=false;};
  },[uri]);
  return <div className="booking-payment-options" style={{display:"grid",gap:8}}>
    {uri&&<div>
      <h4>UPI</h4>
      <p>{name}<br/>{id}</p>
      {qr?.uri===uri&&<img className="booking-payment-qr" style={paymentImage} width="220" height="220" src={qr.src} alt={hi?"दूसरे फ़ोन से UPI भुगतान के लिए QR कोड":"UPI payment QR code for scanning with another phone"}/>}
      {uri&&<p><a className="button button-outline" href={uri}>{hi?"इसी फ़ोन पर UPI ऐप खोलें":"Open UPI app on this phone"}</a></p>}
      <small>{hi?"ऐप में नाम और रकम चेक करें।":"Check the name and amount in your UPI app."}</small>
    </div>}
    {destinations.bankName&&destinations.accountNumber&&destinations.ifsc&&<div>
      <h4>{hi?"बैंक ट्रांसफ़र":"Bank transfer"}</h4>
      <p>{name}<br/>{destinations.bankName}<br/>{hi?"खाता नंबर":"Account number"}: {destinations.accountNumber}<br/>IFSC: {destinations.ifsc}</p>
    </div>}
  </div>;
}

export function CustomerBookingPayment({id,bookingStatus,language}:PaymentProps){
  const hi=language==="hi",t=(en:string,hindi:string)=>hi?hindi:en;
  const [open,setOpen]=useState(false);
  const {endpoint,data,phase,refresh}=usePayment(id,"customer",open);
  const [busy,setBusy]=useState(false),[error,setError]=useState<""|"prepare"|"send">("");
  const [preferredMethod,setMethod]=useState<"upi"|"bank">("upi"),[reference,setReference]=useState("");
  const hasUpi=validPaymentUpiId(data?.destinations?.upiId??"")&&!!data?.destinations?.payeeName;
  const hasBank=!!(data?.destinations?.bankName&&data?.destinations?.accountNumber&&data?.destinations?.ifsc);
  const method=hasUpi&&hasBank?preferredMethod:hasUpi?"upi":hasBank?"bank":null;
  const [file,setFile]=useState<File|null>(null);
  const invalidFile=!!file&&!validProofSource(file);
  const payment=data?.payment;
  const cleanReference=reference.trim().toUpperCase();
  const validReference=/^[A-Z0-9-]{6,40}$/.test(cleanReference)&&/[A-Z0-9]/.test(cleanReference);
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    if(!file||invalidFile||busy||!validReference||!method||payment?.status!=="awaiting_payment")return;
    setBusy(true);setError("");
    try{
      let screenshot:Blob;
      try{ screenshot=await preparePaymentProof(file); }
      catch{setError("prepare");return;}
      const response=await fetch(endpoint+"/proof",{method:"POST",credentials:"same-origin",cache:"no-store",
        headers:{"Content-Type":screenshot.type,"X-Payment-Method":method,"X-Payment-Reference":cleanReference},body:screenshot});
      if(!response.ok){if(response.status===409)refresh();throw new Error();}
      setReference("");setFile(null);refresh();
    }catch{setError("send");}finally{setBusy(false);}
  };
  return <details className="booking-payment" style={paymentPanel} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary style={paymentSummary}>{t("Advance payment","एडवांस पेमेंट")}</summary>
    {open&&<div style={paymentStack}>
      {phase==="loading"?<p role="status">{t("Checking payment…","पेमेंट की स्थिति देख रहे हैं…")}</p>:phase==="error"?
        <button className="button button-outline" type="button" onClick={refresh}>{t("Could not load. Try again","लोड नहीं हुआ। फिर कोशिश करें")}</button>:!payment?
        <p>{bookingStatus==="pending"?t("Wait for Golden Films to share the amount. Don’t pay yet.","पहले Golden Films रकम बताएगा। अभी पैसे न भेजें।"):t("No advance is due here.","यहाँ कोई एडवांस बाकी नहीं है।")}</p>:<>
        <Money payment={payment} language={language}/>
        {payment.status==="verified"?<p><strong>{t("Advance verified","एडवांस की जाँच हो गई")}</strong></p>:
          payment.status==="proof_submitted"?<p><strong>{t("Proof sent. Booking not confirmed yet.","पेमेंट का सबूत भेज दिया। बुकिंग अभी पक्की नहीं है।")}</strong><br/>{t("Golden Films will check that the money was received.","Golden Films देखेगा कि पैसे मिले या नहीं।")}</p>:
          bookingStatus==="pending"&&data?.destinations&&method&&<>
            <p>{t("Use one of the options below. The booking is not confirmed until Golden Films checks your payment.","नीचे दिए गए किसी एक तरीके से पैसे भेजें। Golden Films पेमेंट जाँचेगा, तभी बुकिंग पक्की होगी।")}</p>
            <PaymentOptions destinations={data.destinations} payment={payment} language={language}/>
            <p><strong>{t("Already paid? Don’t pay again. Just send your proof below.","पैसे भेज चुके हैं? दोबारा न भेजें। नीचे सिर्फ़ पेमेंट का सबूत भेजें।")}</strong></p>
            <form className="enquiry-form" onSubmit={submit}>
              {hasUpi&&hasBank?<label>{t("How did you pay?","पैसे कैसे भेजे?")}<select value={method} onChange={e=>setMethod(e.target.value==="bank"?"bank":"upi")}><option value="upi">UPI</option><option value="bank">{t("Bank transfer","बैंक ट्रांसफ़र")}</option></select></label>:<p>{t("Paid through: ","पेमेंट का तरीका: ")}{method==="upi"?"UPI":t("Bank transfer","बैंक ट्रांसफ़र")}</p>}
              <label>{t("Transaction number (UTR)","ट्रांज़ैक्शन नंबर (UTR)")}<input required value={reference} maxLength={40} aria-describedby={"proof-reference-"+id} onChange={e=>setReference(e.target.value)}/><small id={"proof-reference-"+id}>{t("Use 6–40 letters or numbers. Hyphens are OK.","6–40 अक्षर या अंक डालें। हाइफ़न (-) डाल सकते हैं।")}</small></label>
              <label>{t("Payment screenshot","पेमेंट का स्क्रीनशॉट")}<input required type="file" accept={paymentScreenshotTypes.join(",")} onChange={e=>setFile(e.target.files?.[0]??null)}/><small>{t("JPG, PNG or WebP, up to 10 MB. Only Golden Films can see the proof. Hide your PIN, OTP and other private details.","JPG, PNG या WebP, 10 MB तक। सबूत सिर्फ़ Golden Films देखेगा। PIN, OTP और दूसरी निजी जानकारी छिपाएँ।")}</small></label>
              {invalidFile&&<p role="alert">{t("Choose a JPG, PNG or WebP up to 10 MB.","10 MB तक की JPG, PNG या WebP फ़ाइल चुनें।")}</p>}
              {error==="prepare"&&<p role="alert">{t("Could not make a readable upload. Crop the screenshot to the transaction and try again.","स्क्रीनशॉट तैयार नहीं हुआ। सिर्फ़ ट्रांज़ैक्शन वाला हिस्सा काटकर फिर कोशिश करें।")}</p>}
              {error==="send"&&<p role="alert">{t("Could not send proof. Refresh and check the status before trying again.","सबूत नहीं भेज पाए। फिर भेजने से पहले रिफ्रेश करके स्थिति देखें।")}</p>}
              <button className="button button-gold" disabled={busy||invalidFile||!validReference}>{busy?t("Sending…","भेज रहे हैं…"):t("Send payment proof","पेमेंट का सबूत भेजें")}</button>
            </form>
          </>}
      </>}
      {phase==="ready"&&<button type="button" className="button button-outline" disabled={busy} onClick={refresh}>{t("Refresh payment status","पेमेंट की स्थिति फिर देखें")}</button>}
    </div>}
  </details>;
}

export function AdminBookingPayment({id,bookingStatus,language,onVerified}:PaymentProps&{onVerified:()=>Promise<void>}){
  const hi=language==="hi",t=(en:string,hindi:string)=>hi?hindi:en;
  const [open,setOpen]=useState(false);
  const {endpoint,data,phase,refresh}=usePayment(id,"admin",open);
  const [total,setTotal]=useState(""),[advance,setAdvance]=useState("");
  const [useUpi,setUseUpi]=useState(true),[useBank,setUseBank]=useState(false);
  const [payeeName,setPayeeName]=useState(""),[upiId,setUpiId]=useState("");
  const [bankName,setBankName]=useState(""),[accountNumber,setAccountNumber]=useState(""),[ifsc,setIfsc]=useState("");
  const [qrBusy,setQrBusy]=useState(false),[qrNote,setQrNote]=useState<""|"read"|"failed">("");
  const [settingsOpen,setSettingsOpen]=useState(true);
  const [profileState,setProfileState]=useState<"loading"|"ready"|"error">("loading");
  const [profile,setProfile]=useState<Destinations|null>(null);
  const [savingProfile,setSavingProfile]=useState(false);
  const [profileNotice,setProfileNotice]=useState<""|"saved"|"invalid"|"error">("");
  const touchedProfile=useRef(false);
  const profileRevision=useRef(0);
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const [checkedRevision,setCheckedRevision]=useState("");
  const [proof,setProof]=useState<{image:Blob;revision:string}|null>(null);
  const [proofPreview,setProofPreview]=useState<{url:string;revision:string}|null>(null);
  const payment=data?.payment;
  const showingQuote=open&&phase==="ready"&&!payment&&bookingStatus==="pending";
  const applyProfile=(saved:Destinations)=>{
    setPayeeName(saved.payeeName??"");setUpiId(saved.upiId??"");
    setBankName(saved.bankName??"");setAccountNumber(saved.accountNumber??"");setIfsc(saved.ifsc??"");
    setUseUpi(!!saved.upiId);setUseBank(!!saved.accountNumber);
  };
  useEffect(()=>{
    if(!showingQuote)return;
    const controller=new AbortController();
    const startedAtRevision=profileRevision.current;
    setProfileState("loading");
    fetch(paymentProfilePath,{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async response=>{if(!response.ok)throw new Error();return await response.json() as {destinations:Destinations|null};})
      .then(({destinations})=>{
        if(controller.signal.aborted||startedAtRevision!==profileRevision.current)return;
        setProfile(destinations);setProfileState("ready");
        if(destinations&&!touchedProfile.current){applyProfile(destinations);setSettingsOpen(false);}
      })
      .catch(()=>{if(!controller.signal.aborted&&startedAtRevision===profileRevision.current)setProfileState("error");});
    return ()=>controller.abort();
  },[showingQuote]);
  const revision=payment?.revision??"";
  const proofUrl=revision&&proofPreview?.revision===revision?proofPreview.url:"";
  const checked=!!revision&&checkedRevision===revision;
  useEffect(()=>{
    if(!open||!proof||proof.revision!==revision)return;
    const url=URL.createObjectURL(proof.image);
    setProofPreview({url,revision});
    return ()=>{URL.revokeObjectURL(url);};
  },[proof,open,revision]);
  const clearProof=()=>{setProof(null);setProofPreview(null);setCheckedRevision("");};
  const write=async(action:"quote"|"verify"|"reopen",quoteData?:Quote)=>{
    if(busy||savingProfile||(action!=="quote"&&!revision)||(action==="verify"&&!checked))return;
    setBusy(true);setNotice("");
    try{
      const response=await fetch(endpoint+"/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",
        ...(quoteData===undefined?{headers:{"X-Payment-Revision":revision}}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(quoteData)})});
      if(!response.ok){
        const result=await response.json().catch(()=>null) as {error?:string}|null;
        clearProof();refresh();
        if(result?.error==="payment_proof_storage_full"){
          setNotice(t("No private space for another payment proof. No advance was requested.","पेमेंट के नए सबूत के लिए निजी जगह नहीं बची है। एडवांस नहीं माँगा गया।"));return;
        }
        throw new Error();
      }
      if(action==="quote"){setTotal("");setAdvance("");setPayeeName("");setUpiId("");setBankName("");setAccountNumber("");setIfsc("");}
      clearProof();refresh();
      if(action==="verify")await onVerified();
      else if(action==="reopen")setNotice(t("Customer can now submit proof again.","ग्राहक अब सबूत दोबारा भेज सकता है।"));
      else setNotice(t("Advance amount shared with the customer.","ग्राहक को एडवांस की रकम बता दी गई।"));
    }catch{setNotice(t("Update not verified. Refresh the booking before retrying.","अपडेट की पुष्टि नहीं हुई। दोबारा कोशिश से पहले बुकिंग रिफ्रेश करें।"));}finally{setBusy(false);}
  };
  const quote=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    const parsePaise=(value:string)=>{
      const parts=/^([\d,]+)(?:\.(\d{1,2}))?$/.exec(value.trim());
      if(!parts||!/^\d+$|^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/.test(parts[1]))return 0;
      return Number(parts[1].replaceAll(",",""))*100+Number((parts[2]??"").padEnd(2,"0"));
    };
    const paise=parsePaise(total), depositPaise=parsePaise(advance);
    if(!Number.isSafeInteger(paise)||paise<1||paise>1_000_000_000){
      setNotice(t("Enter a total from ₹0.01 to ₹1,00,00,000, with up to two digits after the decimal.","कुल कीमत ₹0.01 से ₹1,00,00,000 तक डालें। दशमलव के बाद दो से ज़्यादा अंक न हों।"));return;
    }
    if(!Number.isSafeInteger(depositPaise)||depositPaise<1||depositPaise>paise){
      setNotice(t("Enter an advance greater than ₹0 and no more than the total price.","एडवांस ₹0 से ज़्यादा और कुल कीमत से ज़्यादा नहीं होना चाहिए।"));return;
    }
    const destinations=getDestinations();
    if(!destinations){
      setSettingsOpen(true);setNotice(t("Check the recipient name and chosen payment details.","पैसे पाने वाले का नाम और चुने गए पेमेंट की जानकारी जाँचें।"));return;
    }
    const due=currency(depositPaise,language);
    if(!window.confirm(t(
      "Share "+due+" as the advance? The amount and payment details cannot change after you send this.",
      "एडवांस "+due+" भेजें? भेजने के बाद रकम और पेमेंट की जानकारी नहीं बदल पाएँगे।"
    )))return;
    void write("quote",{totalPaise:paise,depositPaise,destinations});
  };
  const getDestinations=():Destinations|null=>{
    const name=payeeName.trim(),upi=upiId.trim().toLowerCase(),bank=bankName.trim(),account=accountNumber.trim(),bankCode=ifsc.trim().toUpperCase();
    if(!name||/[\x00-\x1f\x7f]/.test(name)||(!useUpi&&!useBank)||(useUpi&&!validPaymentUpiId(upi))||(useBank&&(!bank||/[\x00-\x1f\x7f]/.test(bank)||!/^\d{6,22}$/.test(account)||!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankCode))))return null;
    return {payeeName:name,...(useUpi?{upiId:upi}:{}),...(useBank?{bankName:bank,accountNumber:account,ifsc:bankCode}:{})};
  };
  const currentDestinations=getDestinations();
  const sameProfile=!!profile&&!!currentDestinations&&(["payeeName","upiId","bankName","accountNumber","ifsc"] as const).every(key=>profile[key]===currentDestinations[key]);
  const saveProfile=async()=>{
    if(savingProfile||busy||qrBusy)return;
    if(!currentDestinations){setSettingsOpen(true);setProfileNotice("invalid");return;}
    touchedProfile.current=true;
    profileRevision.current++;
    setSavingProfile(true);setProfileNotice("");
    try{
      const response=await fetch(paymentProfilePath,{method:"PUT",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({destinations:currentDestinations})});
      const result=await response.json() as {destinations?:Destinations};
      if(!response.ok||!result.destinations)throw new Error();
      setProfile(result.destinations);setProfileState("ready");applyProfile(result.destinations);
      setProfileNotice("saved");setSettingsOpen(false);
    }catch{setProfileState("error");setProfileNotice("error");}finally{setSavingProfile(false);}
  };
  const importUpiQr=async(file:File)=>{
    if(qrBusy)return;
    setQrBusy(true);setQrNote("");
    try{
      const scanned=await readUpiIdFromPhoto(file);
      if(!scanned){setQrNote("failed");return;}
      setUpiId(scanned.upiId);
      if(scanned.payeeName)setPayeeName(current=>current||scanned.payeeName||"");
      setQrNote("read");
    }catch{setQrNote("failed");}finally{setQrBusy(false);}
  };
  const viewProof=async()=>{
    if(busy||!revision)return;
    setBusy(true);setNotice("");
    try{
      const response=await fetch(endpoint+"/proof",{credentials:"same-origin",cache:"no-store",headers:{"X-Payment-Revision":revision}});
      if(response.status===409){clearProof();refresh();}
      if(!response.ok||!paymentScreenshotTypes.includes(response.headers.get("Content-Type")?.split(";")[0]??""))throw new Error();
      const image=await response.blob();
      if(!image.size||image.size>maxProofBytes)throw new Error();
      setProof({image,revision});
    }catch{setNotice(t("Could not open the private screenshot.","निजी स्क्रीनशॉट नहीं खुला।"));}finally{setBusy(false);}
  };
  return <details className="booking-payment" style={paymentPanel} onToggle={e=>{const next=e.currentTarget.open;setOpen(next);if(!next)clearProof();}}>
    <summary style={paymentSummary}>{t("Manage advance","एडवांस तय करें")}</summary>
    {open&&<div style={paymentStack}>
      {phase==="loading"?<p role="status">{t("Loading payment…","पेमेंट लोड हो रहा है…")}</p>:phase==="error"?
        <button type="button" className="button button-outline" onClick={refresh}>{t("Try again","फिर कोशिश करें")}</button>:<>
        {payment&&<Money payment={payment} language={language}/>}
        {payment&&data?.destinations&&<p>
          <strong>{t("Recipient shared with this customer","इस ग्राहक को भेजी गई पेमेंट जानकारी")}</strong><br/>
          {data.destinations.payeeName}
          {data.destinations.upiId&&<><br/>UPI: {data.destinations.upiId}</>}
          {data.destinations.accountNumber&&<><br/>{data.destinations.bankName} · {data.destinations.accountNumber}<br/>IFSC: {data.destinations.ifsc}</>}
        </p>}
        {payment?.status==="verified"?<p><strong>{t("Payment verified","पेमेंट की जाँच हो गई")}</strong></p>:bookingStatus!=="pending"?<p>{t("No advance action for this booking.","इस बुकिंग में एडवांस का कोई काम नहीं है।")}</p>:
          payment?.status==="proof_submitted"?<>
            <p><strong>{t("Payment proof received","पेमेंट का सबूत मिला")}</strong><br/>{payment.method==="upi"?"UPI":t("Bank transfer","बैंक ट्रांसफ़र")} · {payment.reference}</p>
            {!proofUrl?<button type="button" className="button button-outline" disabled={busy||!revision} onClick={viewProof}>{t("View private screenshot","निजी स्क्रीनशॉट देखें")}</button>:<>
              <img className="booking-payment-proof" style={paymentImage} src={proofUrl} alt={t("Private customer payment screenshot","ग्राहक का निजी पेमेंट स्क्रीनशॉट")}/>
              <button type="button" className="button button-outline" onClick={clearProof}>{t("Hide screenshot","स्क्रीनशॉट बंद करें")}</button>
            </>}
            <p>{t("Check your bank or UPI account. A screenshot alone does not prove payment.","अपने बैंक या UPI खाते में पैसे देखें। सिर्फ़ स्क्रीनशॉट देखकर पुष्टि न करें।")}</p>
            <label className="admin-check-row"><input type="checkbox" checked={checked} disabled={busy||!revision} onChange={e=>setCheckedRevision(e.target.checked?revision:"")}/><span>{t("I checked the account and received the exact advance.","मैंने खाते में एडवांस की पूरी रकम देख ली है।")}</span></label>
            <div className="filter-row">
              <button type="button" className="button button-gold" disabled={!checked||busy} onClick={()=>void write("verify")}>{t("Verify & Confirm","जाँचें और बुकिंग पक्की करें")}</button>
              <button type="button" className="button button-outline" disabled={busy||!revision} onClick={()=>{if(window.confirm(t("Ask the customer for a new screenshot? Do not ask them to pay again.","ग्राहक से नया स्क्रीनशॉट माँगें? दोबारा पैसे भेजने को न कहें।")))void write("reopen");}}>{t("Ask for new proof","नया सबूत माँगें")}</button>
            </div>
          </>:payment?<p>{t("Waiting for customer payment proof.","ग्राहक के पेमेंट सबूत का इंतज़ार है।")}</p>:<form className="enquiry-form" onSubmit={quote}>
            <label>{t("Total price (₹)","कुल कीमत (₹)")}<input required inputMode="decimal" value={total} onChange={e=>setTotal(e.target.value)} maxLength={16} placeholder="10000"/></label>
            <label>{t("Advance amount (₹)","एडवांस की रकम (₹)")}<input required inputMode="decimal" value={advance} onChange={e=>setAdvance(e.target.value)} maxLength={16} placeholder="2000"/></label>
            <details open={settingsOpen} onToggle={e=>setSettingsOpen(e.currentTarget.open)}>
              <summary style={paymentSummary}>{sameProfile?t("Saved payment details","सेव की हुई पेमेंट जानकारी"):t("Payment details","पेमेंट की जानकारी")}</summary>
              <fieldset disabled={savingProfile||busy} onChangeCapture={()=>{touchedProfile.current=true;setProfileNotice("");}} style={{minInlineSize:0,border:0,padding:0,margin:0,display:"grid",gap:10}}>
            <label>{t("Recipient name","पैसे पाने वाले का नाम")}<input required={settingsOpen} value={payeeName} maxLength={100} onChange={e=>setPayeeName(e.target.value)}/></label>
            <fieldset style={{minInlineSize:0}}><legend>{t("Ways to pay","पेमेंट के तरीके")}</legend>
              <label className="admin-check-row"><input type="checkbox" checked={useUpi} onChange={e=>setUseUpi(e.target.checked)}/> UPI</label>
              <label className="admin-check-row"><input type="checkbox" checked={useBank} onChange={e=>setUseBank(e.target.checked)}/> {t("Bank transfer","बैंक ट्रांसफ़र")}</label>
            </fieldset>
            {useUpi&&<>
              <label>{t("UPI ID","UPI ID")}<input required={settingsOpen} value={upiId} maxLength={185} autoCapitalize="none" spellCheck={false} onChange={e=>setUpiId(e.target.value)}/></label>
              <label>{t("Read UPI ID from a QR photo (optional)","QR फ़ोटो से UPI ID लें (ज़रूरी नहीं)")}<input type="file" accept={paymentScreenshotTypes.join(",")} disabled={qrBusy||busy} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void importUpiQr(file);}}/></label>
              {qrBusy&&<small role="status">{t("Reading QR…","QR पढ़ रहे हैं…")}</small>}
              {qrNote&&<small role="status">{qrNote==="read"?t("Check the UPI ID and recipient name before sending.","भेजने से पहले UPI ID और नाम जाँचें।"):t("Could not read a UPI QR. Enter the UPI ID yourself.","यह UPI QR नहीं पढ़ा गया। UPI ID खुद लिखें।")}</small>}
            </>}
            {useBank&&<>
              <label>{t("Bank name","बैंक का नाम")}<input required={settingsOpen} value={bankName} maxLength={100} onChange={e=>setBankName(e.target.value)}/></label>
              <label>{t("Account number","खाता नंबर")}<input required={settingsOpen} inputMode="numeric" value={accountNumber} maxLength={22} onChange={e=>setAccountNumber(e.target.value)}/></label>
              <label>IFSC<input required={settingsOpen} autoCapitalize="characters" value={ifsc} maxLength={11} onChange={e=>setIfsc(e.target.value)}/></label>
            </>}
                <small>{t("Save to reuse on future bookings, or leave unsaved to use these details just once. A QR photo stays on this device; only the UPI ID is saved.","आगे की बुकिंग में इस्तेमाल करने के लिए सेव करें। सिर्फ़ इस बुकिंग के लिए सेव न करें। QR फ़ोटो यहीं रहती है, सिर्फ़ UPI ID सेव होती है।")}</small>
                <button type="button" className="button button-outline" disabled={busy||qrBusy||savingProfile||sameProfile} onClick={()=>void saveProfile()}>{savingProfile?t("Saving…","सेव हो रहा है…"):t("Save for future bookings","आगे की बुकिंग के लिए सेव करें")}</button>
                {profile&&!sameProfile&&<button type="button" className="button button-outline" onClick={()=>{applyProfile(profile);setProfileNotice("");setSettingsOpen(false);}}>{t("Use saved details instead","सेव की हुई जानकारी इस्तेमाल करें")}</button>}
              </fieldset>
            </details>
            {profileState==="loading"&&<small role="status">{t("Checking saved payment details…","सेव की हुई पेमेंट जानकारी देख रहे हैं…")}</small>}
            {profileState==="error"&&<small role="status">{t("Saved details could not load. You can enter them here.","सेव की हुई जानकारी नहीं मिली। यहाँ खुद भर सकते हैं।")}</small>}
            {sameProfile&&<small>{t("Using saved payment details. Enter total price and advance amount, then send.","सेव की हुई पेमेंट जानकारी लगी है। कुल कीमत और एडवांस की रकम भरकर भेजें।")}</small>}
            {profileNotice&&<small role="status">{profileNotice==="saved"?t("Saved for future bookings.","आगे की बुकिंग के लिए सेव हो गया।"):profileNotice==="invalid"?t("Fill in the payment details before saving.","सेव करने से पहले पेमेंट की जानकारी भरें।"):t("Could not save payment details. No quote was sent.","पेमेंट जानकारी सेव नहीं हो पाई। ग्राहक को रकम नहीं भेजी गई।")}</small>}
            <small>{t("These details are shared only with this customer when you send the quote. The booking is not confirmed yet.","रकम भेजने पर यह जानकारी सिर्फ़ इस ग्राहक को दिखेगी। बुकिंग अभी पक्की नहीं होगी।")}</small>
            <button className="button button-gold" disabled={busy||qrBusy||savingProfile}>{t("Share advance amount","एडवांस की रकम भेजें")}</button>
          </form>}
      </>}
      {phase==="ready"&&payment?.status!=="verified"&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>{clearProof();refresh();}}>{t("Refresh payment status","पेमेंट की स्थिति फिर देखें")}</button>}
      {notice&&<p role="status">{notice}</p>}
    </div>}
  </details>;
}
