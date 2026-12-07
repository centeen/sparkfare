let rec = null;
let micOn = false;
let micLocal = false;

export function stopMic() {
  try {
    if (rec && micOn) rec.stop();
  } catch (e) {}
}

export function initMic() {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const n = document.getElementById('micNote');
  if (!SR || !n) return;
  try {
    if (SR.available) {
      SR.available({ langs: ['en-US'], processLocally: true })
        .then((r) => {
          if (r === 'available') {
            micLocal = true;
            n.textContent = 'Type it or say it. Speech turns into text on this device.';
          }
        })
        .catch(() => {});
    }
  } catch (e) {}
}

export function toggleMic(toast) {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const tellIn = document.getElementById('tellIn');
  if (!SR) {
    toast("Your browser can't take speech here. Type instead.");
    if (tellIn) tellIn.focus();
    return;
  }
  if (micOn) {
    if (rec) rec.stop();
    return;
  }
  try {
    rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    if (micLocal) rec.processLocally = true;
  } catch (e) {
    toast("Speech isn't available here. Type instead.");
    return;
  }
  const box = tellIn;
  const base = box && box.value ? box.value.replace(/\s*$/, ' ') : '';
  rec.onresult = (e) => {
    let s = '';
    for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
    if (box) box.value = base + s;
  };
  rec.onerror = (e) => {
    toast(e.error === 'not-allowed' ? 'Microphone blocked here. Type instead.' : "Couldn't hear that. Type instead.");
  };
  rec.onend = () => {
    micOn = false;
    const btn = document.getElementById('micBtn');
    const lbl = document.getElementById('micL');
    if (btn) btn.classList.remove('on');
    if (lbl) lbl.textContent = 'Say it';
  };
  try {
    rec.start();
    micOn = true;
    const btn = document.getElementById('micBtn');
    const lbl = document.getElementById('micL');
    const note = document.getElementById('micNote');
    if (btn) btn.classList.add('on');
    if (lbl) lbl.textContent = 'Tap to stop';
    if (!micLocal && note) note.textContent = "Your browser's speech service turns it into text. Sparkfare never gets the audio.";
  } catch (e) {
    toast("Speech isn't available here. Type instead.");
  }
}
