// Offline fixtures only. No browser or network access.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/nju.user.js','utf8');
const uniform={add(){}};
const stub={options:[{}],replaceChildren(){},style:{},append(){},attachShadow(){return this},querySelector(s){return s==='#uniform'?uniform:this},add(){}};
let form,closed=false,clicked=0;
function element(innerText='',children={}){
  return {innerText,isConnected:true,getAttribute:()=>null,getClientRects:()=>[1],querySelectorAll:s=>children[s]||[],querySelector:s=>children[s]?.[0]};
}
const document={...element(),body:stub,createElement:()=>({...stub}),querySelectorAll:s=>s==='.txwj'&&!closed?[form]:[]};
let now=0;const route={hash:'#/xspj'};
const api=vm.runInNewContext(src.slice(0,src.indexOf("$('#scan').onclick"))+
'return {assistantButton,deferAssistant,checkAssistantList,quick,targetsFor,stable,scan,run,getPlans:()=>plans,readForm,snapshot,fill,verify,press,guard,halt(){stop=true},submit,promptButton};})();',
{confirm:()=>true,document,location:route,Option:class{},Event:class{},getComputedStyle:()=>({visibility:'visible'}),Date:{now:()=>now},setTimeout:(fn,ms)=>{now+=ms;fn()}});
function fixture(n,m){
  const qs=Array.from({length:m},(_,j)=>{
    const rows=Array.from({length:n},(_,i)=>{
      const who=element('教师'+i+'\n示例课');
      const labels=['一般','很好','较差','较好'].map(g=>{
        const input={checked:!i&&!j&&g==='一般'};
        const l=element(g,{'input[type=radio]':[input]});
        l.click=()=>{input.checked=true};return l;
      });
      const area={...element(),value:'',focus(){},blur(){},dispatchEvent(){}};
      return element('',{'.kc-js-array':[who],'label.bh-radio-label':j<m-1?labels:[],textarea:j===m-1?[area]:[]});
    });
    return element('',{'.wjzb-card-jskc':rows,'.sc-panel-thingNoImg-1-header':[element(j===m-1?'评语':'* '+j+' 单选')]});
  });
  form=element('',{'.wjzb-card':qs,'footer.saveBtn a':[{...element('提交'),click(){clicked++}}]});
  form.parentElement=element('共 '+m+' 个题目',{'.back-div':[element('测试问卷')]});
}
(async()=>{
  for(const [n,m] of [[2,12],[1,12],[8,11],[1,7]]){
    fixture(n,m);
    const data=api.snapshot(api.readForm());
    assert.equal(data.people.length,n);
    for(const p of data.people)for(const a of p.answers)a.target=a.value||(a.kind==='text'?p.name+'的评语':'较好');
    await api.fill({data},api.readForm());
    assert.equal(api.readForm().people[0].answers[0].value,'一般');
    assert.equal(api.readForm().people[n-1].answers.at(-1).value,'教师'+(n-1)+'的评语');
    assert.equal(clicked,0);
    data.people[0].name='错误';
    assert.throws(()=>api.verify({data},api.readForm(),true));
    console.log('PASS',n,m);
  }
  const orig=document.querySelectorAll;
  const popup=element('确认提交问卷？',{'button,a,[role=button]':[element('确定')]});
  document.querySelectorAll=s=>s.startsWith('[role=dialog]')?[popup]:orig(s);
  assert.ok(api.promptButton());
  popup.innerText='提交失败，是否重新提交？';assert.equal(api.promptButton(),undefined);
  popup.innerText='确认放弃评教？';assert.equal(api.promptButton(),undefined);
  let modal=null, confirmations=0, recommendation=null, declines=0, withPrompt=false;
  const showFavorite=()=>{
    route.hash='';
    recommendation=element('推荐我最喜爱老师',{
      h3:[element('推荐我最喜爱老师')],
      button:[{...element('暂不推荐'),click(){declines++;recommendation=null}},
        {...element('推荐'),click(){throw Error('unexpected recommendation')}}]
    });
  };
  const modalSelector='.bh-bhdialog-container .bh-modal .bh-dialog-con';
  function showPrompt(message){
    const confirmBtn={...element('确认'),closest:()=>modal,click(){
      if(withPrompt)showFavorite();confirmations++;tabs[group].innerText=['期末评教（0）','助教评教（0）'][group];modal=null;pending[group]=false;submitted++;closed=true;
    }};
    modal=element('提示 '+message+' 确认取消',{
      '.bh-dialog-center .bh-dialog-content':[element(message)],
      '.bh-dialog-btnContainerBox a.bh-dialog-btn':[confirmBtn,element('取消')]
    });
  }
  let group=0, pending=[true,true], submitted=0;
  closed=true;
  const tabs=['期末评教','助教评教'].map((name,k)=>({
    ...element(name+'（1）'),closest:()=>({classList:{contains:()=>group===k}}),click(){group=k}
  }));
  let opens=0,closeClicks=0,early=0;
  const enter={...element('立即评教'),click(){
    closed=false; fixture(1,group?7:12);
    const readyAt=now+900, seq=++opens;
    let clicks=0;
    const close={...element(),click(){
      if(now<readyAt){early++;return}
      closeClicks++;clicks++;
      if(seq===1 && clicks===1)return; // site ignored its first close click
      closed=true;form.isConnected=false;
    }};
    const dialog=element('',{'.bh-paper-pile-closeIcon':[close]});
    Object.defineProperty(dialog,'className',{get:()=>now<readyAt?'bh-paper-pile-dialog-intoUp':''});
    form.closest=()=>dialog;
    form.querySelector('footer.saveBtn a').click=()=>showPrompt('确定要提交吗？');
  }};
  const card=element('',{'.title':[element('问卷 待参加')],'.bpjs-item':[element('教师0--示例课')],'.card-btn':[enter]});
  document.querySelectorAll=s=>s===modalSelector?(modal?[modal]:[]):s.includes('titleContentWrapper')?tabs:s==='.ckdwpj .pj-card'&&closed&&pending[group]?[card]:orig(s);
  let taDefers=0;
  function taReminder(message='该教学班存在助教教师还未评教，立即去评教吗？',other='立即评教'){
    modal=element('警示',{
      '.bh-dialog-center .bh-dialog-content':[element(message)],
      '.bh-dialog-btnContainerBox a.bh-dialog-btn':[
        {...element(other),click(){throw Error('Unexpected navigation')}},
        {...element('暂时不评'),click(){taDefers++;modal=null}}
      ]
    });
  }
  taReminder();assert.equal(api.assistantButton().innerText,'暂时不评');
  assert.equal(api.deferAssistant(),false);assert.equal(taDefers,0);
  taReminder('确认放弃该教学班助教评教？');assert.equal(api.assistantButton(),undefined);
  taReminder(undefined,'放弃评教');assert.equal(api.assistantButton(),undefined);
  modal=null;
  for(const message of ['确定要提交吗？','是否确定提交？']){
    showPrompt(message);assert.equal(api.promptButton().innerText,'确认');
    assert.equal(api.promptButton(true),undefined);
  }
  for(const message of ['确定要放弃评教吗？','提交失败，是否确定提交？','是否确定提交全部？']){
    showPrompt(message);assert.equal(api.promptButton(),undefined);
  }
  modal=null;
  let state=false;const ready=api.stable(()=>state);assert.ok(!ready());state=['one'];assert.ok(!ready());state=['one','two'];assert.ok(!ready());assert.equal(ready().length,2);state=false;assert.ok(!ready());
  await api.scan(false);
  assert.equal(early,0);assert.equal(closeClicks,3);assert.equal(opens,2);
  console.log('PASS wait through 900ms entrance, retry lost close once, reach second questionnaire');
  assert.equal(api.getPlans().length,2);assert.equal(submitted,0);
  for(const plan of api.getPlans()){
    const answers=plan.data.people[0].answers;
    assert.equal(answers[0].field.value,'一般');
    assert.equal(answers[0].field.disabled,true);
    assert.ok(answers.slice(1,-1).every(a=>a.field.value==='很好'));
    assert.equal(answers.at(-1).field.value,'');
  }
  console.log('PASS automatic top rating, existing value, blank comment');
  await api.run();assert.equal(submitted,2);assert.equal(confirmations,2);assert.ok(closed);
  console.log('PASS simulated scan and submit across groups');
  withPrompt=true;pending=[true,true];tabs[0].innerText='期末评教（1）';tabs[1].innerText='助教评教（1）';
  const normalQuery=document.querySelectorAll;
  document.querySelectorAll=s=>s==='.jqx-window'?(recommendation?[recommendation]:[]):normalQuery(s);
  const before=opens;
  await api.quick();assert.equal(opens,before);
  await api.run();assert.equal(opens,before+2);assert.equal(declines,2);
  assert.equal(submitted,4);assert.equal(closeClicks,3);assert.equal(route.hash,'');
  assert.throws(()=>api.targetsFor({key:'问卷 · 其他人--示例课'},{people:[{name:'教师0',course:'示例课',answers:[]}]},'很好'),/教师与列表不一致/);
  console.log('PASS zero pre-opens, one open per form, two declines, blank hash');
  withPrompt=false;
  // Repeat the full two-tab scan with several questionnaires per tab.
  pending=[true,true];tabs[0].innerText='期末评教（23）';tabs[1].innerText='助教评教（8）';
  const batches=[11,8].map((n,g)=>Array.from({length:n},(_,i)=>element('',{
    '.title':[element('问卷 待参加')],'.bpjs-item':[element('教师--示例课'+i)],
    '.card-btn':[{...enter,click(){
      enter.click();
      if(g===0 && i===9){
        const dialog=form.closest();fixture(8,11);form.closest=()=>dialog;
      }
    }}]
  })));
  const prev=document.querySelectorAll;
  document.querySelectorAll=s=>s==='.ckdwpj .pj-card'&&closed?batches[group]:prev(s);
  await api.scan(false);assert.equal(api.getPlans().length,19);
  assert.equal(api.getPlans()[9].data.people.length,8);
  assert.equal(early,0);assert.equal(closeClicks,22);assert.equal(submitted,4);
  console.log('PASS 11+8 scans with no submissions and an eight-teacher form');
  // Several cards in one group, including an abbreviated roster and a late dialog.
  const left=[11,8], queues=[[],[]];withPrompt=true;
  tabs[0].innerText='期末评教（23）';tabs[1].innerText='助教评教（8）';
  let delayed=0;
  for(const g of [0,1])for(let i=0;i<left[g];i++){
    const size=g===0&&i===9?8:1;
    const course='示例课'+i;
    const row=element('',{
      '.title':[element('问卷 待参加')],
      '.bpjs-item':[element((size===8?'教师0,教师1 等':'教师0')+'--'+course)],
      '.card-btn':[{...enter,click(){
        enter.click();const dialog=form.closest();fixture(size,g?7:12);form.closest=()=>dialog;
        for(const q of form.querySelectorAll('.wjzb-card'))for(const r of q.querySelectorAll('.wjzb-card-jskc')){
          const item=r.querySelector('.kc-js-array');item.innerText+=i;
        }
        form.querySelector('footer.saveBtn a').click=()=>{
          queues[g].splice(queues[g].indexOf(row),1);left[g]--;submitted++;
          tabs[g].innerText=['期末评教','助教评教'][g]+'（'+left[g]+'）';
          closed=true;delayed=now+40;if(g===0)taReminder();
        };
      }}]
    });
    queues[g].push(row);
  }
  const previous=document.querySelectorAll;
  document.querySelectorAll=s=>{
    if(s==='.jqx-window'&&delayed&&now>=delayed){showFavorite();delayed=0}
    return s==='.ckdwpj .pj-card'&&closed?queues[group]:previous(s);
  };
  const start=opens;
  await api.quick();assert.equal(opens,start);await api.run();
  assert.equal(opens-start,19);assert.equal(declines,21);assert.equal(submitted,23);
  assert.deepEqual(left,[0,0]);console.log('PASS 19 single-pass forms including 8 teachers and 19 delayed prompts');
  assert.equal(taDefers,11);assert.equal(api.checkAssistantList(),'');
  tabs[1].innerText='助教评教（1）';assert.match(api.checkAssistantList(),/仍有待评/);
  console.log('PASS 11 TA reminders deferred, 8 TA forms completed once, pending TA warning, negative cases');
  api.halt();assert.throws(()=>api.guard());
  console.log('PASS stop, prompts, mismatch, preservation');
})().catch(e=>{console.error(e);process.exitCode=1});

async function toolbarTest(){
  const manifest=JSON.parse(fs.readFileSync(__dirname+'/manifest.json','utf8'));
  let click,opened=0,sent=0;
  const chrome={action:{onClicked:{addListener:f=>click=f}},runtime:{getURL:s=>s},tabs:{
    async sendMessage(id,msg){assert.equal(msg.type,'nju-start');sent++;if(id===1)return {ready:true};throw Error('no receiver')},
    async create({url}){assert.equal(url,'help.html');opened++}
  }};
  vm.runInNewContext(fs.readFileSync(__dirname+'/'+manifest.background.service_worker,'utf8'),{chrome});
  await click({id:1});assert.equal(opened,0);
  await click({id:2});assert.equal(opened,1);assert.equal(sent,2);
  console.log('PASS toolbar message and help fallback');
}
toolbarTest().catch(e=>{console.error(e);process.exitCode=1});
