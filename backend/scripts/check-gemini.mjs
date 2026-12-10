import fs from 'node:fs';
const settings=Object.fromEntries(fs.readFileSync(new URL('../.env.ai',import.meta.url),'utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>{const at=l.indexOf('=');return [l.slice(0,at).trim(),l.slice(at+1).trim().replace(/^["']|["']$/g,'')]}));
const model=process.argv[2]||settings.GEMINI_MODEL;
if(!/^gemini-[a-zA-Z0-9._-]+$/.test(model)||!settings.GEMINI_API_KEY)throw Error('Thiếu cấu hình Gemini');
try {
 const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':settings.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:'Trả lời đúng một từ: Xin chào'}]}],generationConfig:{maxOutputTokens:128}}),signal:AbortSignal.timeout(30000)});
 const raw=await r.text();let data;try{data=JSON.parse(raw)}catch{data={}}
 console.log(JSON.stringify({model,http:r.status,errorCode:data.error?.code,errorStatus:data.error?.status,message:data.error?.message?.replaceAll(settings.GEMINI_API_KEY,'[hidden]').slice(0,600),finishReason:data.candidates?.[0]?.finishReason,responseLength:data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('').length}));
}catch(e){console.log(JSON.stringify({model,error:e.name,reason:'Không nhận được phản hồi trong thời gian cho phép'}));process.exitCode=1}
