// No access to browsing history or arbitrary sites.
chrome.action.onClicked.addListener(async tab => {
  if (tab.id == null) return;
  try {
    const reply = await chrome.tabs.sendMessage(tab.id, {type:'nju-start'});
    if (reply?.ready) return;
  } catch { /* Missing content script, e.g. a tab opened before installation. */ }
  await chrome.tabs.create({url:chrome.runtime.getURL('help.html')});
});

// Draw the toolbar icon locally, including on service worker restart.
function drawIcon(size) {
  const ctx=new OffscreenCanvas(size,size).getContext('2d');
  ctx.scale(size/32,size/32);
  ctx.fillStyle='#572b82';
  ctx.beginPath();ctx.roundRect(1,1,30,30,7);ctx.fill();
  ctx.strokeStyle='white';ctx.lineWidth=4;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(7,16);ctx.lineTo(13,22);ctx.lineTo(25,10);ctx.stroke();
  return ctx.getImageData(0,0,size,size);
}
if(typeof OffscreenCanvas!=='undefined'){
  chrome.action.setIcon({imageData:{16:drawIcon(16),32:drawIcon(32)}});
}
