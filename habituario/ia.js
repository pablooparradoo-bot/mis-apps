/* Mi Habituario · trabajador de IA local: voz natural (Kokoro) y búsqueda por significado (e5).
   Todo se ejecuta en el propio dispositivo; los modelos se descargan una vez y quedan guardados. */
import {env,AutoTokenizer,StyleTextToSpeech2Model,Tensor,pipeline} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
env.allowLocalModels=false;env.useBrowserCache=true;
/* Español → fonemas IPA al estilo de eSpeak-NG (lo que espera la voz Kokoro). Castellano peninsular. */
const ESG2P=(()=>{
const U=["","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez","once","doce","trece","catorce","quince","dieciséis","diecisiete","dieciocho","diecinueve","veinte","veintiuno","veintidós","veintitrés","veinticuatro","veinticinco","veintiséis","veintisiete","veintiocho","veintinueve"];
const D=["","","","treinta","cuarenta","cincuenta","sesenta","setenta","ochenta","noventa"];
const C=["","ciento","doscientos","trescientos","cuatrocientos","quinientos","seiscientos","setecientos","ochocientos","novecientos"];
function n999(n){if(n===0)return"";if(n===100)return"cien";const c=Math.floor(n/100),r=n%100;let s=C[c];if(r){s+=(s?" ":"")+(r<30?U[r]:D[Math.floor(r/10)]+(r%10?" y "+U[r%10]:""))}return s}
function num(n){if(n===0)return"cero";if(n<0)return"menos "+num(-n);const out=[];const mm=Math.floor(n/1e6),th=Math.floor(n/1000)%1000,r=n%1000;
  if(mm)out.push(mm===1?"un millón":n999(mm).replace(/uno$/,"ún")+" millones");if(th)out.push(th===1?"mil":n999(th).replace(/uno$/,"ún")+" mil");if(r)out.push(n999(r));return out.join(" ")}
function numbers(t){
  t=t.replace(/(\d+)\s*%/g,"$1 por ciento").replace(/(\d+)\s*€/g,"$1 euros").replace(/€\s*(\d+)/g,"$1 euros");
  t=t.replace(/(\d+)\.(\d{3})(?!\d)/g,"$1$2");
  t=t.replace(/(\d+)[,.](\d+)/g,(m,a,b)=>num(+a)+" coma "+(b.length<3&&b[0]!=="0"?num(+b):b.split("").map(x=>num(+x)).join(" ")));
  t=t.replace(/(\d+)\s*(?:\.º|º|\.ª|ª)/g,(m,a)=>(["","primero","segundo","tercero","cuarto","quinto","sexto","séptimo","octavo","noveno","décimo"][+a]||num(+a)));
  return t.replace(/\d+/g,m=>m.length>9?m.split("").map(x=>num(+x)).join(" "):num(+m))}
const ABBR=[[/\bp\.\s?ej\./gi,"por ejemplo"],[/\betc\./gi,"etcétera"],[/\bpág\./gi,"página"],[/\bpp?\.\s(?=\d)/g,"página "],[/\bnº\b|\bn\.º/gi,"número"],[/\bart\.\s/gi,"artículo "],[/\bRD\b/g,"real decreto"],[/\bUD\b/g,"unidad didáctica"],[/\bUDs\b/g,"unidades didácticas"],[/\bTFM\b/g,"te efe eme"],[/\bPIB\b/g,"pib"],[/\bIPC\b/g,"i pe ce"],[/\bIVA\b/g,"iba"],[/\bLOMLOE\b/g,"lomloe"],[/\bESO\b/g,"eso"],[/\bFP\b/g,"efe pe"],[/\bUE\b/g,"unión europea"],[/\bBCE\b/g,"be ce e"],[/&/g," y "],[/\+/g," más "],[/=/g," igual a "],[/\bvs\.?\b/gi,"frente a"]];
const UNST=new Set("el la los las lo le les de del a al en y e o u que se por con sin mi tu su sus mis tus me te nos os ni si cuando donde como pero sino porque mas para entre sobre hasta desde hacia tras nuestro nuestra nuestros nuestras vuestro vuestra ante bajo".split(" "));
const STRONG="aeoáéíóú",ACC={"á":"a","é":"e","í":"i","ó":"o","ú":"u","ü":"u"};
const V=c=>"aeiouáéíóúü".includes(c);
// letras → segmentos (sin acentos), marcando la vocal tónica
function segs(w){
  const s=[];const L=w.length;const at=i=>w[i]||"";
  for(let i=0;i<L;i++){const c=w[i],n=at(i+1),n2=at(i+2);
    if(V(c)){s.push({v:ACC[c]||c,acc:"áéíóú".includes(c),raw:c});continue}
    switch(c){
      case"b":case"v":s.push({c:"B"});break;
      case"c":if(n==="h"){s.push({c:"tʃ"});i++}else if("eiéí".includes(n))s.push({c:"θ"});else s.push({c:"k"});break;
      case"d":s.push({c:"D"});break;
      case"f":s.push({c:"f"});break;
      case"g":if("eiéí".includes(n))s.push({c:"x"});else if(n==="u"&&"eiéí".includes(n2)){s.push({c:"G"});i++}else if(n==="ü"){s.push({c:"G"})}else s.push({c:"G"});break;
      case"h":break;
      case"j":s.push({c:"x"});break;
      case"k":s.push({c:"k"});break;
      case"l":if(n==="l"){s.push({c:"ʎ"});i++}else s.push({c:"l"});break;
      case"m":s.push({c:"m"});break;
      case"n":s.push({c:"n"});break;
      case"ñ":s.push({c:"ɲ"});break;
      case"p":s.push({c:"p"});break;
      case"q":s.push({c:"k"});if(n==="u")i++;break;
      case"r":if(n==="r"){s.push({c:"r"});i++}else if(i===0||"lns".includes(at(i-1)))s.push({c:"r"});else s.push({c:"ɾ"});break;
      case"s":s.push({c:"s"});break;
      case"t":s.push({c:"t"});break;
      case"w":s.push({c:"w"});break;
      case"x":if(i===0)s.push({c:"s"});else{s.push({c:"k"});s.push({c:"s"})}break;
      case"y":if(i===L-1&&at(i-1)==="u")s.push({c:"j"});else if(i===L-1||(!V(n)))s.push({v:"i",y:true,raw:"y"});else s.push({c:"ʝ"});break;
      case"z":s.push({c:"θ"});break;
      default:if(/[a-zà-ÿ]/.test(c))s.push({c})
    }}
  return s}
// sílabas: núcleos vocálicos con diptongos
function syllabify(s){
  // agrupa vocales contiguas en núcleos: i/u átonas junto a otra vocal forman diptongo
  const nuc=[];for(let i=0;i<s.length;i++){if(s[i].v){const g=[i];while(i+1<s.length&&s[i+1].v){const a=s[i],b=s[i+1];const weak=x=>(x.v==="i"||x.v==="u")&&!x.acc;
        const cl=a.v==="i"&&!a.acc&&i>=2&&(s[i-1].c==="ɾ"||s[i-1].c==="l")&&s[i-2]&&s[i-2].c&&!"lmnɾrs".includes(s[i-2].c);
        if(weak(a)||weak(b)){if(cl)a.keepI=true;g.push(i+1);i++}else break}nuc.push(g)}}
  return nuc}
function stressIdx(w,s,nuc){
  for(let k=0;k<nuc.length;k++)if(nuc[k].some(i=>s[i].acc))return k;
  const n=nuc.length;if(n<=1)return n-1;const last=w[w.length-1];
  return /[aeiouns]$/.test(last)&&!(last==="y")?n-2:n-1}
function word(w,prev,fin,next){
  w=w.toLowerCase();
  if(/^[bcdfghjklmnpqrstvwxz]$/.test(w))w={b:"be",c:"ce",d:"de",f:"efe",g:"ge",h:"hache",j:"jota",k:"ka",l:"ele",m:"eme",n:"ene",p:"pe",q:"cu",r:"erre",s:"ese",t:"te",v:"uve",w:"uve doble",x:"equis",z:"zeta"}[w];
  if(w.includes(" "))return w.split(" ").map(x=>word(x,prev)).join(" ");
  const s=segs(w);if(!s.length)return"";const lst=s[s.length-1];if(lst.c==="D"&&(fin||/^d/.test(next||"")))lst.fin=true;if(lst.c==="n"&&/^[bvpm]/.test(next||""))lst.labNext=true;const nuc=syllabify(s);const unst=UNST.has(w)||(w==="y"||w==="e"||w==="o"||w==="u");
  const st=unst?-1:stressIdx(w,s,nuc);
  let out="";let pc=prev;// pc: anterior fonema para alófonos
  const nucOf=new Map();nuc.forEach((g,k)=>g.forEach(i=>nucOf.set(i,k)));
  for(let i=0;i<s.length;i++){const x=s[i];
    if(x.v){const k=nucOf.get(i);const g=nuc[k];const pos=g.indexOf(i);
      let ph=x.v;
      if(g.length>1){// diptongos / triptongos
        const strongIdx=g.findIndex(j=>!((s[j].v==="i"||s[j].v==="u")&&!s[j].acc));
        const si=strongIdx<0?g.length-1:strongIdx; // ui/iu: el segundo es el núcleo
        if(pos<si)ph=x.keepI?"i":x.v==="i"?"j":x.v==="u"?"w":x.v;
        else if(pos>si)ph=x.v==="i"?"ɪ":x.v==="u"?"ʊ":x.v;
        if(pos===si&&k===st)ph="ˈ"+ph;
      }else if(k===st)ph="ˈ"+ph;
      if(x.y&&g.length>1&&pos>0)ph=pos===g.length-1&&g.length>1&&s[g[0]].v==="u"?"j":ph; // muy → muj
      out+=ph;pc=ph.replace("ˈ","");continue}
    let c=x.c;const pause=pc==="#";const nas=pc==="m"||pc==="n";
    if(c==="B")c=pause||nas?"b":"β";
    else if(c==="D")c=pause||nas?"d":(i===s.length-1&&x.fin?"d":"ð");
    else if(c==="G")c=pause||nas||(s[i+1]&&(s[i+1].c==="n"||s[i+1].c==="m"))?"ɡ":"ɣ";
    else if(c==="n"&&s[i+1]&&(s[i+1].c==="B"||s[i+1].c==="p"||s[i+1].c==="m"))c="m";else if(c==="n"&&s[i+1]&&(s[i+1].c==="G"||s[i+1].c==="x"))c="ŋ";
    out+=c;pc=c}
  return out.replace(/ʊj$/,"uj")}
function clean(t){t=String(t||"");t=t.replace(/\$[^$]*\$/g," fórmula ").replace(/\\\(.*?\\\)|\\\[.*?\\\]/g," fórmula ").replace(/[*_#`>|~^]/g," ").replace(/https?:\/\/\S+/g," enlace ");
  for(const[a,b]of ABBR)t=t.replace(a,b);t=numbers(t);return t.replace(/\s+/g," ").trim()}
function phonemize(text){
  const t=clean(text);const parts=t.split(/([;:,.!?¡¿—…"«»“”()\[\]\n]+)/);let out="",prev="#";
  for(const p of parts){if(!p)continue;if(/^[;:,.!?¡¿—…"«»“”()\[\]\n]+$/.test(p)){const q=p.replace(/[¡¿«»“”"()\[\]\n]/g,"").replace(/…/g,"...");out=out.trimEnd()+(q?q+" ":" ");prev="#";continue}
    const ws=p.toLowerCase().split(/[^a-záéíóúüñ0-9]+/).filter(Boolean);
    const ph=[];for(let k=0;k<ws.length;k++){const w=ws[k];const r=word(w,prev,k===ws.length-1,ws[k+1]);if(r){ph.push(r);prev=r.replace(/[ˈ]/g,"").slice(-1)}}
    out+=ph.join(" ")+" "}
  return out.replace(/\s+([;:,.!?])/g,"$1").replace(/\s+/g," ").trim()}
return {phonemize,clean,word,num};
})();


const KID="onnx-community/Kokoro-82M-v1.0-ONNX",EID="Xenova/multilingual-e5-small";
let tok=null,tts=null,ttsP=null,emb=null,embP=null;const VO={};
const prog=kind=>p=>{if(p&&p.status==="progress"&&p.total>2e6)postMessage({ev:"prog",kind,loaded:p.loaded,total:p.total})};
function loadTTS(){return ttsP||(ttsP=(async()=>{tok=await AutoTokenizer.from_pretrained(KID);tts=await StyleTextToSpeech2Model.from_pretrained(KID,{dtype:"q8",device:"wasm",progress_callback:prog("tts")});postMessage({ev:"ready",kind:"tts"})})().catch(e=>{ttsP=null;throw e}))}
function loadEmb(){return embP||(embP=(async()=>{emb=await pipeline("feature-extraction",EID,{dtype:"q8",device:"wasm",progress_callback:prog("emb")});postMessage({ev:"ready",kind:"emb"})})().catch(e=>{embP=null;throw e}))}
async function voice(v){if(VO[v])return VO[v];const url=`https://huggingface.co/${KID}/resolve/main/voices/${v}.bin`;let c=null,r=null;
  try{c=await caches.open("habituario-voces");r=await c.match(url)}catch(e){}
  if(!r){r=await fetch(url);if(!r.ok)throw new Error("No se pudo descargar la voz ("+r.status+")");if(c)try{await c.put(url,r.clone())}catch(e){}}
  return VO[v]=new Float32Array(await r.arrayBuffer())}
function chunks(t){const out=[];const parts=String(t).replace(/\s+/g," ").trim().match(/[^.!?;:…]+[.!?;:…]*\s*/g)||[];let cur="";
  for(const p of parts){if((cur+p).length>220&&cur){out.push(cur.trim());cur=""}if(p.length>220){p.split(/,\s*/).forEach(x=>{if((cur+x).length>220&&cur){out.push(cur.trim());cur=""}cur+=x+", "})}else cur+=p}
  if(cur.trim()){let x=cur.trim().replace(/,$/,"");if(!/[.!?;:…]$/.test(x))x+=".";out.push(x)}return out}
async function synth(text,v,speed){await loadTTS();const vb=await voice(v);const outs=[];let n=0;
  for(const c of chunks(text)){const ph=ESG2P.phonemize(c);if(!ph.replace(/[^a-zɾθʎɲʝβðɣ]/g,""))continue;
    const {input_ids}=tok(ph,{truncation:true});const L=input_ids.dims.at(-1);const off=256*Math.min(Math.max(L-2,0),509);
    const {waveform}=await tts({input_ids,style:new Tensor("float32",vb.slice(off,off+256),[1,256]),speed:new Tensor("float32",[speed||1],[1])});
    const d=waveform.data;outs.push(d);n+=d.length;const gap=new Float32Array(Math.round(24000*.18));outs.push(gap);n+=gap.length}
  const a=new Float32Array(n);let o=0;for(const x of outs){a.set(x,o);o+=x.length}return a}
async function embed(texts,kind){await loadEmb();const pre=kind==="query"?"query: ":"passage: ";const out=[];
  for(let i=0;i<texts.length;i+=16){const r=await emb(texts.slice(i,i+16).map(t=>pre+String(t).slice(0,600)),{pooling:"mean",normalize:true});const dim=r.dims.at(-1);
    for(let j=0;j<r.dims[0];j++)out.push(r.data.slice(j*dim,(j+1)*dim));if(texts.length>16)postMessage({ev:"embprog",done:Math.min(i+16,texts.length),total:texts.length})}
  return out}
self.onmessage=async e=>{const {id,op}=e.data;try{
  if(op==="load-tts"){await loadTTS();postMessage({id,ok:true});return}
  if(op==="load-emb"){await loadEmb();postMessage({id,ok:true});return}
  if(op==="tts"){const a=await synth(e.data.text,e.data.voice||"ef_dora",e.data.speed);postMessage({id,ok:true,audio:a},[a.buffer]);return}
  if(op==="phon"){postMessage({id,ok:true,ph:ESG2P.phonemize(e.data.text)});return}
  if(op==="embed"){const v=await embed(e.data.texts,e.data.kind);postMessage({id,ok:true,vecs:v},v.map(x=>x.buffer));return}
  throw new Error("op desconocida")}catch(err){postMessage({id,ok:false,err:String(err&&err.message||err)})}};
