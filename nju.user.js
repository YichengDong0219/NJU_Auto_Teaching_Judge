// ==UserScript==
// @name         南大评教助手 · 非官方
// @namespace    local.nju.evaluation
// @version      1.3.1
// @match        https://ehallapp.nju.edu.cn/jwapp/sys/wspjyyapp/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
(() => {
'use strict';
if (document.querySelector('#nju-feedback-panel')) return;
const host = document.createElement('div');
host.id = 'nju-feedback-panel';
host.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483646';
document.body.append(host);
const ui = host.attachShadow({mode:'closed'});
ui.innerHTML = `<style>
:host{all:initial} *{box-sizing:border-box}main{width:min(440px,94vw);max-height:88vh;background:white;color:#202138;border:1px solid #ded8ed;border-radius:16px;overflow:auto;box-shadow:0 8px 40px #26183a30;font:14px/1.55 system-ui,sans-serif}
header,footer{position:sticky;background:white;padding:12px 16px;display:flex;gap:7px;align-items:center;flex-wrap:wrap;z-index:1}
header{top:0;background:#472663;color:white}footer{bottom:0;border-top:1px solid #eee}
strong{flex:1}section{padding:12px 16px}button,select,textarea{font:inherit;padding:6px 9px;background:#f2edf8;color:#432564;border:1px solid transparent;border-radius:7px;cursor:pointer}
button:hover{border-color:#a386bf}button:disabled{opacity:.5;cursor:default}#run,#badge{background:#532c78;color:white}#badge{padding:11px 17px;font:15px system-ui}#stop{color:#ae2935;background:#fceeed}
textarea{display:block;width:100%;background:white;border-color:#cdc7d9;cursor:text;margin:6px 0}details{border-top:1px solid #eee;padding:9px 0}summary{cursor:pointer;font-weight:600;overflow-wrap:anywhere}
label{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:8px 0}small{display:block;color:#686479}#status{width:100%;white-space:pre-wrap;overflow-wrap:anywhere;max-height:15vh;overflow:auto}
[hidden]{display:none!important}fieldset{border:none;margin:0;padding:0;min-width:0}
#veil{position:fixed;inset:0;background:#f7f5fa;z-index:-1;display:grid;place-items:center;color:#532c78;font:16px system-ui,sans-serif}
</style><div id="veil" hidden>正在读取问卷，进度见右下角。可随时停止。</div><button id="badge">评教助手</button><main hidden>
<header><strong>南大评教助手　·　非官方</strong><button id="hide">收起</button></header>
<section><fieldset id="edit"><button id="quick">快速评教</button> <button id="scan">逐题预览</button> <button id="single">预览当前问卷</button>
<small>快速模式只读课程列表。确认后每份打开一次，保留已有答案，最喜爱老师选「暂不推荐」。</small>
<div id="preset" hidden><label>空白项统一评分<select id="uniform"></select></label>
<small>空白评语留空。请核对以下课程，按实际体验评分。如需单独调整请点「逐题预览」。</small>
<ol id="queue"></ol></div><div id="settings" hidden><label>统一修改评分<select id="grade"></select></label>
<textarea id="comment" maxlength="300" placeholder="可选，给所有空白评语，可用 {老师} 和 {课程}"></textarea>
<button id="apply">仅填空白评语</button> <button id="reset">恢复默认</button>
<small>空白评分默认「很好」。展开姓名即可调整，锁定项为网站原答案。请据实核对。</small>
<div id="rows"></div></div></fieldset></section>
<footer><div id="status" role="status">请先登录并进入待我评教。</div><button id="run" hidden>核对并批量提交</button><button id="stop" hidden>停止</button></footer></main>`;
const $ = s => ui.querySelector(s);
const all = (s,root=document) => [...root.querySelectorAll(s)].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility==='visible');
const txt = e => (e?.innerText || '').replace(/\s+/g,' ').trim();
function requireOK(ok,msg){if(!ok) throw Error(msg);return ok}
const one = (s,r) => {const a=all(s,r); requireOK(a.length===1,'无法唯一定位 '+s);return a[0]};
const grades=['很好','较好','一般','较差'];
function options(el){for(const val of ['',...grades]) el.add(new Option(val||'请选择',val));return el}
options($('#grade')).options[0].text='选择其他档位';
options($('#uniform')).value=grades[0];
const msg = s => $('#status').textContent=s;
let busy=false, stop=false, plans=[], single=false, completed=0;
function guard(){requireOK(!stop,'操作已停止');requireOK(location.hash.startsWith('#/xspj') ||
    ((!location.hash||location.hash==='#') && (skipping||tabs().length||forms().length||favoriteWindows().length)),
    '请返回学生评教页面')}
const sleep = n=>new Promise(resolve=>setTimeout(resolve,n));
async function wait(fn,reason,ms=12000){
  const end=Date.now()+ms;
  do{guard();if(deferAssistant()||dismissFavorite()){await sleep(40);continue}const v=fn();if(v)return v;await sleep(40)}while(Date.now()<end);
  throw Error(reason);
}
// Require two matching observations; a transient empty list does not imply success.
function stable(read){
  let previous;
  return ()=>{
    const value=read();
    const key=value ? JSON.stringify(value) : undefined;
    const ready=key!==undefined && key===previous;
    previous=key;
    return ready && value;
  };
}
const loading=()=>all('.app-ajax-loading,.app-loading').some(e=>e.offsetWidth && e.offsetHeight && getComputedStyle(e).opacity!=='0');
function press(el){
  guard();requireOK(el?.isConnected && !el.disabled && el.getAttribute('aria-disabled')!=='true','控件已变化或不可用');
  el.click();
}
const forms=()=>all('.txwj').filter(f=>all('.wjzb-card',f).length);
const groups=['期末评教','助教评教'];
function tabs(){return all('.ckdwpj .jqx-tabs-titleContentWrapper').filter(e=>groups.some(g=>txt(e).startsWith(g)))}
function cards(){
  return all('.ckdwpj .pj-card').filter(c=>txt(c.querySelector('.title')).includes('待参加') && all('.card-btn',c).some(b=>txt(b)==='立即评教'));
}
const cardKey=c=>txt(c.querySelector('.title'))+' · '+txt(c.querySelector('.bpjs-item'));
async function switchGroup(g){
  requireOK(!forms().length,'请先关闭问卷，回到待我评教列表');
  const tab=tabs().filter(e=>txt(e).startsWith(g));
  requireOK(tab.length===1,'请打开待我评教列表');
  const active=()=>tab[0].closest('li')?.classList.contains('jqx-tabs-title-selected-top');
  if(!active())press(tab[0]);
  await wait(stable(()=>{
    if(!active()||loading())return false;
    const n=txt(tab[0]).match(/\d+/);
    const keys=cards().map(cardKey);
    return keys.length || (n && +n[0]===0) ? keys : false;
  }),'无法确认待评列表已加载：'+g);
}
function readForm(){
  const form=oneForm();
  const qs=all('.wjzb-card',form);
  const title=txt(form.parentElement.querySelector('.back-div'));
  const count=txt(form.parentElement).match(/共\s*(\d+)\s*个题目/);
  requireOK(title && count && +count[1]===qs.length,'问卷尚未加载完整或题数变化');
  let people=[];
  qs.forEach((q,i)=>{
    const question=txt(one('.sc-panel-thingNoImg-1-header',q));
    const rows=all('.wjzb-card-jskc',q);
    requireOK(rows.length && (!i || rows.length===people.length),'各题人数不一致');
    rows.forEach((r,j)=>{
      const who=one('.kc-js-array',r).innerText.trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
      requireOK(who.length>=2,'无法识别教师和课程');
      const name=who[0],course=who.slice(1).join(' ');
      if(!i)people.push({name,course,answers:[]});
      const person=people[j];
      requireOK(person.name===name&&person.course===course,'教师顺序变化，停止填写');
      const labels=all('label.bh-radio-label',r), areas=all('textarea',r);
      let value='',kind,controls;
      if(labels.length){
        requireOK(!areas.length && labels.length===4 && grades.every(g=>labels.some(l=>txt(l)===g)),'出现未知选项或附加题');
        controls=labels.map(l=>({label:l,input:l.querySelector('input[type=radio]')}));
        requireOK(controls.every(c=>c.input),'无法识别单选控件');
        value=txt(controls.find(c=>c.input.checked)?.label);kind='grade';
      }else{
        requireOK(areas.length===1 && !all('select,input[type=checkbox]',r).length,'不支持的题型');
        controls=areas[0];value=controls.value;kind='text';
      }
      person.answers.push({question,kind,value,controls,required:question.includes('*')||kind==='grade'});
    });
  });
  requireOK(new Set(people.map(x=>JSON.stringify([x.name,x.course]))).size===people.length,'存在同名同课记录');
  return {title,people};
}
function oneForm(){const f=forms();requireOK(f.length===1,'请打开一份评教问卷');return f[0]}
function snapshot(data){return JSON.parse(JSON.stringify(data,(k,v)=>k==='controls'?undefined:v))}
// EMAP renders all rows before the paper dialog starts accepting clicks.
function moving(dialog){
  return /bh-paper-pile-dialog-(into|out)/.test(dialog.className) ||
    (dialog.getAnimations?.()||[]).some(a=>a.playState==='running' && a.effect?.getTiming().iterations!==Infinity);
}
function settledDialog(form){
  const dialog=form.closest('.bh-paper-pile-dialog-container');
  if(!dialog || moving(dialog))return;
  if(all('.bh-paper-pile-closeIcon',dialog).length===1)return dialog;
}
async function openCard(key){
  const matches=cards().filter(c=>cardKey(c)===key);
  requireOK(matches.length===1,'卡片重复或状态已变，请重新扫描');
  const btn=all('.card-btn',matches[0]).filter(e=>txt(e)==='立即评教');
  requireOK(btn.length===1,'无法找到评教入口');press(btn[0]);
  let current;
  await wait(stable(()=>{
    if(loading()||forms().length!==1||!settledDialog(oneForm()))return false;
    try{
      current=readForm();
      const n=txt(oneForm().parentElement).match(/共有\s*(\d+)\s*位老师/);
      if(n && +n[1]!==current.people.length)return false;
      return snapshot(current);
    }catch{return false}
  }),'问卷未完整加载或题型不支持，请检查当前页面');
  return current;
}
async function closeBlank(expected){
  const form=oneForm(),dialog=settledDialog(form);
  requireOK(dialog,'问卷窗口尚未就绪，请检查页面');
  const unchanged=()=>forms().length===1 && oneForm()===form &&
    settledDialog(form)===dialog && !loading() &&
    !all('.bh-bhdialog-container .bh-modal .bh-dialog-con').length &&
    JSON.stringify(snapshot(readForm()))===JSON.stringify(expected);
  requireOK(unchanged(),'问卷内容发生变化，已保留当前页面');
  const button=one('.bh-paper-pile-closeIcon',dialog);
  press(button);
  const retryAt=Date.now()+1500;
  let retry=true;
  const listReady=stable(()=>{
    if(loading()||forms().length||!tabs().length)return false;
    const keys=cards().map(cardKey);
    return keys.length && keys;
  });
  await wait(()=>{
    if(listReady())return true;
    // Never target a parent window, another form, or a submit control.
    if(!form.isConnected || moving(dialog))retry=false;
    if(retry && Date.now()>=retryAt){
      retry=false;
      if(unchanged() && one('.bh-paper-pile-closeIcon',dialog)===button)press(button);
    }
    return false;
  },'未能返回列表，请关闭当前问卷后重新扫描');
}
function each(fn){
  for(const plan of plans)for(const person of plan.data.people)for(const a of person.answers)fn(a,person,plan);
}
function render(){
  $('#grade').value='';$('#comment').value='';
  $('#preset').hidden=true;
  const box=$('#rows');box.replaceChildren();
  $('#settings').hidden=$('#run').hidden=!plans.length;
  $('#run').textContent=single?'填入当前页，不提交':'核对并批量提交';
  for(const plan of plans)for(const person of plan.data.people){
    const row=document.createElement('details'),head=document.createElement('summary');
    head.textContent=person.name+' · '+person.course+' ｜ '+plan.group;
    row.append(head);
    const scale=options(document.createElement('select'));
    scale.options[0].text='统一设置此人评分';
    scale.onchange=()=>{if(scale.value)for(const a of person.answers)if(!a.value&&a.kind==='grade')a.field.value=scale.value;scale.value=''};
    row.append(scale);
    for(const a of person.answers){
      const label=document.createElement('label');label.textContent=a.question;
      const el=a.kind==='grade'?options(document.createElement('select')):document.createElement('textarea');
      if(a.kind==='text'){el.maxLength=300;label.style.display='block'}
      el.value=a.value || (a.kind==='grade'?grades[0]:'');el.disabled=!!a.value;a.field=el;label.append(el);row.append(label);
    }
    box.append(row);
  }
}
async function quick(){
  if(plans.length&&!confirm('切换到快速模式将清除面板中的修改，继续吗？'))return;
  plans=[];single=false;render();
  const found=[];
  const available=groups.filter(g=>tabs().some(t=>txt(t).startsWith(g)));
  requireOK(available.length&&!forms().length,'请先进入待我评教列表');
  for(const group of available){
    await switchGroup(group);
    const keys=cards().map(cardKey);
    requireOK(new Set(keys).size===keys.length,'课程卡片重复，已停止');
    for(const key of keys)found.push({group,key,fast:true});
  }
  requireOK(found.length,'没有可处理的待参加问卷');
  const list=$('#queue');list.replaceChildren();
  for(const item of found){
    const li=document.createElement('li');li.textContent=item.key;list.append(li);
  }
  plans=found;
  $('#uniform').value=grades[0];
  $('#preset').hidden=$('#run').hidden=false;
  $('#run').textContent='核对并开始快速评教';
  msg('共 '+plans.length+' 份问卷，尚未打开或提交。');
}
function targetsFor(plan,live,grade){
  const data=snapshot(live);
  const compact=x=>x.replace(/\s/g,'');
  const key=compact(plan.key);
  requireOK(data.people.length && data.people.every(p=>key.endsWith('--'+compact(p.course))),
    '课程名称与列表不一致，请改用逐题预览');
  const teacherLabel=key.split('·').slice(1).join('·').split('--')[0];
  const names=teacherLabel.replace(/等$/,'').split(/[,，、]/);
  const people=data.people.map(p=>compact(p.name));
  requireOK(names.every(name=>people.includes(name)) &&
    (teacherLabel.endsWith('等')||people.length===names.length),'教师与列表不一致，已停止');
  for(const p of data.people)for(const a of p.answers){
    a.target=a.value||(a.kind==='grade'?grade:'');
    requireOK(!a.required||a.target.trim(),'有必填文字题，请改用逐题预览');
  }
  return {...plan,data};
}
async function scan(current){
  if(plans.length && !confirm('重新扫描会清除面板内的修改，继续吗？'))return;
  plans=[];single=current;render();
  const found=[];
  if(single)found.push({group:'当前问卷',data:snapshot(readForm())});
  else {
    const available=groups.filter(g=>tabs().some(t=>txt(t).startsWith(g)));
    requireOK(available.length,'请先点击「待我评教」，再扫描');
    $('#veil').textContent='正在读取问卷，进度见右下角。可随时停止。';
    $('#veil').hidden=false;
    for(const group of available){
      await switchGroup(group);
      const keys=cards().map(cardKey);
      for(const [i,key] of keys.entries()){
        msg('读取 '+group+' '+(i+1)+'/'+keys.length+'\n'+key);
        const data=snapshot(await openCard(key));
        found.push({group,key,data});await closeBlank(data);
      }
    }
  }
  plans=found;render();
  msg('已读取 '+plans.length+' 份问卷，'+plans.reduce((n,p)=>n+p.data.people.length,0)+' 人次。仅处理已列出的对象。');
}
function prepare(){
  each((a,p)=>{
    a.target=a.field.value;
    if((a.required&&!a.target.trim())|| (a.kind==='text'&&a.target.length>300)){
      const d=a.field.closest('details');d.open=true;a.field.scrollIntoView({block:'center'});
      throw Error('请检查必填项或评语长度：'+p.name+' '+a.question);
    }
  });
}
function verify(plan,live,filled){
  const expected=plan.data;
  requireOK(expected.title===live.title&&expected.people.length===live.people.length,'问卷或人数变化');
  expected.people.forEach((p,i)=>{
    const actual=live.people[i];
    requireOK(p.name===actual.name && p.course===actual.course && p.answers.length===actual.answers.length,'课程、教师或题数发生变化');
    p.answers.forEach((a,j)=>{
      const b=actual.answers[j];
      requireOK(a.question===b.question&&a.kind===b.kind&&b.value===(filled?a.target:a.value),'题目或答案不一致：'+p.name+' 第'+(j+1)+'题');
    });
  });
}
async function fill(plan,live){
  verify(plan,live,false);
  let changes=0;
  for(const [i,p] of live.people.entries())for(const [j,a] of p.answers.entries()){
    guard();
    const v=plan.data.people[i].answers[j].target;
    if(v===a.value)continue;
    if(a.kind==='grade'){
      const c=a.controls.find(x=>txt(x.label)===v);
      requireOK(c&&!c.input.disabled&&!a.controls.some(x=>x.input.checked),'选项不可用或已有答案');
      press(c.label);
    }else{
      const el=a.controls;
      requireOK(el.isConnected&&!el.value&&!el.readOnly&&!el.disabled,'评语框不可写');
      el.focus();el.value=v;
      for(const ev of ['input','change'])el.dispatchEvent(new Event(ev,{bubbles:true}));
      el.blur();
    }
    if(++changes%12===0)await sleep(0);
  }
  await sleep(0);guard();verify(plan,readForm(),true);
}
// Only acknowledge an unambiguous submission prompt for the current form.
function promptButton(confirmed=false,completed=false){
  const modals=all('.bh-bhdialog-container .bh-modal .bh-dialog-con');
  if(modals.length){
    if(modals.length!==1)return;
    const dialog=modals[0];
    const body=all('.bh-dialog-center .bh-dialog-content',dialog);
    if(body.length!==1)return;
    const message=txt(body[0]).replace(/\s/g,'');
    const buttons=all('.bh-dialog-btnContainerBox a.bh-dialog-btn',dialog);
    const ok=buttons.filter(b=>/^(确认|确定)$/.test(txt(b)));
    if(ok.length!==1 || ok[0].getAttribute('aria-disabled')==='true')return;
    if(!confirmed && !completed && /^(确定要提交吗|是否确定提交|是否确认提交)[？?]?$/.test(message)
       && buttons.length===2 && buttons.some(b=>txt(b)==='取消'))return ok[0];
    if(!completed && /^(提交成功|评教成功)[！!。]?$/.test(message) && buttons.length===1)return ok[0];
    return;
  }
  const dialogs=all('[role=dialog],.bh-dialog,.bh-dialog-container,.jqx-window,.layui-layer,.sweet-alert')
    .filter(d=>!d.querySelector('.txwj,.pj-card') && txt(d).length<200);
  for(const d of dialogs){
    const text=txt(d);
    if(!/提交成功|评教成功|(?:确定|确认|是否).{0,12}提交/.test(text) ||
      /失败|警告|错误|异常|未填|放弃|推荐|全部|请检查|重复|不允许|无效|不足/.test(text))continue;
    const btn=all('button,a,[role=button]',d).filter(e=>/^(确定|确认|确认提交|是|好的)$/.test(txt(e)));
    if(btn.length===1)return btn[0];
  }
}
// Only handle an explicit decline inside a teacher recommendation prompt.
function favoriteWindows(){
  return all('.jqx-window').filter(box=>
    /^推荐我最喜爱的?老师$/.test(txt(box.querySelector('h3')).replace(/\s/g,'')));
}
let skipping=false,declined=new WeakSet();
function dismissFavorite(){
  if(!skipping)return false;
  const boxes=favoriteWindows();
  if(!boxes.length){declined=new WeakSet();return false}
  if(boxes.length!==1)return true;
  const buttons=all('button',boxes[0]);
  const later=buttons.filter(b=>txt(b).replace(/\s/g,'')==='暂不推荐');
  if(later.length!==1 || !buttons.some(b=>txt(b)==='推荐'))return true;
  const btn=later[0];
  if(!btn.disabled && !declined.has(btn)){
    declined.add(btn);press(btn);
  }
  return true;
}
// Decline only the navigation shortcut. Keep approved TA forms in their own group.
let deferredButton=null,taPromptSeen=false;
function assistantButton(){
  const dialogs=all('.bh-bhdialog-container .bh-modal .bh-dialog-con');
  if(dialogs.length!==1)return;
  const body=all('.bh-dialog-center .bh-dialog-content',dialogs[0]);
  if(body.length!==1 || !/^该教学班存在助教教师还未评教[，,]立即去评教吗[？?]$/.test(txt(body[0]).replace(/\s/g,'')))return;
  const buttons=all('.bh-dialog-btnContainerBox a.bh-dialog-btn',dialogs[0]);
  if(buttons.length===2 && buttons.some(b=>txt(b)==='立即评教'))
    return buttons.find(b=>txt(b)==='暂时不评');
}
function deferAssistant(){
  if(!skipping)return false;
  const later=assistantButton();
  if(!later){deferredButton=null;return false}
  if(deferredButton!==later && !later.disabled && later.getAttribute('aria-disabled')!=='true'){
    deferredButton=later;taPromptSeen=true;press(later);
  }
  return true;
}
function checkAssistantList(){
  const tab=tabs().find(t=>txt(t).startsWith('助教评教'));
  const count=tab && txt(tab).match(/\d+/);
  const active=tab?.closest('li')?.classList.contains('jqx-tabs-title-selected-top');
  if((count && +count[0]>0) || (active && cards().length))
    return '助教列表仍有待评项，请重新读取并核对，未自动追加提交。';
  if(taPromptSeen && !count)return '请在助教评教分组核对剩余任务。';
  return '';
}
async function submit(plan){
  const btn=all('footer.saveBtn a',oneForm()).filter(e=>txt(e)==='提交');
  requireOK(btn.length===1,'找不到唯一提交按钮');
  const otherKeys=plans.slice(completed+1).filter(x=>x.group===plan.group).map(x=>x.key);
  const refreshed=stable(()=>{
    if(loading()||forms().length)return false;
    const tab=tabs().find(t=>txt(t).startsWith(plan.group)&&t.closest('li').classList.contains('jqx-tabs-title-selected-top'));
    if(!tab)return false;
    const keys=cards().map(cardKey);
    if(keys.includes(plan.key)||otherKeys.some(k=>!keys.includes(k)))return false;
    if(!keys.length && !/[（(]\s*0\s*[）)]/.test(txt(tab)) && !success)return false;
    return [txt(tab),keys];
  });
  skipping=true;
  press(btn[0]);
  const seen=new Set();
  let acknowledged=false, success=false;
  await wait(()=>{
    if(favoriteWindows().length)return false;
    const ok=promptButton(acknowledged,success);
    if(ok&&!seen.has(ok)&&seen.size<2){
      const dialog=ok.closest('.bh-dialog-con');
      if(dialog){
        if(txt(dialog).includes('成功'))success=true;
        else acknowledged=true;
      }
      seen.add(ok);press(ok);return false;
    }
    if(all('.bh-bhdialog-container .bh-modal .bh-dialog-con').length)return false;
    return refreshed();
  },'无法确认提交结果，请检查弹窗和已评课程。不会自动重试。',30000);
  guard();
  requireOK(!forms().length&&tabs().some(t=>txt(t).startsWith(plan.group)&&t.closest('li').classList.contains('jqx-tabs-title-selected-top'))&&!cards().some(c=>cardKey(c)===plan.key),'请核实列表更新情况');
}
async function run(){
  requireOK(plans.length,'请先读取列表');
  const fast=plans[0].fast,grade=$('#uniform').value;
  if(fast){
    requireOK(grades.includes(grade),'请选择统一评分');
    if(!confirm('将向南大评教系统提交以下 '+plans.length+' 份问卷。空白评分统一填「'+grade+'」，保留已填内容，不写新评语。最喜爱老师均选「暂不推荐」。助教提醒选「暂时不评」，随后处理本批助教问卷。提交可能无法撤回。确认符合你的实际评价并提交吗？\n'+plans.map(p=>p.key).join('\n')))return;
    $('#veil').textContent='正在处理问卷，进度见右下角。可随时停止。';
    $('#veil').hidden=false;
  }else prepare();
  if(!single&&!fast){
    const list=plans.flatMap(x=>x.data.people.map(p=>p.name+' · '+p.course));
    const summary=new Map(grades.map(g=>[g,0]));
    let comments=0;
    each(a=>{if(a.kind==='grade')summary.set(a.target,summary.get(a.target)+1);else if(a.target.trim())comments++});
    const counts=[...summary].map(([g,n])=>g+' '+n+' 项').join('，')+'，评语 '+comments+' 条。';
    if(!confirm('将向南大评教系统正式提交 '+plans.length+' 份问卷，共 '+list.length+' 人次。\n'+counts+'\n最喜爱老师均选「暂不推荐」。助教提醒选「暂时不评」，随后处理本批助教问卷。提交后可能无法撤回。确认已核对评分和评语并提交吗？\n'+list.join('\n')))return;
  }
  taPromptSeen=false;deferredButton=null;
  let last='';
  for(const plan of plans){
    msg((single?'正在填写':'提交进度 '+completed+'/'+plans.length)+'\n'+(plan.key||''));
    if(skipping)await wait(()=>!favoriteWindows().length,'请检查最喜爱老师推荐弹窗');
    if(!single&&last!==plan.group){await switchGroup(plan.group);last=plan.group}
    const live=single?readForm():await openCard(plan.key);
    await fill(fast?targetsFor(plan,live,grade):plan,live);
    if(!single){await submit(plan);completed++}
  }
  if(skipping){
    // Give the final deferred recommendation a chance to render.
    const until=Date.now()+1200;
    await wait(()=>Date.now()>=until,'请检查推荐或助教提醒弹窗',6000);
    skipping=false;
  }
  msg(single?'已填入，请在原页面核对。未点击保存或提交。':'待评列表已移除 '+completed+' 份问卷，请在已评课程核对。'+checkAssistantList());
  plans=[];render();
}
async function job(fn){
  if(busy)return;
  busy=true;stop=false;completed=0;
  $('#edit').disabled=$('#run').disabled=true;$('#stop').hidden=false;
  const started=Date.now();
  try{
    guard();await fn();
    if(!stop)msg($('#status').textContent+' 耗时 '+((Date.now()-started)/1000).toFixed(1)+' 秒。');
  }catch(e){
    msg(e.message+'\n本轮已观察到 '+completed+' 份移出列表。请核对当前页面后再操作。');
  }finally{deferredButton=null;skipping=false;declined=new WeakSet();$('#veil').hidden=true;busy=false;$('#edit').disabled=$('#run').disabled=false;$('#stop').hidden=true}
}
function launch(){
  $('#badge').click();
  if(busy || plans.length)return;
  if(forms().length) return job(()=>scan(true));
  if(tabs().length) return job(quick);
  msg('请点击网站的「待我评教」，待列表出现后再次点击工具栏图标。');
}
if(typeof chrome!=='undefined' && chrome.runtime?.id){
  chrome.runtime.onMessage.addListener((request,sender,reply)=>{
    if(sender.id!==chrome.runtime.id || request?.type!=='nju-start')return;
    reply({ready:true});
    launch();
  });
}
$('#quick').onclick=()=>job(quick);
$('#scan').onclick=()=>job(()=>scan(false));
$('#single').onclick=()=>job(()=>scan(true));
$('#run').onclick=()=>job(run);
$('#stop').onclick=()=>{stop=true;msg('正在停止，已发出的提交无法撤回。')};
$('#grade').onchange=()=>{
  const v=$('#grade').value;
  if(v && confirm('将所有未锁定的评分改为「'+v+'」，包括面板中手动修改的评分。继续吗？'))
    each(a=>{if(!a.value&&a.kind==='grade')a.field.value=v});
  $('#grade').value='';
};
$('#apply').onclick=()=>each((a,p)=>{
  if(a.kind==='text'&&!a.field.value)a.field.value=$('#comment').value.replaceAll('{老师}',()=>p.name).replaceAll('{课程}',()=>p.course);
});
$('#reset').onclick=()=>{if(confirm('放弃面板内的修改，将原空白评分恢复为「很好」并保留网站原答案？'))render()};
$('#badge').onclick=()=>{$('main').hidden=false;$('#badge').hidden=true};
$('#hide').onclick=()=>{$('main').hidden=true;$('#badge').hidden=false};
})();
