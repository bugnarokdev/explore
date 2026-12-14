/* Knowledge pages derived from the editorial catalog. */
export function knowledgeExtras({data,pubs,sorted,byId,used,base,site,esc,put,get,topicPage,out}){
 const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g,m=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'","&apos;":"'","&nbsp;":" "}[m]));
 const clean=h=>decode(h.replace(/<svg\b[\s\S]*?<\/svg>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
 const main=h=>h.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||h;
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,"0")};
 const sourceMap=new Map(),idMap=new Map();
 for(const p of sorted)for(const s of p.sources||[]){
  const id="ref-"+hash(s.url);
  if(idMap.has(id)&&idMap.get(id)!==s.url)throw Error("Source ID collision "+s.url);
  idMap.set(id,s.url);
  if(typeof s.type!=="string"||!s.type.trim())throw Error("Missing source type "+p.id);
  if(p.source.endsWith(".html")&&!get(p.source).includes('href="'+esc(s.url)+'"'))throw Error("Unlinked dossier source "+s.url);
  if(!sourceMap.has(s.url))sourceMap.set(s.url,{id,url:s.url,host:s.url.match(/^https:\/\/([^/?#]+)/)[1],refs:[]});
  sourceMap.get(s.url).refs.push({publication:p.id,title:s.title,type:s.type,note:s.note});
 }
 const sources=[...sourceMap.values()].sort((a,b)=>a.host.localeCompare(b.host,"en")||a.url.localeCompare(b.url,"en"));
 const summaryBar=prefix=>`<nav class="knowledge-links" aria-label="Knowledge tools"><a class="btn" href="${prefix}search/">Search ↗</a><a class="btn" href="${prefix}sources/">Source library ↗</a><a class="btn" href="${prefix}network/">Knowledge network ↗</a></nav>`;
 const tp=out["topics/index.html"],marker='<div class="topic-grid">';
 if(tp.split(marker).length!==2)throw Error("Missing topic grid");
 out["topics/index.html"]=tp.replace(marker,summaryBar("../")+marker);
 function sourceCard(s){
  const first=s.refs[0];
  return `<article class="knowledge-source" id="${s.id}"><p class="eyebrow">${esc(s.host)} / ${esc(first.type)}</p><h2><a href="${esc(s.url)}">${esc(first.title)} ↗</a></h2><p class="source-url">${esc(s.url)}</p><ul>${s.refs.map(r=>`<li><a href="../${byId.get(r.publication).path}">${esc(r.publication+" / "+byId.get(r.publication).title)}</a><small>${esc(r.type+": "+r.note)}</small></li>`).join("")}</ul></article>`;
 }
 put("sources/index.html",topicPage("sources/","Source library.","A transparent index of references and research documents linked by EXPLORE. Inclusion does not independently verify every claim or the current availability of a source.",summaryBar("../")+`<p class="topic-count">${sources.length} distinct linked documents / ${pubs.length} publications. External reports may contain additional references that are not duplicated here.</p><div class="knowledge-source-list">${sources.map(sourceCard).join("")}</div>`,"../"));
 const nodes=[],edges=[],edgeSet=new Set();
 const connect=(a,b,type)=>{if(a===b)throw Error("Self relation");const key=[a,b].sort().join("|")+"|"+type;if(!edgeSet.has(key)){edgeSet.add(key);edges.push({a,b,type})}};
 for(const p of sorted)nodes.push({id:p.id,kind:"publication",label:p.id,title:p.title,href:"../"+p.path,description:p.summary});
 for(const t of used)nodes.push({id:"topic:"+t,kind:"topic",label:data.topics[t].name,title:data.topics[t].name,href:"../topics/"+t+"/",description:data.topics[t].description});
 for(const s of sources)nodes.push({id:s.id,kind:"source",label:s.host,title:s.refs[0].title,href:"../sources/#"+s.id,description:s.refs[0].type});
 for(const p of sorted){
  for(const t of p.tags)connect(p.id,"topic:"+t,"topic");
  for(const r of p.related)connect(p.id,r.id,"related");
  for(const s of p.sources||[])connect(p.id,sourceMap.get(s.url).id,"source");
 }
 const lookup=new Map(nodes.map(n=>[n.id,n]));
 const adj=id=>edges.filter(e=>e.a===id||e.b===id).map(e=>({node:lookup.get(e.a===id?e.b:e.a),type:e.type}));
 const typeLabel={topic:"Topic membership",related:"Explicit editorial relation",source:"Linked source"};
 const defaultId=sorted.find(p=>p.kind==="signal")?.id || sorted[0].id;
 const graphData={version:1,defaultId,nodes,edges};
 const json=JSON.stringify(graphData).replaceAll("<","\\u003c").replaceAll("&","\\u0026");
 const opts=nodes.map(n=>`<option value="${esc(n.id)}"${n.id===defaultId?" selected":""}>${esc((n.kind==="publication"?n.id+" / ":"")+n.title)}</option>`).join("");
 const records=sorted.map((p,i)=>`<details class="network-record" id="publication-${p.id.toLowerCase()}"${i===0?" open":""}><summary>${esc(p.id+" / "+p.title)} <small>${adj(p.id).length} connections</small></summary><ul>${adj(p.id).map(a=>`<li><a href="${esc(a.node.href)}">${esc(a.node.title)}</a> <small>${esc(typeLabel[a.type])}</small></li>`).join("")}</ul></details>`).join("");
 const graphBody=summaryBar("../")+`<p class="eyebrow">Latest signal in focus / ${esc(defaultId)}</p><p class="topic-count">${nodes.length} nodes / ${edges.length} documented connections</p><p class="editorial-small">Edges represent topic membership, explicit editorial relations or linked sources. Shared topics are not evidence of causation, affiliation or technical dependency.</p><section id="network-controls" class="network-console" hidden aria-labelledby="network-label"><label id="network-label" for="network-focus">Focus a node</label><select id="network-focus">${opts}</select><p id="network-status" role="status" aria-live="polite"></p><div class="network-viewport" id="network-visual"></div><div id="network-details"></div></section><script type="application/json" id="network-data">${json}</script><section class="network-fallback" aria-labelledby="network-records"><h2 id="network-records">Publication connections</h2><p class="topic-deck">The same links are available as ordinary text, including without JavaScript.</p>${records}</section><a href="graph.json" download>Download graph data (JSON) ↓</a><script src="../assets/knowledge.js" defer></script>`;
 put("network/index.html",topicPage("network/","Knowledge network.","Explore the connections between publications, technologies and the sources they reference.",graphBody,"../"));
 put("network/graph.json",JSON.stringify(graphData,null,2));
 const entries=[];
 for(const p of sorted)entries.push({kind:"publication",title:p.title,href:"../"+p.path,label:p.id+" / "+p.kind,text:p.summary,search:[p.id,p.title,p.deck||"",p.category,p.tags.map(t=>data.topics[t].name).join(" "),p.source.endsWith(".md")?get(p.source):clean(main(get(p.source)))].join(" ")});
 for(const t of used)entries.push({kind:"topic",title:data.topics[t].name,href:"../topics/"+t+"/",label:"TOPIC",text:data.topics[t].description,search:pubs.filter(p=>p.tags.includes(t)).map(p=>p.id+" "+p.title).join(" ")});
 for(const s of sources)entries.push({kind:"source",title:s.refs[0].title,href:"../sources/#"+s.id,label:"SOURCE / "+s.host,text:s.refs[0].type,search:[s.url,...s.refs.map(r=>r.title+" "+r.note+" "+r.publication)].join(" ")});
 const results=entries.map(e=>`<article class="search-record" data-kind="${e.kind}" data-search-text="${esc(e.search)}"><p class="eyebrow">${esc(e.label)}</p><h2><a href="${esc(e.href)}">${esc(e.title)} ↗</a></h2><p>${esc(e.text)}</p></article>`).join("");
 const searchBody=`<div class="search-controls" id="search-controls" hidden><label for="search-query">Search publications, topics and sources</label><input id="search-query" type="search" autocomplete="off" placeholder="Try GPUI, DNS, measurements..."><label for="search-kind">Show</label><select id="search-kind"><option value="all">Everything</option><option value="publication">Publications</option><option value="topic">Topics</option><option value="source">Sources</option></select><p id="search-status" role="status" aria-live="polite"></p></div><noscript><p class="editorial-small">JavaScript is disabled. All indexed records are listed below; use your browser's Find command.</p></noscript><div id="search-results" class="knowledge-source-list">${results}</div><p id="search-empty" class="radar-empty" hidden>No matching records. Try another term or choose Everything.</p><script src="../assets/knowledge.js" defer></script>`;
 put("search/index.html",topicPage("search/","Search.","Search our public editorial archive locally. No requests, analytics or accounts.",searchBody,"../"));
 const mdLink=(label,url)=>"["+label.replaceAll("[","\\[").replaceAll("]","\\]")+"]("+url+")";
 const absolute=(url,path)=>{if(/^https:\/\//.test(url))return url;if(url.startsWith("#"))return base+path+url;let parts=path.split("/");parts.pop();for(const piece of url.split("/")){if(piece==="..")parts.pop();else if(piece!==".")parts.push(piece)}return base+parts.join("/")};
 function exportMarkdown(p){
  let body;
  if(p.source.endsWith(".md")){
   body=get(p.source).replace(/\]\(#source-(\d+)\)/g,(_,n)=>"]("+p.sources[Number(n)-1].url+")").replace(/\]\(\.\.\/\.\.\/([^)]+)\)/g,(_,path)=>"]("+base+path+")");
  } else {
   let h=main(get(p.source)).replace(/<nav class="dossier-nav"[\s\S]*?<\/nav>/,"").replace(/<nav class="dossier-related"[\s\S]*?<\/nav>/,"").replace("@@DOSSIER_EXTRA@@","");
   h=h.replace(/<svg\b[\s\S]*?<\/svg>/g,"").replace(/<figure\b[^>]*>([\s\S]*?)<\/figure>/g,(_,caption)=>"\n\n*Illustration: "+clean(caption)+"* [View the original graphic]("+base+p.path+").\n\n");
   h=h.replace(/<dl\b[^>]*>([\s\S]*?)<\/dl>/g,(_,content)=>"\n\n"+[...content.matchAll(/<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map(m=>"- "+clean(m[1])+": "+clean(m[2])).join("\n")+"\n\n");
   h=h.replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,(_,url,label)=>"\n\n"+mdLink(clean(label),absolute(decode(url),p.path))+"\n\n");
   h=h.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g,(_,n,title)=>"\n\n"+"#".repeat(Math.min(6,Number(n)+1))+" "+clean(title)+"\n\n");
   h=h.replace(/<br\s*\/?>/g,"\n").replace(/<\/p>/g,"\n\n").replace(/<[^>]+>/g,"");
   body=decode(h).replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,"\n\n").trim();
  }
  const sourcesText=(p.sources||[]).map((s,i)=>`${i+1}. ${mdLink(s.title,s.url)} (${s.type}). ${s.note}`).join("\n");
  const rev=p.revisions.map(r=>`- v${r.version} (${r.date}): ${r.note}`).join("\n");
  return `# ${p.title}\n\n${p.id} / ${p.date_context}: ${p.date}\n\nStatus: ${p.status}\n\nCanonical publication: ${base+p.path}\n\nTopics: ${p.tags.map(t=>data.topics[t].name).join(", ")}\n\n${p.source.endsWith(".html")?"Text edition of the EXPLORE dossier. The illustrated layout and original external research remain at the canonical links.\n\n":""}${body.trim()}\n\n## Sources and linked research\n\n${sourcesText}\n\n## Revision history\n\n${rev}\n${p.disclaimer?"\n"+p.disclaimer+"\n":""}`.replace(/\u2014/g," - ");
 }
 for(const p of sorted)put("exports/"+p.id.toLowerCase()+".md",exportMarkdown(p));
 for(let i=0;i<sorted.length;i++){
  const p=sorted[i],path=p.path+"index.html",older=sorted[i+1],newer=sorted[i-1];
  const nav=`<nav class="publication-neighbors" aria-label="Chronological publication navigation">${older?`<a class="btn" href="../../${older.path}"><span>← Older / ${esc(older.id)}</span><strong>${esc(older.title)}</strong></a>`:""}${newer?`<a class="btn" href="../../${newer.path}"><span>Newer / ${esc(newer.id)} →</span><strong>${esc(newer.title)}</strong></a>`:""}</nav>`;
  const sourceId=p.sources?.[0]?sourceMap.get(p.sources[0].url).id:null;
  const links=`<nav class="publication-tools" aria-label="Publication tools"><a href="../../network/?focus=${encodeURIComponent(p.id)}">Explore knowledge connections ↗</a><a href="../../search/?q=${encodeURIComponent(p.id)}&amp;kind=publication">Find in Search ↗</a>${sourceId?`<a href="../../sources/#${sourceId}">Primary source record ↗</a>`:""}<a href="../../exports/${p.id.toLowerCase()}.md" download>Download Markdown ↓</a></nav>`;
  const docs=p.source.endsWith(".html")?`<section class="editorial-related" aria-labelledby="linked-sources"><h2 id="linked-sources">Linked research documents</h2><ol class="sources">${(p.sources||[]).map((s,j)=>`<li id="source-${j+1}"><a href="${esc(s.url)}">${esc(s.title)}</a><small>${esc(s.type+": "+s.note)}</small></li>`).join("")}</ol></section>`:"";
  let html=out[path];
  if(html.split('<nav class="editorial-share"').length!==2)throw Error("Missing share section "+p.id);
  out[path]=html.replace('<nav class="editorial-share"',docs+links+nav+'<nav class="editorial-share"');
 }
 const prefix=base.replace(/^https:\/\/[^/]+/,"");
 let error=topicPage("404.html","Lost in the lab.","The requested page is not here. Even curiosity needs a map.",`<div class="error-layout"><figure><img src="${prefix}assets/chibi.webp" width="96" height="96" alt="Chibi Bugnarok"><figcaption>We checked the lab. Twice.</figcaption></figure><div><p class="eyebrow">ERROR / 404</p><p>The page may have moved, or it may never have existed.</p><nav class="knowledge-links" aria-label="Recovery links"><a class="btn primary" href="${prefix}">Back to EXPLORE</a><a class="btn" href="${prefix}search/">Search</a></nav></div></div>`,prefix);
 error=error.replace(/<link rel="canonical"[^>]+>/,'<meta name="robots" content="noindex, follow">').replace(/<meta property="og:url"[^>]+>/,"");
 put("404.html",error);
 return ["search/","sources/","network/"];
}
