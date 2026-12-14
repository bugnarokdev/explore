/* Local progressive enhancement: no requests, trackers or dependencies. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const normalize = s => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const search = byId("search-controls");
  if (search) {
    const query = byId("search-query"), kind = byId("search-kind");
    const status = byId("search-status"), empty = byId("search-empty");
    const records = [...document.querySelectorAll(".search-record")].map((el, order) => ({
      el, order, title: normalize(el.querySelector("h2").textContent),
      text: normalize(el.textContent + " " + el.dataset.searchText)
    }));
    const filter = () => {
      const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
      let count = 0;
      const matches = [];
      for (const record of records) {
        const show = (kind.value === "all" || kind.value === record.el.dataset.kind) &&
          terms.every(term => record.text.includes(term));
        record.el.hidden = !show;
        if (show) {
          count++;
          matches.push({record, score: terms.filter(term => record.title.includes(term)).length});
        }
      }
      matches.sort((a, b) => b.score - a.score || a.record.order - b.record.order);
      for (const {record} of matches) byId("search-results").append(record.el);
      empty.hidden = count !== 0;
      status.textContent = count + " of " + records.length + " records";
    };
    query.addEventListener("input", filter);
    kind.addEventListener("change", filter);
    const params = new URLSearchParams(location.search);
    const requestedQuery = params.get("q");
    const requestedKind = params.get("kind");
    if (requestedQuery) query.value = requestedQuery.slice(0, 200);
    if (["all", "publication", "topic", "source"].includes(requestedKind)) kind.value = requestedKind;
    filter();
    search.hidden = false;
  }
  const graph = byId("network-data");
  if (!graph) return;
  const data = JSON.parse(graph.textContent);
  const nodes = new Map(data.nodes.map(node => [node.id, node]));
  const focus = byId("network-focus");
  const viewport = byId("network-visual");
  const details = byId("network-details");
  const status = byId("network-status");
  const ns = "http://www.w3.org/2000/svg";
  const labels = {topic:"Topic membership",related:"Explicit editorial relation",source:"Linked source"};
  const colors = {publication:"#ff8d48",topic:"#f4f1e9",source:"#b7b3ad"};
  const svgEl = (tag, attrs = {}, text = "") => {
    const el = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    return el;
  };
  const htmlEl = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const neighbors = id => data.edges.filter(e => e.a === id || e.b === id)
    .map(e => ({node:nodes.get(e.a === id ? e.b : e.a), type:e.type}));
  const short = (s,n) => s.length > n ? s.slice(0,n-1) + "…" : s;
  function setFocus(id, moveFocus = false) {
    if (!nodes.has(id)) return;
    focus.value = id;
    render(id);
    if (moveFocus) focus.focus({preventScroll:true});
  }
  function render(id) {
    const center = nodes.get(id), adjacent = neighbors(id);
    status.textContent = center.title + ": " + adjacent.length + " direct connections.";
    const width = 720, row = 57, height = Math.max(270, Math.ceil(adjacent.length / 2) * row + 68);
    const svg = svgEl("svg", {viewBox:"0 0 "+width+" "+height, role:"group", "aria-label":"Direct connections around "+center.title});
    const cx=width/2, cy=height/2;
    const points = adjacent.map((entry,i) => {
      const side = i % 2, position = Math.floor(i / 2), size = Math.ceil((adjacent.length-side)/2);
      return {...entry,x:side ? 585 : 135,y:height/2 + (position-(size-1)/2)*row};
    });
    for (const point of points) svg.append(svgEl("line", {
      x1:cx,y1:cy,x2:point.x,y2:point.y,
      class:"network-edge edge-"+point.type
    }));
    function draw(node,x,y,isCenter) {
      const g = svgEl("g", {class:"network-node "+(isCenter?"network-center":"network-"+node.kind),transform:"translate("+x+" "+y+")"});
      if (!isCenter) {
        g.setAttribute("role","button");
        g.setAttribute("tabindex","0");
        g.setAttribute("aria-label","Focus "+node.title);
        g.dataset.nodeId=node.id;
        g.addEventListener("click",()=>setFocus(node.id,true));
        g.addEventListener("keydown",event=>{
          if(event.key==="Enter" || event.key===" ") {event.preventDefault();setFocus(node.id,true);}
        });
      }
      g.append(svgEl("rect",{x:-103,y:-22,width:206,height:44,rx:3,stroke:colors[node.kind]}));
      g.append(svgEl("text",{x:0,y:-4,"text-anchor":"middle",class:"network-node-kind"},isCenter?"FOCUS / "+node.kind.toUpperCase():node.kind.toUpperCase()));
      g.append(svgEl("text",{x:0,y:13,"text-anchor":"middle",class:"network-node-label"},short(node.kind==="publication"?node.id:node.label,25)));
      g.append(svgEl("title",{},node.title));
      svg.append(g);
    }
    for (const p of points) draw(p.node,p.x,p.y,false);
    draw(center,cx,cy,true);
    viewport.replaceChildren(svg);
    const title = htmlEl("h2",center.title), desc = htmlEl("p",center.description,"network-description");
    const link = htmlEl("a","Open "+center.kind+" ↗","btn");
    link.href=center.href;
    const list = htmlEl("ul","","network-neighbors");
    for (const entry of adjacent) {
      const li=htmlEl("li"), button=htmlEl("button",entry.node.title+" →","network-focus-button");
      button.type="button";
      button.addEventListener("click",()=>setFocus(entry.node.id,true));
      const text=htmlEl("small",labels[entry.type]);
      li.append(button,text);list.append(li);
    }
    details.replaceChildren(title,desc,link,list);
  }
  focus.addEventListener("change",()=>setFocus(focus.value));
  const requestedFocus = new URLSearchParams(location.search).get("focus");
  setFocus(nodes.has(requestedFocus)?requestedFocus:(nodes.has(data.defaultId)?data.defaultId:data.nodes[0].id));
  byId("network-controls").hidden=false;
})();
