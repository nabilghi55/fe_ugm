import{m as l}from"./index-G5kizQiJ.js";/**
 * @license lucide-react v0.359.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=l("Download",[["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["polyline",{points:"7 10 12 15 17 10",key:"2ggqvy"}],["line",{x1:"12",x2:"12",y1:"15",y2:"3",key:"1vk2je"}]]),p=(c,a)=>{const s=e=>{const o=e==null?"":String(e);return/[";\n,]/.test(o)?`"${o.replace(/"/g,'""')}"`:o},r="\uFEFF"+a.map(e=>e.map(s).join(";")).join(`\r
`),n=URL.createObjectURL(new Blob([r],{type:"text/csv;charset=utf-8"})),t=document.createElement("a");t.href=n,t.download=c,t.click(),setTimeout(()=>URL.revokeObjectURL(n),1e3)};export{d as D,p as d};
