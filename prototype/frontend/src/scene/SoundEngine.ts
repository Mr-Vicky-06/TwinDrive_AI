class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  
  private isBraking = false;
  
  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Engine Loop
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60; // Idle hum
    this.engineGain.gain.value = 0; // Start muted
    
    // Lowpass filter to make it sound like a hum
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 150;
    
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    
    this.engineOsc.start();
  }

  updateEngine(speedMps: number) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    
    // speed is 0 to 20 m/s
    const targetFreq = 60 + (speedMps * 5); 
    const targetVolume = speedMps > 0 ? 0.05 : 0.02; // Very quiet background hum

    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.1);
    this.engineGain.gain.setTargetAtTime(targetVolume, this.ctx.currentTime, 0.1);
  }

  playBrake() {
    if (!this.ctx || this.isBraking) return;
    this.isBraking = true;
    
    const bufferSize = this.ctx.sampleRate * 1.0; // 1 second
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      // High pitch noise
      data[i] = Math.random() * 2 - 1; 
    }
    
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;
    
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 4000;
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.0);
    
    noiseSource.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.ctx.destination);
    
    noiseSource.start();
    
    setTimeout(() => { this.isBraking = false; }, 1000);
  }

  playChime(passed: boolean) {
    if (!this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(passed ? 523.25 : 220, this.ctx.currentTime); // C5 or A3
    if (passed) {
      osc.frequency.setValueAtTime(659.25, this.ctx.currentTime + 0.15); // E5
      osc.frequency.setValueAtTime(783.99, this.ctx.currentTime + 0.3);  // G5
    }
    
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.0);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 1.0);
  }
  
  stop() {
    if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.5);
    }
  }
}

export const soundEngine = new SoundEngine();
