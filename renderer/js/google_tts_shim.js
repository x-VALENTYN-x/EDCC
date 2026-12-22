// Cloud Voices Shim for Electron (Google foreign voices + Edge Neural male/female voices via /api/tts)
(function () {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
  if (window.__edGoogleTtsShimLoaded) return;
  window.__edGoogleTtsShimLoaded = true;

  const CLOUD_VOICES = [
    { name: 'Neural UK English Male (Ryan) [RECOMMENDED]', lang: 'en-GB', voiceURI: 'Neural UK English Male (Ryan) [RECOMMENDED]', localService: false, default: true, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-GB-RyanNeural' },
    // Engels (vrouwelijk & mannelijk)
    { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'Google UK English Female', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'en-GB' },
    { name: 'Neural UK English Female (Sonia)', lang: 'en-GB', voiceURI: 'Neural UK English Female (Sonia)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-GB-SoniaNeural' },
    { name: 'Google US English', lang: 'en-US', voiceURI: 'Google US English', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'en-US' },
    { name: 'Neural US English Male (Guy)', lang: 'en-US', voiceURI: 'Neural US English Male (Guy)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-US-GuyNeural' },
    { name: 'Google Australian English', lang: 'en-AU', voiceURI: 'Google Australian English', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'en-AU' },
    { name: 'Neural Australian Male (William)', lang: 'en-AU', voiceURI: 'Neural Australian Male (William)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'en-AU-WilliamNeural' },
    // Nederlands & Europees (Google + mannelijke Neural-varianten)
    { name: 'Google Nederlands', lang: 'nl-NL', voiceURI: 'Google Nederlands', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'nl' },
    { name: 'Neural Nederlands Male (Maarten)', lang: 'nl-NL', voiceURI: 'Neural Nederlands Male (Maarten)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'nl-NL-MaartenNeural' },
    { name: 'Google Deutsch', lang: 'de-DE', voiceURI: 'Google Deutsch', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'de' },
    { name: 'Neural Deutsch Male (Conrad)', lang: 'de-DE', voiceURI: 'Neural Deutsch Male (Conrad)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'de-DE-ConradNeural' },
    { name: 'Google Français', lang: 'fr-FR', voiceURI: 'Google Français', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'fr' },
    { name: 'Neural Français Male (Henri)', lang: 'fr-FR', voiceURI: 'Neural Français Male (Henri)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'fr-FR-HenriNeural' },
    { name: 'Google español', lang: 'es-ES', voiceURI: 'Google español', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'es' },
    { name: 'Neural Español Male (Alvaro)', lang: 'es-ES', voiceURI: 'Neural Español Male (Alvaro)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'es-ES-AlvaroNeural' },
    { name: 'Google español de Estados Unidos', lang: 'es-US', voiceURI: 'Google español de Estados Unidos', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'es-US' },
    { name: 'Google italiano', lang: 'it-IT', voiceURI: 'Google italiano', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'it' },
    { name: 'Neural Italiano Male (Diego)', lang: 'it-IT', voiceURI: 'Neural Italiano Male (Diego)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'it-IT-DiegoNeural' },
    { name: 'Google português do Brasil', lang: 'pt-BR', voiceURI: 'Google português do Brasil', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'pt-BR' },
    { name: 'Google polski', lang: 'pl-PL', voiceURI: 'Google polski', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'pl' },
    { name: 'Google русский', lang: 'ru-RU', voiceURI: 'Google русский', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'ru' },
    { name: 'Neural Русский Male (Dmitry)', lang: 'ru-RU', voiceURI: 'Neural Русский Male (Dmitry)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'ru-RU-DmitryNeural' },
    { name: 'Google Svenska', lang: 'sv-SE', voiceURI: 'Google Svenska', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'sv' },
    { name: 'Google Türkçe', lang: 'tr-TR', voiceURI: 'Google Türkçe', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'tr' },
    // Overige wereldwijde Google-stemmen
    { name: 'Google 日本語', lang: 'ja-JP', voiceURI: 'Google 日本語', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'ja' },
    { name: 'Neural 日本語 Male (Keita)', lang: 'ja-JP', voiceURI: 'Neural 日本語 Male (Keita)', localService: false, default: false, _isCloudVoice: true, _engine: 'edge', _edgeVoice: 'ja-JP-KeitaNeural' },
    { name: 'Google 한국의', lang: 'ko-KR', voiceURI: 'Google 한국의', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'ko' },
    { name: 'Google 普通话（中国大陆）', lang: 'zh-CN', voiceURI: 'Google 普通话（中国大陆）', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'zh-CN' },
    { name: 'Google 國語（臺灣）', lang: 'zh-TW', voiceURI: 'Google 國語（臺灣）', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'zh-TW' },
    { name: 'Google हिन्दी', lang: 'hi-IN', voiceURI: 'Google हिन्दी', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'hi' },
    { name: 'Google Bahasa Indonesia', lang: 'id-ID', voiceURI: 'Google Bahasa Indonesia', localService: false, default: false, _isCloudVoice: true, _engine: 'google', _ttsLang: 'id' }
  ];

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

  synth.getVoices = function () {
    const nativeVoices = origGetVoices() || [];
    const existing = new Set(nativeVoices.map(v => v.name));
    const extra = CLOUD_VOICES.filter(v => !existing.has(v.name));
    return [...extra, ...nativeVoices];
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

    const chunks = splitChunks(utter.text, 175);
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

  setTimeout(() => { try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) {} }, 350);
  setTimeout(() => { try { synth.dispatchEvent(new Event('voiceschanged')); } catch (e) {} }, 1000);
})();