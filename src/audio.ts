export class AudioManager {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isEnabled: boolean = true;

  // Sound sources
  private engineOscillator: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineRunning: boolean = false;

  constructor() {
    // Audio context will be created on first user interaction
  }

  private initAudioContext(): void {
    if (this.audioContext) return;

    try {
      this.audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.audioContext.destination);
    } catch (e) {
      console.warn('Web Audio API not supported');
    }
  }

  toggle(): boolean {
    this.isEnabled = !this.isEnabled;

    if (this.masterGain) {
      this.masterGain.gain.value = this.isEnabled ? 0.3 : 0;
    }

    return this.isEnabled;
  }

  playCountdown(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Create a beep sound
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = 880; // A5

    gainNode.gain.setValueAtTime(0.5, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);

    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);

    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + 0.3);
  }

  playStart(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Create a "GO!" fanfare
    const frequencies = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

    frequencies.forEach((freq, i) => {
      const oscillator = this.audioContext!.createOscillator();
      const gainNode = this.audioContext!.createGain();

      oscillator.type = 'square';
      oscillator.frequency.value = freq;

      const startTime = this.audioContext!.currentTime + i * 0.05;
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.5);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain!);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.5);
    });
  }

  startEngine(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    if (this.engineRunning) return;

    // Create engine sound with multiple oscillators for richness
    this.engineOscillator = this.audioContext.createOscillator();
    this.engineGain = this.audioContext.createGain();
    this.engineFilter = this.audioContext.createBiquadFilter();

    // Main engine tone
    this.engineOscillator.type = 'sawtooth';
    this.engineOscillator.frequency.value = 80;

    // Low-pass filter for engine rumble
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 500;
    this.engineFilter.Q.value = 5;

    this.engineGain.gain.value = 0.15;

    // Connect nodes
    this.engineOscillator.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOscillator.start();
    this.engineRunning = true;

    // Add secondary oscillator for higher harmonics
    const engineOsc2 = this.audioContext.createOscillator();
    const engineGain2 = this.audioContext.createGain();

    engineOsc2.type = 'triangle';
    engineOsc2.frequency.value = 160;
    engineGain2.gain.value = 0.08;

    engineOsc2.connect(engineGain2);
    engineGain2.connect(this.masterGain);

    engineOsc2.start();

    // Store for cleanup
    (this.engineOscillator as unknown as { secondary: OscillatorNode }).secondary = engineOsc2;
    (this.engineGain as unknown as { secondary: GainNode }).secondary = engineGain2;
  }

  updateEngine(intensity: number): void {
    if (!this.engineOscillator || !this.engineGain || !this.engineFilter) return;

    // Adjust frequency based on throttle/speed
    const baseFreq = 60 + intensity * 120;
    this.engineOscillator.frequency.setTargetAtTime(baseFreq, this.audioContext!.currentTime, 0.1);

    // Adjust filter cutoff
    this.engineFilter.frequency.setTargetAtTime(300 + intensity * 800, this.audioContext!.currentTime, 0.1);

    // Adjust volume
    this.engineGain.gain.setTargetAtTime(0.1 + intensity * 0.15, this.audioContext!.currentTime, 0.1);

    // Update secondary oscillator
    const secondary = (this.engineOscillator as unknown as { secondary: OscillatorNode }).secondary;
    if (secondary) {
      secondary.frequency.setTargetAtTime(baseFreq * 2, this.audioContext!.currentTime, 0.1);
    }
  }

  stopEngine(): void {
    if (!this.engineOscillator || !this.engineGain) return;

    // Fade out
    this.engineGain.gain.setTargetAtTime(0, this.audioContext!.currentTime, 0.2);

    setTimeout(() => {
      if (this.engineOscillator) {
        this.engineOscillator.stop();

        const secondary = (this.engineOscillator as unknown as { secondary: OscillatorNode }).secondary;
        if (secondary) {
          secondary.stop();
        }
      }
      this.engineOscillator = null;
      this.engineGain = null;
      this.engineFilter = null;
      this.engineRunning = false;
    }, 300);
  }

  playLap(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Lap completion chime
    const frequencies = [783.99, 987.77, 1174.66]; // G5, B5, D6

    frequencies.forEach((freq, i) => {
      const oscillator = this.audioContext!.createOscillator();
      const gainNode = this.audioContext!.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = freq;

      const startTime = this.audioContext!.currentTime + i * 0.1;
      gainNode.gain.setValueAtTime(0.3, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain!);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.4);
    });
  }

  playFinish(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Victory fanfare
    const notes = [
      { freq: 523.25, start: 0, duration: 0.2 },
      { freq: 659.25, start: 0.15, duration: 0.2 },
      { freq: 783.99, start: 0.3, duration: 0.3 },
      { freq: 1046.50, start: 0.5, duration: 0.5 },
      { freq: 783.99, start: 0.6, duration: 0.3 },
      { freq: 1046.50, start: 0.8, duration: 0.8 }
    ];

    notes.forEach(note => {
      const oscillator = this.audioContext!.createOscillator();
      const gainNode = this.audioContext!.createGain();

      oscillator.type = 'square';
      oscillator.frequency.value = note.freq;

      const startTime = this.audioContext!.currentTime + note.start;
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      gainNode.gain.setValueAtTime(0.2, startTime + note.duration - 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + note.duration);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain!);

      oscillator.start(startTime);
      oscillator.stop(startTime + note.duration);
    });
  }

  playBoost(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Whoosh sound for boost
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    const filter = this.audioContext.createBiquadFilter();

    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(800, this.audioContext.currentTime + 0.3);

    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 2;

    gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.5);

    oscillator.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.masterGain);

    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + 0.5);
  }

  playCollision(): void {
    this.initAudioContext();
    if (!this.audioContext || !this.masterGain) return;

    // Impact sound
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(150, this.audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 0.2);

    gainNode.gain.setValueAtTime(0.4, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);

    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);

    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + 0.3);
  }
}
