let audioCtx = null;
let masterGain = null;
let isPlaying = false;
let currentCleanup = null;

function makeBrownNoiseSource(audioCtx) {
  const bufferSize = 10 * audioCtx.sampleRate;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = buffer.getChannelData(0);

  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    output[i] = (lastOut + 0.02 * white) / 1.02;
    lastOut = output[i];
    output[i] *= 3.5;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

function makeWhiteNoiseSource(audioCtx) {
  const bufferSize = 2 * audioCtx.sampleRate;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

function setStatus(text) {
  document.getElementById("status").textContent = "Status: " + text;
}

function safeDisconnect(node) {
  if (!node) return;
  try {
    node.disconnect();
  } catch (e) {}
}

function stopSound() {
  if (!isPlaying) return;

  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }

  if (masterGain) {
    try {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setValueAtTime(masterGain.gain.value, audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.05);
    } catch (e) {}
  }

  const ctxToClose = audioCtx;

  isPlaying = false;
  audioCtx = null;
  masterGain = null;

  setStatus("stopped");

  if (ctxToClose) {
    setTimeout(() => {
      ctxToClose.close();
    }, 100);
  }
}

function startSound() {
  if (isPlaying) return;

  const selected = document.getElementById("soundSelect").value;

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.25;
  masterGain.connect(audioCtx.destination);

  if (selected === "campfire") {
    currentCleanup = startFire(audioCtx, masterGain);
    setStatus("playing Campfire on The Beach");
  } else if (selected === "underwaterwaves") {
    currentCleanup = startWaves(audioCtx, masterGain);
    setStatus("playing Underwater Waves");
  }
  else if (selected === "babblingbrook") {
    currentCleanup = startBrook(audioCtx, masterGain);
    setStatus("playing Babbling Brook");
  }

  isPlaying = true;
}

function startWaves(audioCtx, destination) {
  const nodes = [];
  const sources = [];
  const intervals = [];

  const waveNoise = makeBrownNoiseSource(audioCtx);
  sources.push(waveNoise);

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 700;
  lowpass.Q.value = 0.7;
  nodes.push(lowpass);

  const bandpass = audioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 500;
  bandpass.Q.value = 0.8;
  nodes.push(bandpass);

  const swellGain = audioCtx.createGain();
  swellGain.gain.value = 0.0;
  nodes.push(swellGain);

  const finalGain = audioCtx.createGain();
  finalGain.gain.value = 0.8;
  nodes.push(finalGain);

  waveNoise.connect(lowpass);
  lowpass.connect(bandpass);
  bandpass.connect(swellGain);
  swellGain.connect(finalGain);
  finalGain.connect(destination);

  waveNoise.start();

  function scheduleWave() {
    const now = audioCtx.currentTime;
    const duration = 3.5 + Math.random() * 2.0;
    const peak = 0.22 + Math.random() * 0.18;

    swellGain.gain.cancelScheduledValues(now);
    swellGain.gain.setValueAtTime(swellGain.gain.value, now);
    swellGain.gain.linearRampToValueAtTime(peak, now + duration * 0.35);
    swellGain.gain.linearRampToValueAtTime(0.04, now + duration);

    bandpass.frequency.setValueAtTime(350 + Math.random() * 250, now);
    bandpass.frequency.linearRampToValueAtTime(450 + Math.random() * 200, now + duration);

    lowpass.frequency.setValueAtTime(600 + Math.random() * 250, now);
    lowpass.frequency.linearRampToValueAtTime(900 + Math.random() * 300, now + duration);
  }

  scheduleWave();
  const waveInterval = setInterval(scheduleWave, 2600);
  intervals.push(waveInterval);

  return function cleanup() {
    intervals.forEach(clearInterval);

    sources.forEach(src => {
      try {
        src.stop();
      } catch (e) {}
      safeDisconnect(src);
    });

    nodes.forEach(safeDisconnect);
  };
}

function startFire(audioCtx, destination) {
    const nodes = [];
    const sources = [];
    let stopped = false;
  
    // Main soft fire body
    const fireNoise = makeWhiteNoiseSource(audioCtx);
    sources.push(fireNoise);
  
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 80;
    hp.Q.value = 0.7;
    nodes.push(hp);
  
    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    lp.Q.value = 0.6;
    nodes.push(lp);
  
    const bodyGain = audioCtx.createGain();
    bodyGain.gain.value = 0.08; 
    nodes.push(bodyGain);
  
    fireNoise.connect(hp);
    hp.connect(lp);
    lp.connect(bodyGain);
    bodyGain.connect(destination);
  
    fireNoise.start();
  
    const lfo = audioCtx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.18;
    sources.push(lfo);
  
    const lfoDepth = audioCtx.createGain();
    lfoDepth.gain.value = 120;
    nodes.push(lfoDepth);
  
    lfo.connect(lfoDepth);
    lfoDepth.connect(lp.frequency);
    lfo.start();
  
    // Random crackles
    const crackleTimers = [];
  
    function scheduleCrackle() {
      if (stopped) return;
  
      const now = audioCtx.currentTime;
      const delay = 0.05 + Math.random() * 0.5;
      const startTime = now + delay;
  
      const crackle = makeWhiteNoiseSource(audioCtx);
      const crackleHP = audioCtx.createBiquadFilter();
      crackleHP.type = "highpass";
      crackleHP.frequency.value = 1200 + Math.random() * 2500; 
      crackleHP.Q.value = 0.8;
  
      const crackleLP = audioCtx.createBiquadFilter();
      crackleLP.type = "lowpass";
      crackleLP.frequency.value = 6000 + Math.random() * 2000;
      crackleLP.Q.value = 0.7;
  
      const crackleGain = audioCtx.createGain();
      crackleGain.gain.value = 0.0001;
  
      crackle.connect(crackleHP);
      crackleHP.connect(crackleLP);
      crackleLP.connect(crackleGain);
      crackleGain.connect(destination);
  
      const dur = 0.008 + Math.random() * 0.03;
      const amp = 0.03 + Math.random() * 0.07; 
  
      crackleGain.gain.setValueAtTime(0.0001, startTime);
      crackleGain.gain.exponentialRampToValueAtTime(amp, startTime + 0.002);
      crackleGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
  
      crackle.start(startTime);
      crackle.stop(startTime + dur + 0.01);
  
      const cleanupTimer = setTimeout(() => {
        safeDisconnect(crackle);
        safeDisconnect(crackleHP);
        safeDisconnect(crackleLP);
        safeDisconnect(crackleGain);
      }, (delay + dur + 0.1) * 1000);
  
      crackleTimers.push(cleanupTimer);
  
      if (Math.random() < 0.25) {
        const delay2 = delay + 0.01 + Math.random() * 0.04;
  
        const crackle2 = makeWhiteNoiseSource(audioCtx);
        const hp2 = audioCtx.createBiquadFilter();
        hp2.type = "highpass";
        hp2.frequency.value = 1500 + Math.random() * 2200; 
        hp2.Q.value = 0.8;
  
        const gain2 = audioCtx.createGain();
        gain2.gain.value = 0.0001;
  
        crackle2.connect(hp2);
        hp2.connect(gain2);
        gain2.connect(destination);
  
        const start2 = now + delay2;
        const dur2 = 0.005 + Math.random() * 0.02;
        const amp2 = 0.02 + Math.random() * 0.04; 
  
        gain2.gain.setValueAtTime(0.0001, start2);
        gain2.gain.exponentialRampToValueAtTime(amp2, start2 + 0.0015);
        gain2.gain.exponentialRampToValueAtTime(0.0001, start2 + dur2);
  
        crackle2.start(start2);
        crackle2.stop(start2 + dur2 + 0.01);
  
        const cleanupTimer2 = setTimeout(() => {
          safeDisconnect(crackle2);
          safeDisconnect(hp2);
          safeDisconnect(gain2);
        }, (delay2 + dur2 + 0.1) * 1000);
  
        crackleTimers.push(cleanupTimer2);
      }
  
      const nextTimer = setTimeout(scheduleCrackle, 60 + Math.random() * 220);
      crackleTimers.push(nextTimer);
    }
  
    scheduleCrackle();
  
    return function cleanup() {
      stopped = true;
  
      crackleTimers.forEach(clearTimeout);
  
      sources.forEach(src => {
        try {
          src.stop();
        } catch (e) {}
        safeDisconnect(src);
      });
  
      nodes.forEach(safeDisconnect);
    };
  }

  function startBrook(audioCtx, destination) {
    const nodes = [];
    const sources = [];
  
    const noise1 = makeBrownNoiseSource(audioCtx);
    sources.push(noise1);
  
    const noise2 = makeBrownNoiseSource(audioCtx);
    sources.push(noise2);
  
    const lpfMain = audioCtx.createBiquadFilter();
    lpfMain.type = "lowpass";
    lpfMain.frequency.value = 400;
    nodes.push(lpfMain);
  
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 500;
    hp.Q.value = 1 / 0.03;
    nodes.push(hp);
  
    const outGain = audioCtx.createGain();
    outGain.gain.value = 0.12;
    nodes.push(outGain);
  
    const lpfControl = audioCtx.createBiquadFilter();
    lpfControl.type = "lowpass";
    lpfControl.frequency.value = 14;
    nodes.push(lpfControl);
  
    const controlScale = audioCtx.createGain();
    controlScale.gain.value = 400;
    nodes.push(controlScale);
  
    noise1.connect(lpfMain);
    lpfMain.connect(hp);
    hp.connect(outGain);
    outGain.connect(destination);
  
   
    noise2.connect(lpfControl);
    lpfControl.connect(controlScale);
    controlScale.connect(hp.frequency);
  
    noise1.start();
    noise2.start();
  
    return function cleanup() {
      sources.forEach(src => {
        try { src.stop(); } catch (e) {}
        safeDisconnect(src);
      });
  
      nodes.forEach(safeDisconnect);
    };
  }

document.getElementById("startBtn").addEventListener("click", startSound);
document.getElementById("stopBtn").addEventListener("click", stopSound);