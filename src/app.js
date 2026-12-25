// app.js - translator app logic
// sparsh shukla · pinnacle labs internship 2026
// Translation runs in the browser via free public endpoints, no API key:
//   primary  - MyMemory (api.mymemory.translated.net)
//   fallback - Google Translate unofficial endpoint (translate_a/single)

var LANG_CODES = {
  'English':'en','Hindi':'hi','Spanish':'es','French':'fr','German':'de','Arabic':'ar',
  'Chinese (Simplified)':'zh-CN','Japanese':'ja','Korean':'ko','Portuguese':'pt','Russian':'ru',
  'Italian':'it','Dutch':'nl','Turkish':'tr','Bengali':'bn','Urdu':'ur','Tamil':'ta','Telugu':'te',
  'Marathi':'mr','Gujarati':'gu','Punjabi':'pa','Kannada':'kn','Malayalam':'ml','Odia':'or',
  'Swedish':'sv','Norwegian':'no','Danish':'da','Finnish':'fi','Greek':'el','Polish':'pl',
  'Ukrainian':'uk','Hebrew':'he','Thai':'th','Vietnamese':'vi','Indonesian':'id','Malay':'ms','Swahili':'sw'
};
var CODE_TO_NAME = {};
Object.keys(LANG_CODES).forEach(function(n){ CODE_TO_NAME[LANG_CODES[n]] = n; });

function codeForName(name){ return (!name || name==='auto') ? name : (LANG_CODES[name] || name); }
function nameForCode(code){
  if(!code) return '';
  if(CODE_TO_NAME[code]) return CODE_TO_NAME[code];
  return CODE_TO_NAME[String(code).split(/[-_]/)[0]] || code;
}

let translationHistory = [];
let lastTranslation = '';
let lastDetectedCode = '';
let lastDetectedName = '';
let translateSeq = 0;

window.onload = function(){
  document.getElementById('inputText').addEventListener('input', function(){
    let len = this.value.length;
    document.getElementById('charCount').textContent = len + ' / 3000';
    document.getElementById('charCount').style.color = len > 2700 ? '#cc0000' : '#ccc';
  });

  document.getElementById('swapBtn').onclick = function(){
    let fromSel = document.getElementById('fromLang');
    let toSel = document.getElementById('toLang');
    let fromVal = fromSel.value;
    let toVal = toSel.value;
    if(fromVal === 'auto'){
      if(lastDetectedName && Array.from(fromSel.options).some(function(o){ return o.value === lastDetectedName; })){
        fromVal = lastDetectedName;
      } else {
        showError('Pick a specific source language before swapping, or translate once with Auto Detect first.');
        return;
      }
    }
    let outputText = lastTranslation;
    fromSel.value = toVal;
    toSel.value = fromVal;
    if(outputText){
      document.getElementById('inputText').value = outputText;
      document.getElementById('inputText').dispatchEvent(new Event('input'));
      clearOutput();
    }
  };

  document.getElementById('clearBtn').onclick = function(){
    document.getElementById('inputText').value = '';
    document.getElementById('charCount').textContent = '0 / 3000';
    lastDetectedCode = ''; lastDetectedName = '';
    clearOutput(); hideError();
  };

  document.getElementById('pasteBtn').onclick = async function(){
    try{
      let text = await navigator.clipboard.readText();
      document.getElementById('inputText').value = text;
      document.getElementById('inputText').dispatchEvent(new Event('input'));
    }catch(e){
      showError('Could not access the clipboard. Please paste manually with Ctrl+V / Cmd+V.');
    }
  };

  document.getElementById('copyBtn').onclick = function(){
    if(!lastTranslation) return;
    let btn = document.getElementById('copyBtn');
    let done = function(){ btn.textContent = '✅'; setTimeout(function(){ btn.textContent = '📋'; }, 2000); };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(lastTranslation).then(done).catch(function(){ if(fallbackCopy(lastTranslation)) done(); });
    } else if(fallbackCopy(lastTranslation)){ done(); }
  };

  document.getElementById('listenInputBtn').onclick = function(){
    let text = document.getElementById('inputText').value.trim();
    if(!text) return;
    let fromVal = document.getElementById('fromLang').value;
    speakText(text, fromVal === 'auto' ? lastDetectedCode : codeForName(fromVal));
  };

  document.getElementById('listenOutputBtn').onclick = function(){
    if(!lastTranslation) return;
    speakText(lastTranslation, codeForName(document.getElementById('toLang').value));
  };

  document.getElementById('translateBtnBottom').onclick = translate;
  document.getElementById('translateBtn').onclick = translate;

  document.getElementById('clearHistoryBtn').onclick = function(){
    translationHistory = []; renderHistory();
  };

  document.getElementById('inputText').addEventListener('keydown', function(e){
    if((e.ctrlKey || e.metaKey) && e.key === 'Enter') translate();
  });
};

