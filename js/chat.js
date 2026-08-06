// 校史问答

var apiKey = 'sk-dc0537a542034bacac5fb2b02a1bf0e2';
var streaming = false;
var msgEl = document.getElementById('chatMessages');
var inpEl = document.getElementById('msgInput');
var sendEl = document.getElementById('sendBtn');
var statEl = document.getElementById('status');

// Key input
function showKeyBox() {
  var d = document.createElement('div');
  d.id = 'kb';
  d.innerHTML = '<div style="position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center"><div style="background:#fff;padding:30px;border-radius:12px;width:400px"><h3 style="color:#1a3a5c;margin:0 0 8px">输入 DeepSeek API Key</h3><p style="color:#888;font-size:12px;margin:0 0 14px">platform.deepseek.com 免费获取</p><input id=\"ki\" type=\"password\" placeholder=\"sk-xxx\" style=\"width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:14px;margin-bottom:12px;box-sizing:border-box\"><button onclick=\"saveKey()\" style=\"width:100%;background:#1a3a5c;color:#fff;border:none;padding:10px;border-radius:8px;font-size:15px;cursor:pointer\">确 定</button></div></div>';
  document.body.appendChild(d);
}

function saveKey() {
  var raw = document.getElementById('ki').value;
  var clean = '';
  for (var i = 0; i < raw.length; i++) {
    var c = raw.charCodeAt(i);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 95) clean += raw[i];
  }
  if (clean.length < 15) { alert('Key格式错误，应以sk-开头'); return; }
  apiKey = clean;
  document.getElementById('kb').remove();
  statEl.textContent = 'API Key 已设置';
  statEl.style.color = '#4a8';
}
// no dialog, key built-in

// Search
function search(q) {
  q = q.toLowerCase();
  var scored = [];
  for (var i = 0; i < HISTORY_DATA.length; i++) {
    var doc = HISTORY_DATA[i];
    var s = 0;
    var text = doc.title + doc.summary + doc.content + doc.tags.join(' ');
    // Full query match
    if (text.toLowerCase().indexOf(q) >= 0) s += 20;
    // Individual character bi-grams for Chinese
    if (q.length >= 2) {
      for (var k = 0; k < q.length - 1; k++) {
        var bg = q.substring(k, k + 2);
        if (text.toLowerCase().indexOf(bg) >= 0) s += 5;
      }
    }
    // Single word tokens
    var words = q.split(/[\s,.，。？?！!是的有在的了不和为与就以对到要能可]+/).filter(function(w) { return w.length >= 1; });
    for (var w = 0; w < words.length; w++) {
      if (words[w].length >= 1 && text.toLowerCase().indexOf(words[w]) >= 0) s += 3;
    }
    if (s > 0) scored.push({ doc: doc, score: s });
  }
  scored.sort(function(a, b) { return b.score - a.score; });
  return scored.slice(0, 4).map(function(s) { return s.doc; });
}

// Send message
async function sendMsg() {
  if (streaming) return;
  if (!apiKey) { showKeyBox(); return; }
  var q = inpEl.value.trim();
  if (!q) return;

  addBubble('user', q);
  inpEl.value = '';
  streaming = true;
  sendEl.disabled = true;

  var docs = search(q);
  var ctx = '（未找到相关资料）';
  if (docs.length > 0) {
    ctx = docs.map(function(d, i) {
      return '[参考' + (i+1) + '] ' + d.title + ' (' + d.year + '年)\n' + d.content;
    }).join('\n\n');
  }

  var loadId = addBubble('loading', '检索校史中...');

  try {
    var resp = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: '你是北科大校史助手。只根据以下资料回答，不知道就说不知道。\\n\\n资料：\\n' + ctx },
          { role: 'user', content: q }
        ],
        stream: false, temperature: 0.3, max_tokens: 1024
      })
    });

    document.getElementById(loadId).remove();
    if (!resp.ok) {
      if (resp.status === 401) throw new Error('API Key 无效');
      throw new Error('HTTP ' + resp.status);
    }

    var data = await resp.json();
    var answer = data.choices[0].message.content;
    addBubble('bot', answer);

  } catch(e) {
    var el = document.getElementById(loadId);
    if (el) el.remove();
    addBubble('bot', '请求失败: ' + e.message);
  }

  streaming = false;
  sendEl.disabled = false;
  msgEl.scrollTop = msgEl.scrollHeight;
}

function askQuick(q) { inpEl.value = q; sendMsg(); }

function addBubble(role, text) {
  var id = 'm-' + Date.now() + '-' + Math.random().toString(36).substr(2,4);
  var d = document.createElement('div');
  d.id = id; d.className = 'msg ' + role; d.textContent = text;
  msgEl.appendChild(d);
  msgEl.scrollTop = msgEl.scrollHeight;
  return id;
}

statEl.style.cursor = 'pointer';
statEl.title = '点击更换API Key';
statEl.onclick = function() { apiKey = ''; showKeyBox(); };
