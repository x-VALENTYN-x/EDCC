// Curated English Edge Neural COVAS Voices Shim (+ Windows SAPI offline fallback)
(function () {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
  if (window.__edGoogleTtsShimLoaded) return;
  window.__edGoogleTtsShimLoaded = true;

  const CLOUD_VOICES = [
    { name: 'Neural UK English Male (Ryan) [RECOMMENDED]', lang: 'en-GB', voiceURI: 'Neural UK English Male (Ryan) [RECOMMENDED]', localService: false, default: true, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-GB-RyanNeural' },
    { name: 'Neural UK English Female (Sonia)', lang: 'en-GB', voiceURI: 'Neural UK English Female (Sonia)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-GB-SoniaNeural' },
    { name: 'Neural UK English Female (Libby)', lang: 'en-GB', voiceURI: 'Neural UK English Female (Libby)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-GB-LibbyNeural' },
    { name: 'Neural US English Male (Guy)', lang: 'en-US', voiceURI: 'Neural US English Male (Guy)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-US-GuyNeural' },
    { name: 'Neural US English Female (Aria)', lang: 'en-US', voiceURI: 'Neural US English Female (Aria)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-US-AriaNeural' },
    { name: 'Neural Australian Male (William)', lang: 'en-AU', voiceURI: 'Neural Australian Male (William)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-AU-WilliamNeural' },
    { name: 'Neural Australian Female (Natasha)', lang: 'en-AU', voiceURI: 'Neural Australian Female (Natasha)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-AU-NatashaNeural' }
  ];

  window.edResolveEdgeVoiceId = function (voiceName) {
    const clean = String(voiceName || '').trim();
    if (clean) {
      const exact = CLOUD_VOICES.find(v => v.name === clean || v._edgeVoice === clean);
      if (exact) return exact._edgeVoice;
    }
    return 'en-GB-RyanNeural';
  };

  window.edTtsPrewarm = async function (voiceName, priorityPhrases = [], backgroundPhrases = []) {
    const edgeVoice = window.edResolveEdgeVoiceId(voiceName);
    try {
      const res = await fetch('/api/tts/prewarm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voice: edgeVoice,
          priorityPhrases: Array.isArray(priorityPhrases) ? priorityPhrases : [],
          backgroundPhrases: Array.isArray(backgroundPhrases) ? backgroundPhrases : []
        })
      });
      if (!res.ok) return { ok: false };
      return await res.json();
    } catch (e) {
      return { ok: false, offline: true };
    }
  };

  const synth = window.speechSynthesis;
  const origGetVoices = synth.getVoices.bind(synth);
  const origSpeak = synth.speak.bind(synth);
  const origCancel = synth.cancel.bind(synth);

  const origVoiceDesc = Object.getOwnPropertyDescriptor(SpeechSynthesisUtterance.prototype, 'voice');
  const customVoiceMap = new WeakMap();
  Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', {
    configurable: true,
    enumerable: true,
    get() {
      if (customVoiceMap.has(this)) return customVoiceMap.get(this);
      return origVoiceDesc && origVoiceDesc.get ? origVoiceDesc.get.call(this) : null;
    },
    set(v) {
      if (v && v._isCloudVoice) {
        customVoiceMap.set(this, v);
      } else {
        customVoiceMap.delete(this);
        if (origVoiceDesc && origVoiceDesc.set) origVoiceDesc.set.call(this, v);
      }
    }
  });

  let cloudSpeaking = false;
  let currentAudio = null;
  let activeJobId = 0;
  let activeUtterance = null;

  try {
    const synthProto = Object.getPrototypeOf(synth);
    const origSpeakingDesc = Object.getOwnPropertyDescriptor(synthProto, 'speaking');
    if (origSpeakingDesc && origSpeakingDesc.get) {
      Object.defineProperty(synthProto, 'speaking', {
        configurable: true,
        get() { return cloudSpeaking || origSpeakingDesc.get.call(this); }
      });
    }
  } catch (e) {}

  function splitChunks(text, maxLen) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const out = [];
    let rest = clean;
    while (rest.length > maxLen) {
      let cut = -1;
      for (const sep of ['. ', '! ', '? ', '; ', ', ', ' ']) {
        const idx = rest.lastIndexOf(sep, maxLen);
        if (idx > Math.floor(maxLen * 0.35)) { cut = idx + sep.length; break; }
      }
      if (cut <= 0) cut = maxLen;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
    return out;
  }

  function stopCloud(fireCancel) {
    activeJobId++;
    const prev = activeUtterance;
    activeUtterance = null;
    cloudSpeaking = false;
    if (currentAudio) {
      try {
        currentAudio.onended = null;
        currentAudio.onerror = null;
        currentAudio.pause();
        currentAudio.src = '';
      } catch (e) {}
      currentAudio = null;
    }
    if (fireCancel && prev) {
      try { prev.dispatchEvent(new Event('error')); } catch (e) {}
    }
  }

  // Expose curated English Edge Neural voices first, followed only by English Windows offline fallback voices
  synth.getVoices = function () {
    const nativeVoices = origGetVoices() || [];
    const cloudNames = new Set(CLOUD_VOICES.map(v => v.name));
    const englishNative = nativeVoices.filter(v => /^en\b/i.test(String(v.lang || '')) && !cloudNames.has(v.name));
    return [...CLOUD_VOICES, ...englishNative];
  };

  synth.cancel = function () {
    stopCloud(true);
    return origCancel();
  };

  synth.speak = function (utter) {
    const v = utter && utter.voice;
    if (!v || !v._isCloudVoice) {
      return origSpeak(utter);
    }

    const maxChunkLen = v._engine === 'edge' ? 950 : 175;
    const chunks = splitChunks(utter.text, maxChunkLen);
    if (chunks.length === 0) {
      setTimeout(() => {
        try { utter.dispatchEvent(new Event('start')); } catch (e) {}
        try { utter.dispatchEvent(new Event('end')); } catch (e) {}
      }, 10);
      return;
    }

    stopCloud(false);
    const jobId = activeJobId;
    activeUtterance = utter;
    cloudSpeaking = true;
    let started = false;

    const fallbackToWindows = () => {
      if (jobId !== activeJobId) return;
      stopCloud(false);
      try {
        customVoiceMap.delete(utter);
        origSpeak(utter);
      } catch (e) {
        try { utter.dispatchEvent(new Event('end')); } catch (_) {}
      }
    };

    const playNext = (idx) => {
      if (jobId !== activeJobId) return;
      if (idx >= chunks.length) {
        cloudSpeaking = false;
        activeUtterance = null;
        currentAudio = null;
        try { utter.dispatchEvent(new Event('end')); } catch (e) {}
        return;
      }
      const url = v._engine === 'edge'
        ? '/api/tts?engine=edge&voice=' + encodeURIComponent(v._edgeVoice) + '&q=' + encodeURIComponent(chunks[idx])
        : '/api/tts?engine=google&tl=' + encodeURIComponent(v._ttsLang || 'en-GB') + '&q=' + encodeURIComponent(chunks[idx]);
      const audio = new Audio(url);
      currentAudio = audio;
      audio.volume = Math.max(0, Math.min(1, typeof utter.volume === 'number' ? utter.volume : 1));
      audio.playbackRate = Math.max(0.5, Math.min(2.0, typeof utter.rate === 'number' && utter.rate > 0 ? utter.rate : 1));
      audio.onplay = () => {
        if (jobId !== activeJobId) return;
        if (!started) {
          started = true;
          try { utter.dispatchEvent(new Event('start')); } catch (e) {}
        }
      };
      audio.onended = () => playNext(idx + 1);
      audio.onerror = () => fallbackToWindows();
      audio.play().catch(() => fallbackToWindows());
    };

    playNext(0);
  };

  setTimeout(() => { try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) {} }, 250);
  setTimeout(() => { try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) {} }, 900);
})();