function fallbackCopy(text){
  try{
    let ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }catch(e){ return false; }
}

// split long text into sentence-sized chunks so no single request is huge
function chunkText(text, maxLen){
  maxLen = maxLen || 450;
  let pieces = text.match(/[^.!?\n।]+(?:[.!?\n।]+|$)/g) || [text];
  let chunks = [], current = '';
  pieces.forEach(function(piece){
    piece = piece.trim();
    if(!piece) return;
    if(piece.length > maxLen){
      if(current){ chunks.push(current); current = ''; }
      for(let i = 0; i < piece.length; i += maxLen) chunks.push(piece.slice(i, i + maxLen));
      return;
    }
    if(current && (current + ' ' + piece).length > maxLen){ chunks.push(current); current = piece; }
    else { current = current ? current + ' ' + piece : piece; }
  });
  if(current) chunks.push(current);
  return chunks.length ? chunks : [text];
}

async function fetchJson(url, timeoutMs){
  let controller = new AbortController();
  let timer = setTimeout(function(){ controller.abort(); }, timeoutMs || 12000);
  try{
    let response = await fetch(url, { signal: controller.signal });
    if(!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}

// fromCode may be 'autodetect'; returns { text, detectedCode }
async function translateWithMyMemory(text, fromCode, toCode){
  let chunks = chunkText(text);
  let out = [], detectedCode = '';
  for(let chunk of chunks){
    let url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(chunk) +
              '&langpair=' + encodeURIComponent(fromCode + '|' + toCode);
    let data = await fetchJson(url);
    if(String(data.responseStatus) !== '200') throw new Error('MyMemory status ' + data.responseStatus);
    if(data.quotaFinished) throw new Error('MyMemory free quota finished');
    let translated = ((data.responseData || {}).translatedText || '').trim();
    if(!translated) throw new Error('MyMemory returned an empty translation');
    if(data.responseData.detectedLanguage) detectedCode = data.responseData.detectedLanguage;
    out.push(translated);
  }
  return { text: out.join(' '), detectedCode: detectedCode };
}

// fromCode may be 'auto'; returns { text, detectedCode }
async function translateWithGoogle(text, fromCode, toCode){
  let chunks = chunkText(text);
  let out = [], detectedCode = '';
  for(let chunk of chunks){
    let url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
              encodeURIComponent(fromCode) + '&tl=' + encodeURIComponent(toCode) +
              '&dt=t&q=' + encodeURIComponent(chunk);
    let data = await fetchJson(url);
    if(!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('Unexpected Google response');
    let translated = data[0].map(function(seg){ return seg && seg[0] ? seg[0] : ''; }).join('');
    if(!translated.trim()) throw new Error('Google returned an empty translation');
    if(typeof data[2] === 'string') detectedCode = data[2];
    out.push(translated);
  }
  return { text: out.join(' '), detectedCode: detectedCode };
}

async function translate(){
  let inputText = document.getElementById('inputText').value.trim();
  let fromLang = document.getElementById('fromLang').value;
  let toLang = document.getElementById('toLang').value;

  if(!inputText){ showError('Please enter some text to translate.'); return; }
  let toCode = codeForName(toLang);
  let fromCode = fromLang === 'auto' ? null : codeForName(fromLang);
  if(fromCode && fromCode === toCode){
    showError('Source and target languages are the same. Please pick different languages.');
    return;
  }

  let seq = ++translateSeq;
  hideError();
  setLoading(true);
  lastTranslation = '';
  lastDetectedCode = ''; lastDetectedName = '';

  let result = null, provider = '', firstError = null;
  try{
    result = await translateWithMyMemory(inputText, fromLang === 'auto' ? 'autodetect' : fromCode, toCode);
    provider = 'MyMemory';
  }catch(e){
    firstError = e;
    try{
      result = await translateWithGoogle(inputText, fromLang === 'auto' ? 'auto' : fromCode, toCode);
      provider = 'Google Translate';
    }catch(e2){
      if(seq !== translateSeq) return;
      setLoading(false);
      document.getElementById('outputText').innerHTML =
        '<span class="output-placeholder">Something went wrong — see the message below and try again.</span>';
      showError('Translation failed (' + (firstError ? firstError.message : 'network') + '; ' + e2.message +
                '). The free translation services may be busy or rate-limited — please wait a moment and try again.');
      console.error(firstError, e2);
      return;
    }
  }

  if(seq !== translateSeq) return; // a newer translation started meanwhile

  let translatedText = result.text.trim();
  lastDetectedCode = result.detectedCode || '';
  lastDetectedName = fromLang === 'auto' ? nameForCode(lastDetectedCode) : '';
  lastTranslation = translatedText;

  setLoading(false);
  showOutput(translatedText, lastDetectedName, fromLang, provider);
  addToHistory(inputText, fromLang, toLang, translatedText, lastDetectedName);
}

function showOutput(text, detectedLang, fromLang, provider){
  document.getElementById('outputText').textContent = text;
  let badge = document.getElementById('detectedLang');
  if(fromLang === 'auto' && detectedLang){
    badge.textContent = 'Detected: ' + detectedLang;
    badge.style.display = 'inline-block';
  } else { badge.style.display = 'none'; }
  let note = document.getElementById('translationNote');
  note.textContent = provider ? ('Translated via ' + provider + ' (free)') : '';
  note.style.display = provider ? 'inline-block' : 'none';
}

function clearOutput(){
  lastTranslation = '';
  document.getElementById('outputText').innerHTML = '<span class="output-placeholder">Translation will appear here</span>';
  document.getElementById('detectedLang').style.display = 'none';
  document.getElementById('translationNote').style.display = 'none';
}

function addToHistory(original, fromLang, toLang, translated, detectedLang){
  let item = {
    original: original,
    translated: translated,
    from: fromLang === 'auto' ? (detectedLang || 'Auto') : fromLang,
    to: toLang,
    time: new Date().toLocaleTimeString()
  };
  translationHistory.unshift(item);
  if(translationHistory.length > 10) translationHistory.pop();
  renderHistory();
}

function renderHistory(){
  let section = document.getElementById('historySection');
  let list = document.getElementById('historyList');
  if(translationHistory.length === 0){ section.style.display = 'none'; return; }
  section.style.display = 'block';
  list.innerHTML = '';
  translationHistory.forEach(function(item){
    let origDisplay = item.original.length > 80 ? item.original.slice(0, 80) + '...' : item.original;
    let transDisplay = item.translated.length > 80 ? item.translated.slice(0, 80) + '...' : item.translated;
    let div = document.createElement('div');
    div.className = 'history-item';
    div.innerHTML =
      '<div class="history-text">' + safe(origDisplay) + '</div>' +
      '<div class="history-lang">' + safe(item.from) + ' → ' + safe(item.to) + '</div>' +
      '<div class="history-result">' + safe(transDisplay) + '</div>';
    div.style.cursor = 'pointer';
    div.onclick = function(){
      document.getElementById('inputText').value = item.original;
      document.getElementById('inputText').dispatchEvent(new Event('input'));
      let fromSel = document.getElementById('fromLang');
      let toSel = document.getElementById('toLang');
      let fromVal = LANG_CODES[item.from] ? item.from : nameForCode(item.from);
      Array.from(fromSel.options).forEach(function(o){ if(o.value === fromVal) fromSel.value = fromVal; });
      toSel.value = item.to;
      showOutput(item.translated, '', item.from, '');
      lastTranslation = item.translated;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    list.appendChild(div);
  });
}

function loadExample(text, from, to){
  document.getElementById('inputText').value = text;
  document.getElementById('inputText').dispatchEvent(new Event('input'));
  document.getElementById('fromLang').value = from;
  document.getElementById('toLang').value = to;
  clearOutput();
  hideError();
  window.scrollTo({ top: 200, behavior: 'smooth' });
}

function speakText(text, langCode){
  if(!window.speechSynthesis){
    showError('Your browser does not support text-to-speech. Try Chrome or Edge.');
    return;
  }
  window.speechSynthesis.cancel();
  let utterance = new SpeechSynthesisUtterance(text);
  if(langCode) utterance.lang = langCode;
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

function setLoading(on){
  let btn = document.getElementById('translateBtnBottom');
  let btn2 = document.getElementById('translateBtn');
  let loadingDiv = document.getElementById('outputLoading');
  let outputDiv = document.getElementById('outputText');
  btn.disabled = on;
  btn2.disabled = on;
  btn.textContent = on ? '⏳ Translating...' : '✨ Translate';
  loadingDiv.style.display = on ? 'flex' : 'none';
  outputDiv.style.display = on ? 'none' : 'block';
}

function showError(msg){
  let el = document.getElementById('errorMsg');
  el.textContent = msg;
  el.style.display = 'block';
}

function hideError(){
  document.getElementById('errorMsg').style.display = 'none';
}

function safe(str){
  if(!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
