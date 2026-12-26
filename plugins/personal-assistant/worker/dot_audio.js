(() => {
  // Another page can use this bridge by defining LUCY_SITE around it (muse_voice.py); on its own it serves the Dot page.
  const site = typeof LUCY_SITE === 'undefined' ? { origin: 'https://chatgpt.com', path: '/dots/' } : LUCY_SITE;
  if (window !== window.top || location.origin !== site.origin) return;

  const rate = 48000;
  const maxQueuedSamples = rate / 5;
  let audio;
  let microphone;
  let reader;
  let pageSound;
  let armed = false;
  let microphoneOpened = false;
  let queue = [];
  let queuedSamples = 0;
  let offset = 0;
  const remoteTracks = new Set();

  function fillMicrophone(event) {
    const output = event.outputBuffer.getChannelData(0);
    output.fill(0);
    let written = 0;
    while (written < output.length && queue.length) {
      const samples = queue[0];
      const count = Math.min(output.length - written, samples.length - offset);
      for (let i = 0; i < count; i += 1) output[written + i] = samples[offset + i] / 32768;
      written += count;
      offset += count;
      queuedSamples -= count;
      if (offset === samples.length) {
        queue.shift();
        offset = 0;
      }
    }
  }

  function forwardTrack(event) {
    const track = event.track;
    if (!armed || track.kind !== 'audio' || remoteTracks.has(track)) return;
    remoteTracks.add(track);
    pageSound.gain.value = 0;
    const source = audio.createMediaStreamSource(new MediaStream([track]));
    source.connect(reader);
    track.addEventListener('ended', () => {
      source.disconnect();
      if (remoteTracks.delete(track) && armed && !remoteTracks.size) pageSound.gain.value = 1;
    }, { once: true });
  }

  /** Everything the page says goes through one reader, so several tracks are mixed instead of sent one after another. */
  function sendVoice(frame) {
    if (!armed) return;
    const samples = frame.inputBuffer.getChannelData(0);
    const bytes = new DataView(new ArrayBuffer(samples.length * 2));
    for (let i = 0; i < samples.length; i += 1) {
      bytes.setInt16(i * 2, Math.max(-32768, Math.min(32767, samples[i] * 32768)), true);
    }
    const pcm = btoa(String.fromCharCode(...new Uint8Array(bytes.buffer)));
    void window.lucyDotOutput(pcm).catch(() => {});
  }

  const devices = navigator.mediaDevices;
  if (!devices || !window.RTCPeerConnection) return;
  const getUserMedia = devices.getUserMedia.bind(devices);
  devices.getUserMedia = (constraints) => {
    if (!location.pathname.startsWith(site.path) || !constraints?.audio) return getUserMedia(constraints);
    if (!armed || constraints.video) {
      return Promise.reject(new DOMException('There is no Telegram call to take sound from', 'NotAllowedError'));
    }
    microphoneOpened = true;
    return Promise.resolve(microphone.stream.clone());
  };

  window.RTCPeerConnection = new Proxy(window.RTCPeerConnection, {
    construct(target, args, newTarget) {
      const connection = Reflect.construct(target, args, newTarget);
      connection.addEventListener('track', forwardTrack);
      return connection;
    },
  });

  // A page may play the voice through Web Audio instead of a call connection. That sound is muted while there is a
  // remote track, so a page that does both is not heard twice.
  if (site.pageSound) {
    const taps = new WeakMap();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...rest) {
      const result = connect.call(this, target, ...rest);
      if (armed && target instanceof AudioDestinationNode && this.context instanceof AudioContext && this.context !== audio) {
        let tap = taps.get(this.context);
        if (!tap) {
          tap = this.context.createMediaStreamDestination();
          taps.set(this.context, tap);
          audio.createMediaStreamSource(tap.stream).connect(pageSound);
        }
        connect.call(this, tap);
      }
      return result;
    };
  }

  window.lucyDotAudio = {
    async arm() {
      if (armed || !location.pathname.startsWith(site.path)) return;
      audio = new AudioContext({ sampleRate: rate });
      await audio.resume();
      microphone = audio.createMediaStreamDestination();
      microphone.channelCount = 1;
      const writer = audio.createScriptProcessor(1024, 1, 1);
      writer.onaudioprocess = fillMicrophone;
      const clock = audio.createConstantSource();
      clock.offset.value = 0;
      clock.connect(writer).connect(microphone);
      clock.start();
      reader = audio.createScriptProcessor(1024, 1, 1);
      reader.onaudioprocess = sendVoice;
      // The reader's output is silence. Chrome mutes the dedicated window's ordinary playback.
      reader.connect(audio.destination);
      pageSound = audio.createGain();
      pageSound.connect(reader);
      armed = true;
    },
    write(base64) {
      if (!armed) return;
      const bytes = Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
      const samples = new Int16Array(bytes.buffer);
      if (samples.length > maxQueuedSamples) return;
      while (queuedSamples + samples.length > maxQueuedSamples) {
        queuedSamples -= queue.shift().length - offset;
        offset = 0;
      }
      queue.push(samples);
      queuedSamples += samples.length;
    },
    microphoneOpened: () => microphoneOpened,
    async stop() {
      armed = false;
      queue = [];
      queuedSamples = 0;
      offset = 0;
      microphoneOpened = false;
      remoteTracks.clear();
      if (audio && audio.state !== 'closed') await audio.close();
    },
  };
})();
