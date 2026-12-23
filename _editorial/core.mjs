/* Pure deterministic build: no network or third-party packages. */
import { knowledgeExtras } from "./knowledge.mjs";
export function editorialBuild(inputs) {
  "use strict";
  const get=path=>{if(typeof inputs[path]!=="string")throw new Error("Missing source: "+path);return inputs[path]};
  const data=JSON.parse(get("_editorial/catalog.json"));
  const out={};
  const fail=msg=>{throw new Error(msg)};
  const esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const xml=x=>esc(x);
  const slug=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const unique=(arr,where)=>{if(new Set(arr).size!==arr.length)fail("Duplicate "+where)};
  const dateOK=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
  const nonempty=(x,where)=>{if(typeof x!=="string"||!x.trim())fail("Missing "+where)};
  const categories={engineering:"Engineering",internet:"Internet & society",ai:"AI"};
  if(data.version!==1)fail("Unknown catalog version");
  const site=data.site, base=site.base_url;
  if(!/^https:\/\/[^/?#]+\/(?:[a-zA-Z0-9-]+\/)*$/.test(base))fail("Invalid base URL");
  for(const key of ["title","description","author"])nonempty(site[key],key);
  const pubs=data.publications;
  if(!Array.isArray(pubs)||!pubs.length)fail("No publications");
  unique(pubs.map(p=>p.id),"IDs");unique(pubs.map(p=>p.path),"paths");
  const byId=new Map(pubs.map(p=>[p.id,p]));
  for(const [k,t] of Object.entries(data.topics)){
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(k))fail("Invalid topic slug "+k);
    nonempty(t.name,"topic name");nonempty(t.description,"topic description");
  }
  for(const p of pubs){
    if(!["signal","investigation"].includes(p.kind)||!new RegExp("^"+(p.kind==="signal"?"SIG":"INV")+"-\\d{3,}$").test(p.id))fail("Bad publication ID "+p.id);
    if(!new RegExp("^"+(p.kind==="signal"?"signals":"investigations")+"/"+p.id.split("-")[1]+"-[a-z0-9]+(?:-[a-z0-9]+)*/$").test(p.path))fail("Invalid publication path "+p.path);
    if(!/^_editorial\/content\/[a-z0-9-]+\.(md|html)$/.test(p.source))fail("Invalid source path "+p.source);
    get(p.source);
    for(const k of ["title","summary","status","archive_title","archive_label","date_context"])nonempty(p[k],p.id+" "+k);
    if(!dateOK(p.date)||!(p.category in categories))fail("Invalid date/category "+p.id);
    if(!Array.isArray(p.tags)||!p.tags.length)fail("Missing tags "+p.id);
    unique(p.tags,p.id+" tags");for(const t of p.tags)if(!(t in data.topics))fail("Unknown topic "+t);
    if(!Array.isArray(p.related))fail("Missing relations");
    unique(p.related.map(r=>r.id),p.id+" relations");
    for(const r of p.related){if(r.id===p.id||!byId.has(r.id))fail("Invalid relation "+r.id);nonempty(r.reason,"relation reason")}
    if(!Array.isArray(p.revisions)||!p.revisions.length)fail("No revision "+p.id);
    let prev=null;for(const r of p.revisions){if(!/^\d+\.\d+$/.test(r.version)||!dateOK(r.date)||r.date<p.date)fail("Invalid revision "+p.id);nonempty(r.note,"revision note");const [a,b]=r.version.split(".").map(Number);if(prev&&(r.date<prev.date||a<prev.a||(a===prev.a&&b<=prev.b)))fail("Revision order "+p.id);prev={a,b,date:r.date}}
    if(p.source.endsWith(".md")&&(!Array.isArray(p.sources)||!p.sources.length))fail("Markdown publication needs sources "+p.id);
    if(p.sources)for(const s of p.sources){if(!/^https:\/\/[^/\s]+(?:[/?#]|$)/.test(s.url)||/[\s"<>\\]/.test(s.url))fail("Bad source URL");nonempty(s.title,"source title");nonempty(s.note,"source note")}
    if(!p.card||!Array.isArray(p.card.lines)||p.card.lines.length!==2||p.card.lines.some(l=>!/^[A-Z0-9 /+.-]{1,14}$/.test(l))||!/^[A-Z0-9 /+.-]{1,45}$/.test(p.card.subtitle)||!["signal","border","engine"].includes(p.card.motif))fail("Invalid share card "+p.id);
    if(p.feature_template){if(!/^_editorial\/templates\/[a-z0-9-]+\.html$/.test(p.feature_template))fail("Invalid feature template");get(p.feature_template);if(!Array.isArray(p.sources)||!p.sources.length||!Array.isArray(p.feature_sources)||!p.feature_sources.length)fail("Missing featured primary sources "+p.id);for(const s of p.feature_sources)if(!Number.isInteger(s.number)||s.number<1||s.number>p.sources.length)fail("Invalid featured source "+p.id);if(p.feature_architecture_source!==undefined&&(!Number.isInteger(p.feature_architecture_source)||p.feature_architecture_source<1||p.feature_architecture_source>p.sources.length))fail("Invalid featured architecture source "+p.id)}
  }
  const sorted=[...pubs].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  const signals=sorted.filter(p=>p.kind==="signal"),investigations=sorted.filter(p=>p.kind==="investigation");
  const stamp=p=>p.revisions.at(-1);
  const dateLabel=(date,year=true)=>new Date(date+"T00:00:00Z").toISOString().slice(8,10)+" "+["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"][Number(date.slice(5,7))-1]+(year?" "+date.slice(0,4):"");
  const cardPath=p=>"assets/share/"+p.id.toLowerCase()+".png";
  const anchor=p=>(p.kind==="signal"?"signal-":"experiment-")+p.id.split("-")[1];
  function fill(template,values){const result=template.replace(/@@([A-Z_]+)@@/g,(_,k)=>{if(!(k in values))fail("Unresolved template token "+k);return values[k]});if(/@@[A-Z_]+@@/.test(result))fail("Nested unresolved token");return result}
  function put(path,body){if(path in out)fail("Output collision "+path);out[path]=typeof body==="string"?(body.endsWith("\n")?body:body+"\n"):body}
  function tags(p,prefix){return `<nav class="editorial-tags" aria-label="Publication topics">${p.tags.map(t=>`<a href="${prefix}topics/${t}/" rel="tag">${esc(data.topics[t].name)}</a>`).join("")}</nav>`}
  const link=(p,prefix)=>prefix+p.path;
  function related(p,prefix){if(!p.related.length)return "";return `<section class="editorial-related" aria-labelledby="connections-title"><h2 id="connections-title">Related publications</h2><ul>${p.related.map(r=>`<li><a href="${link(byId.get(r.id),prefix)}">${esc(r.id+" / "+byId.get(r.id).title)}</a><small>${esc(r.reason)}</small></li>`).join("")}</ul></section>`}
  function revisions(p){return `<section id="revisions" class="editorial-revisions" aria-labelledby="revision-title"><h2 id="revision-title">Revision history</h2><ol>${[...p.revisions].reverse().map(r=>`<li><strong>v${esc(r.version)}</strong> <time datetime="${r.date}">${dateLabel(r.date)}</time><p>${esc(r.note)}</p></li>`).join("")}</ol><p class="editorial-small">Revision history refers to this EXPLORE publication, not the version history of externally hosted research or software.</p></section>`}
  function meta(p,prefix){return `<div class="editorial-meta"><span>${esc(p.date_context)} <time datetime="${p.date}">${dateLabel(p.date)}</time></span><strong>${esc(p.status)}</strong><a href="#revisions">Revision v${esc(stamp(p).version)} ↗</a></div>${tags(p,prefix)}`}
  function share(p){const u=base+p.path;return `<nav class="editorial-share" aria-label="Share publication"><a class="btn" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(p.title+" | EXPLORE.")}&amp;url=${encodeURIComponent(u)}" target="_blank" rel="noopener noreferrer">Share on X ↗</a><a href="${esc(u)}">Permanent link</a><a href="../../feed.xml">RSS</a></nav>`}
  function head(p){const title=p.title+" | EXPLORE.",url=base+p.path,desc=p.summary,image=base+cardPath(p),alt="EXPLORE. / "+p.id+" / "+p.card.lines.join(" ")+" / "+p.card.subtitle;const m=(prop,v)=>`<meta ${prop.startsWith("og:")||prop.startsWith("article:")?"property":"name"}="${prop}" content="${esc(v)}">`;return [`<title>${esc(title)}</title>`,m("description",desc),m("author",site.author),m("theme-color","#131313"),`<link rel="canonical" href="${esc(url)}">`,m("og:type","article"),m("og:site_name",site.title),m("og:title",title),m("og:description",desc),m("og:url",url),m("og:locale","en_GB"),m("og:image",image),m("og:image:type","image/png"),m("og:image:width","1200"),m("og:image:height","630"),m("og:image:alt",alt),...(p.kind==="signal"?[m("article:published_time",p.date)]:[]),m("article:modified_time",stamp(p).date),...p.tags.map(t=>m("article:tag",data.topics[t].name)),m("twitter:card","summary_large_image"),m("twitter:creator","@"+site.author),m("twitter:title",title),m("twitter:description",desc),m("twitter:image",image),m("twitter:image:alt",alt),`<link rel="alternate" type="application/rss+xml" title="EXPLORE RSS" href="../../feed.xml">`].join("\n")}
  function safeLink(u){if(/[\s"<>\\]/.test(u)||u.startsWith("//")||u.startsWith("/")||(!/^https:\/\//.test(u)&&/^[a-z][a-z0-9+.-]*:/i.test(u)))fail("Unsafe Markdown link "+u);if(!u)fail("Empty Markdown link");return esc(u)}
  function inline(s){
    const re=/\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|\*([^*\n]+)\*/g;
    let pos=0,rendered="";for(const m of s.matchAll(re)){rendered+=esc(s.slice(pos,m.index));if(m[1]!==undefined){const label=/^\d+$/.test(m[1])&&/^#source-\d+$/.test(m[2])?"["+m[1]+"]":m[1];const cls=label==="Explore the related dossier ↗"?' class="btn"':"";rendered+=`<a${cls} href="${safeLink(m[2])}">${esc(label)}</a>`}else if(m[3]!==undefined)rendered+="<strong>"+esc(m[3])+"</strong>";else if(m[4]!==undefined)rendered+="<code>"+esc(m[4])+"</code>";else rendered+="<em>"+esc(m[5])+"</em>";pos=m.index+m[0].length}return rendered+esc(s.slice(pos))
  }
  function markdown(text,p){
    const lines=text.replace(/\r\n/g,"\n").split("\n"),headings=[],ids=new Set(),html=[];
    // A small pipe-table subset: outer pipes and consistent column counts are required.
    const tableRow=line=>/^\|.*\|$/.test(line.trim())?line.trim().slice(1,-1).split(/(?<!\\)\|/).map(cell=>cell.trim().replaceAll("\\|","|")):null;
    const tableStart=index=>{const row=tableRow(lines[index]||""),rule=tableRow(lines[index+1]||"");return row&&rule&&rule.every(cell=>/^:?-{3,}:?$/.test(cell))};
    let activeSection=false,i=0;
    while(i<lines.length){
      const line=lines[i].trim();if(!line){i++;continue}
      const h=line.match(/^(#{2,3}) (.+)$/);
      if(h){const id=slug(h[2]);if(!id||ids.has(id))fail("Duplicate or empty Markdown heading "+id);ids.add(id);headings.push({id,title:h[2],level:h[1].length});if(h[1]==="##"){if(activeSection)html.push("</section>");const cls=p.sections?.[id];if(cls&&!["boundary","related"].includes(cls))fail("Unknown section treatment "+cls);html.push(`<section${cls?` class="${cls}"`:""} aria-labelledby="${id}">`);if(cls==="boundary")html.push('<p class="eyebrow">Evidence boundary</p>');if(cls==="related")html.push('<p class="eyebrow">Related investigation</p>');activeSection=true}html.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`);i++;continue}
      if(line.startsWith("```")){const code=[];i++;while(i<lines.length&&!lines[i].startsWith("```"))code.push(lines[i++]);if(i===lines.length)fail("Unclosed code fence");i++;html.push("<pre><code>"+esc(code.join("\n"))+"</code></pre>");continue}
      if(tableStart(i)){
        const headers=tableRow(line),rule=tableRow(lines[i+1]),rows=[];
        if(headers.some(cell=>!cell)||headers.length!==rule.length)fail("Invalid Markdown table header");
        i+=2;while(i<lines.length){const cells=tableRow(lines[i]);if(!cells)break;if(cells.length!==headers.length)fail("Inconsistent Markdown table columns");rows.push(cells);i++}
        const align=n=>rule[n].endsWith(":")?(rule[n].startsWith(":")?' class="align-center"':' class="align-right"'):"";
        const label=esc((headings.at(-1)?.title||p.title)+" (table)");
        html.push(`<div class="editorial-table" role="region" aria-label="${label}" tabindex="0"><table><thead><tr>${headers.map((cell,n)=>`<th scope="col"${align(n)}>${inline(cell)}</th>`).join("")}</tr></thead><tbody>${rows.map(cells=>`<tr>${cells.map((cell,n)=>`<td${align(n)}>${inline(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);continue
      }
      if(/^(- |\d+\. )/.test(line)){const items=[];const ordered=/^\d+\. /.test(line),pat=ordered?/^\d+\. /:/^- /;while(i<lines.length&&pat.test(lines[i].trim()))items.push(lines[i++].trim().replace(pat,""));if(items.every(t=>/^\*\*\d{4}-\d{2}-\d{2}\*\* - /.test(t))){html.push('<ol class="timeline">'+items.map(t=>{const d=t.slice(2,12);if(!dateOK(d))fail("Invalid timeline date");return `<li><time datetime="${d}">${dateLabel(d,false)}</time><span>${inline(t.slice(17))}</span></li>`}).join("")+"</ol>")}else{const tag=ordered?"ol":"ul";html.push(`<${tag}>${items.map(t=>"<li>"+inline(t)+"</li>").join("")}</${tag}>`)}continue}
      if(/^#/.test(line))fail("Only Markdown H2/H3 headings supported");
      const para=[line];i++;while(i<lines.length&&lines[i].trim()&&!/^(#{1,6} |```|- |\d+\. )/.test(lines[i].trim())&&!tableStart(i))para.push(lines[i++].trim());html.push("<p>"+inline(para.join(" "))+"</p>")
    }
    if(activeSection)html.push("</section>");
    for(const m of text.matchAll(/\]\(#source-(\d+)\)/g))if(Number(m[1])<1||Number(m[1])>p.sources.length)fail("Missing cited source "+m[1]);
    return {html:html.join("\n"),headings}
  }
  function signalPage(p){
    const rendered=markdown(get(p.source),p);
    const toc=[...rendered.headings.filter(x=>x.level===2),{id:"sources",title:"Sources & verification."},{id:"revisions",title:"Revision history"}];
    const tocHtml=`<nav class="editorial-toc" aria-label="In this publication"><p class="eyebrow">In this publication</p><ol>${toc.map(h=>`<li><a href="#${h.id}">${esc(h.title)}</a></li>`).join("")}</ol></nav>`;
    const sources=`<section aria-labelledby="sources"><h2 id="sources">Sources &amp; verification.</h2><ol class="sources">${p.sources.map((s,i)=>`<li id="source-${i+1}"><a href="${esc(s.url)}">${esc(s.title)}</a><small>${esc(s.note)}</small></li>`).join("")}</ol></section>`;
    const title=esc(p.title).replace(/\.$/,'<span class="accent">.</span>');
    return fill(get("_editorial/templates/signal.html"),{HEAD:head(p),HEADER:`<header class="hero"><p class="eyebrow">THE RADAR. / ${esc(p.id+" / "+categories[p.category].toUpperCase())}</p><h1>${title}</h1>${p.deck?`<p class="deck">${esc(p.deck)}</p>`:""}</header>`,META:meta(p,"../../"),ARTICLE:`<article class="body">${tocHtml}\n${rendered.html}\n${sources}\n${related(p,"../../")}\n${revisions(p)}\n${p.disclaimer?`<p class="editorial-small">${esc(p.disclaimer)}</p>`:""}${share(p)}<a class="btn" href="../../#${anchor(p)}">← Back to THE RADAR.</a></article>`})
  }
  function dossierPage(p){return fill(get(p.source),{HEAD:head(p),DOSSIER_EXTRA:`<aside class="editorial-dossier" aria-label="Editorial record">${meta(p,"../../")}${related(p,"../../")}${revisions(p)}${share(p)}</aside>`})}
  function count(n){return String(n).padStart(2,"0")}
  function filters(list,kind){return `<div class="radar-filters" data-filters hidden role="group" aria-label="Filter ${kind}"><button type="button" data-filter="all" aria-pressed="true">All <span>${count(list.length)}</span></button>${Object.entries(categories).filter(([k])=>kind==="signals"||list.some(p=>p.category===k)).map(([k,label])=>`<button type="button" data-filter="${k}" aria-pressed="false">${esc(label)} <span>${count(list.filter(p=>p.category===k).length)}</span></button>`).join("")}</div>`}
  function card(p,prefix="",home=false){const id=home?` id="${anchor(p)}" data-category="${p.category}"`:"";const titleId=home&&p.id==="INV-002"?' id="inside-zed-title"':"";const label=p.kind==="signal"?"Read the signal":"Open dossier "+p.id.split("-")[1];return `<article${id} class="radar-entry"><p class="radar-code">${esc(p.id+" / "+categories[p.category].toUpperCase())}</p><h${home?4:2}${titleId}>${esc(p.title)}</h${home?4:2}><p>${esc(p.summary)}</p>${tags(p,prefix)}<a class="btn" href="${link(p,prefix)}">${esc(label)} <span aria-hidden="true">↗</span></a><a class="knowledge-context-link" href="${prefix}network/?focus=${encodeURIComponent(p.id)}">Explore connections ↗</a></article>`}
  function featured(p){return fill(get(p.feature_template),{ID:anchor(p),PUBLICATION_ID:p.id,CATEGORY:p.category,CODE:esc(p.id+" / "+categories[p.category].toUpperCase()),DATE:p.date,DATE_LONG:dateLabel(p.date),FEATURE_TITLE:esc(p.title).replace(/\.$/,'<span class="accent">.</span>'),DECK:esc(p.deck||""),SUMMARY:esc(p.summary),STATUS:esc(p.status),PATH:p.path,TAGS:p.tags.map(t=>`<a href="topics/${t}/" rel="tag">${esc(data.topics[t].name)}</a>`).join(" "),CTO_URL:p.feature_architecture_source?esc(p.sources[p.feature_architecture_source-1].url):"",PRIMARY_URL:esc(p.sources[0].url),PRIMARY_SOURCES:p.feature_sources.map(s=>`<a href="${esc(p.sources[s.number-1].url)}">${esc(s.label)} ↗</a>`).join("")})}
  const years=[...new Set(sorted.map(p=>p.date.slice(0,4)))];
  const archive=`<nav class="radar-subnav" aria-label="Archive years">${years.map(y=>`<a href="#archive-${y}">${y} ↓</a>`).join("")}</nav>${years.map(y=>`<ol id="archive-${y}" class="radar-timeline">${sorted.filter(p=>p.date.startsWith(y)).map(p=>`<li><time datetime="${p.date}">${dateLabel(p.date,false)}</time><div><span class="radar-code">${esc(p.id+" / "+p.archive_label)}</span><a href="${p.path}">${esc(p.archive_title)} ↗</a></div></li>`).join("")}</ol>`).join("")}`;
  put("index.html",fill(get("_editorial/templates/home.html"),{SIGNAL_COUNT:count(signals.length)+" signal"+(signals.length===1?"":"s"),INV_COUNT:count(investigations.length)+" dossier"+(investigations.length===1?"":"s"),YEARS:years.length===1?years[0]:years.at(-1)+"–"+years[0],SIGNAL_FILTERS:filters(signals,"signals"),SIGNALS:signals.map(p=>p.feature_template?featured(p):card(p,"",true)).join("\n"),INV_FILTERS:filters(investigations,"investigations"),INVESTIGATIONS:investigations.map(p=>card(p,"",true)).join("\n"),ARCHIVE:archive}));
  for(const p of pubs)put(p.path+"index.html",p.source.endsWith(".md")?signalPage(p):dossierPage(p));
  function topicPage(path,title,description,body,prefix){return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | EXPLORE.</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#131313"><link rel="canonical" href="${esc(base+path)}"><meta property="og:title" content="${esc(title+" | EXPLORE.")}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(base+path)}"><link rel="stylesheet" href="${prefix}assets/site.css"><link rel="stylesheet" href="${prefix}assets/radar.css"><link rel="stylesheet" href="${prefix}assets/editorial.css"><link rel="stylesheet" href="${prefix}assets/knowledge.css"><link rel="alternate" type="application/rss+xml" title="EXPLORE RSS" href="${prefix}feed.xml"></head>
<body><a class="skip" href="#main">Skip to content</a><div class="shell"><header class="top"><a class="mark" href="${prefix}">EXPLORE<span>.</span></a><nav class="nav" aria-label="Main navigation"><a href="${prefix}#radar">The Radar</a><a href="${prefix}#investigations">Investigations</a><a href="${prefix}topics/">Topics</a><a href="${prefix}network/">Network</a><a href="${prefix}search/">Search</a><a href="${prefix}#manifesto">Manifesto</a><a href="https://x.com/BugNaR0k">@BugNaR0k ↗</a></nav></header><main id="main" class="section topic-page"><p class="eyebrow">Knowledge base / Editorial index</p><h1>${esc(title)}</h1><p class="topic-deck">${esc(description)}</p>${body}</main><footer class="footer"><div><b>MADE IN BUGNAROK.</b><br>© 2026 <a href="https://x.com/BugNaR0k">@BugNaR0k</a> / <a href="https://github.com/bugnarokdev/explore">Source code ↗</a> / <a href="${prefix}feed.xml">RSS</a></div></footer></div></body></html>`}
  const used=Object.keys(data.topics).filter(t=>pubs.some(p=>p.tags.includes(t))).sort((a,b)=>data.topics[a].name.localeCompare(data.topics[b].name,"en"));
  put("topics/index.html",topicPage("topics/","Topics.","Explore the technologies, projects and questions connecting our publications.",`<div class="topic-grid">${used.map(t=>{const n=pubs.filter(p=>p.tags.includes(t)).length;return `<a class="topic-card" href="${t}/"><strong>${esc(data.topics[t].name)}</strong><span>${esc(data.topics[t].description)}</span><small>${n} publication${n===1?"":"s"} ↗</small></a>`}).join("")}</div>`,"../"));
  for(const t of used){const topic=data.topics[t],members=sorted.filter(p=>p.tags.includes(t));put("topics/"+t+"/index.html",topicPage("topics/"+t+"/",topic.name+".",topic.description,`<p class="topic-count">${members.length} publication${members.length===1?"":"s"} / <a href="../">All topics ↗</a></p><div class="radar-entries">${members.map(p=>card(p,"../../")).join("")}</div>`,"../../"))}
  const extraPages=knowledgeExtras({data,pubs,sorted,byId,used,base,site,esc,put,get,topicPage,stamp,out});
  const feedDate=p=>new Date(p.revisions[0].date+"T00:00:00Z").toUTCString();
  put("feed.xml",`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(site.title)}</title><link>${xml(base)}</link><description>${xml(site.description)}</description><language>en</language><atom:link href="${xml(base+"feed.xml")}" rel="self" type="application/rss+xml"/><lastBuildDate>${new Date(sorted.map(p=>stamp(p).date).sort().at(-1)+"T00:00:00Z").toUTCString()}</lastBuildDate>${sorted.map(p=>`<item><title>${xml(p.title)}</title><link>${xml(base+p.path)}</link><guid isPermaLink="true">${xml(base+p.path)}</guid><description>${xml(p.summary+" "+p.date_context+": "+p.date+".")}</description><pubDate>${feedDate(p)}</pubDate>${p.tags.map(t=>`<category>${xml(data.topics[t].name)}</category>`).join("")}</item>`).join("")}</channel></rss>`);
  const urls=[["",null],...sorted.map(p=>[p.path,stamp(p).date]),["topics/",null],...used.map(t=>["topics/"+t+"/",null]),...extraPages.map(p=>[p,null])];
  put("sitemap.xml",`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(([p,d])=>`<url><loc>${xml(base+p)}</loc>${d?`<lastmod>${d}</lastmod>`:""}</url>`).join("")}</urlset>`);
  // Share cards are real PNGs, generated offline using a tiny retro bitmap alphabet.
  function sharePNG(p){
    const W=1200,H=630,pixels=new Uint8Array(W*H);
    const palette=[19,19,19,244,241,233,255,141,72,183,179,173,68,65,62,27,27,25,48,37,30,123,83,60];
    function rect(x,y,w,h,c){for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)pixels.fill(c,j*W+Math.max(0,x),j*W+Math.min(W,x+w))}
    function frame(x,y,w,h,c,n=2){rect(x,y,w,n,c);rect(x,y+h-n,w,n,c);rect(x,y,n,h,c);rect(x+w-n,y,n,h,c)}
    const glyph={
      A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,14],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
      "0":[14,17,19,21,25,17,14],"1":[4,12,4,4,4,4,14],"2":[14,17,1,2,4,8,31],"3":[30,1,1,14,1,1,30],"4":[2,6,10,18,31,2,2],"5":[31,16,16,30,1,1,30],"6":[14,16,16,30,17,17,14],"7":[31,1,2,4,8,8,8],"8":[14,17,17,14,17,17,14],"9":[14,17,17,15,1,1,14],".":[0,0,0,0,0,12,12],"/":[1,1,2,4,8,16,16],"+":[0,4,4,31,4,4,0],"-":[0,0,0,31,0,0,0]," ":[0,0,0,0,0,0,0]
    };
    function text(s,x,y,scale,color){for(const ch of s){const g=glyph[ch];if(!g)fail("Unknown bitmap glyph "+ch);g.forEach((v,j)=>{for(let k=0;k<5;k++)if(v&(1<<(4-k)))rect(x+k*scale,y+j*scale,scale,scale,color)});x+=scale*6}}
    frame(26,26,W-52,H-52,4,2);rect(56,56,8,58,2);text("EXPLORE.",82,61,6,1);rect(56,137,1088,2,4);text(p.id+" / "+p.kind.toUpperCase(),56,164,3,2);
    const size=Math.min(11,Math.floor(790/(6*Math.max(...p.card.lines.map(l=>l.length)))));
    p.card.lines.forEach((l,i)=>text(l,56,230+i*(size*9),size,i===0?1:2));
    text(p.card.subtitle,56,455,3,3);
    const x=922,y=205;frame(x,y,215,215,4,2);rect(x+12,y+12,191,191,5);
    if(p.card.motif==="signal"){for(const [d,c] of [[15,4],[37,4],[62,4]])frame(x+d,y+d,215-d*2,215-d*2,c,2);rect(x+104,y+104,8,8,2);rect(x+108,y+107,75,3,2);rect(x+107,y+34,3,74,2)}
    if(p.card.motif==="border"){frame(x+35,y+40,145,135,2,3);rect(x+48,y+65,118,3,4);rect(x+48,y+89,82,9,3);rect(x+48,y+111,105,9,3);frame(x+90,y+135,74,26,2,2)}
    if(p.card.motif==="engine"){for(let i=0;i<3;i++){frame(x+34,y+33+i*51,147,34,i===1?2:4,3);rect(x+45,y+45+i*51,55,9,i===1?2:3)}rect(x+103,y+67,3,17,4);rect(x+103,y+118,3,17,4)}
    rect(56,520,1088,2,4);text("MADE IN BUGNAROK.",56,548,4,2);text(p.date,922,554,3,3);
    const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
    const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
    function chunk(name,bytes){const key=Array.from(name,c=>c.charCodeAt(0)),a=[...key,...bytes];let crc=0xffffffff;for(const b of a)crc=crcTable[(crc^b)&255]^(crc>>>8);return [...be(bytes.length),...a,...be((crc^0xffffffff)>>>0)]}
    // Fixed-Huffman DEFLATE, with distance-one matches for runs of equal palette bytes.
    const raw=new Uint8Array((W+1)*H);for(let y=0;y<H;y++)raw.set(pixels.subarray(y*W,(y+1)*W),y*(W+1)+1);
    let bits=0,nb=0;const def=[];
    function write(v,n){bits|=v<<nb;nb+=n;while(nb>=8){def.push(bits&255);bits>>>=8;nb-=8}}
    function rev(v,n){let r=0;for(let i=0;i<n;i++)r=(r<<1)|((v>>>i)&1);return r}
    function sym(n){if(n<=143)write(rev(48+n,8),8);else if(n<=255)write(rev(400+n-144,9),9);else if(n<=279)write(rev(n-256,7),7);else write(rev(192+n-280,8),8)}
    const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    write(3,3);let i=0;while(i<raw.length){let n=1;if(i&&raw[i]===raw[i-1])while(n<258&&i+n<raw.length&&raw[i+n]===raw[i])n++;if(n>=3){let k=lb.length-1;while(lb[k]>n)k--;sym(257+k);write(n-lb[k],le[k]);write(0,5);i+=n}else{sym(raw[i]);i++}}sym(256);if(nb)def.push(bits&255);
    let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}
    const z=[0x78,0x01,...def,...be(((b<<16)|a)>>>0)];
    return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(W),...be(H),8,3,0,0,0]),...chunk("PLTE",palette),...chunk("IDAT",z),...chunk("IEND",[])]);
  }
  for(const p of pubs)put(cardPath(p),sharePNG(p));
  const manifest=[...Object.keys(out)].sort();put("_editorial/generated.json",JSON.stringify(manifest,null,2));
  // Validate generated internal links, fragments and unique DOM ids before any writes.
  const ids=new Map();
  for(const [path,html] of Object.entries(out)){if(!path.endsWith(".html"))continue;const found=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);unique(found,path+" element IDs");ids.set(path,new Set(found));if((html.match(/<h1(?:\s|>)/g)||[]).length!==1)fail("Expected one H1 in "+path)}
  const staticAssets=new Set(["assets/site.css","assets/radar.css","assets/radar.js","assets/editorial.css","assets/chibi.webp","assets/knowledge.js","assets/knowledge.css"]);
  for(const [path,html] of Object.entries(out)){if(!path.endsWith(".html"))continue;for(const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)){const href=m[1];if(/^(?:https?:|data:|mailto:)/.test(href))continue;let [dest,frag]=href.split("#");dest=dest.split("?")[0];let parts=path.split("/");parts.pop();if(dest.startsWith("/")){const rootPrefix=base.replace(/^https:\/\/[^/]+/,"");if(!dest.startsWith(rootPrefix))fail("Link outside project "+href);dest=dest.slice(rootPrefix.length);parts=[];if(!dest)dest="./"}if(dest){for(const part of dest.split("/")){if(part===".."){if(!parts.length)fail("Escaping root "+href);parts.pop()}else if(part&&part!==".")parts.push(part)}if(dest.endsWith("/")||dest===".")parts.push("index.html")}else parts=path.split("/");const target=parts.join("/");if(!(target in out)&&!staticAssets.has(target))fail("Broken local link "+path+" "+href+" -> "+target);if(frag&&(!ids.has(target)||!ids.get(target).has(frag)))fail("Missing fragment "+path+" "+href)}}
  return out;
}
