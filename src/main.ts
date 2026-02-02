import './style.css';
import * as THREE from 'three';
import { Water } from './water';
import { Boat, type BoatType } from './boat';
import { Track } from './track';
import { AIBoat } from './ai';
import { AudioManager } from './audio';
import { ParticleSystem } from './particles';

// Game State
type GameState = 'menu' | 'countdown' | 'racing' | 'finished';

class OceanStormRacing {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private water: Water;
  private playerBoat: Boat;
  private aiBoats: AIBoat[] = [];
  private track: Track;
  private particles: ParticleSystem;
  private audio: AudioManager;

  private gameState: GameState = 'menu';
  private selectedBoatType: BoatType = 'speedboat';
  private clock: THREE.Clock;

  // Race state
  private raceStartTime: number = 0;
  private currentLapTime: number = 0;
  private bestLapTime: number = Infinity;
  private totalRaceTime: number = 0;
  private currentLap: number = 1;
  private totalLaps: number = 3;

  // Input state
  private keys: { [key: string]: boolean } = {};

  // DOM Elements
  private hud!: HTMLElement;
  private minimap!: HTMLElement;
  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private startScreen!: HTMLElement;
  private countdown!: HTMLElement;
  private raceComplete!: HTMLElement;

  // Camera settings
  private cameraOffset = new THREE.Vector3(0, 8, 20);
  private cameraLookOffset = new THREE.Vector3(0, 0, -20);

  constructor() {
    // Initialize Three.js
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.getElementById('game-canvas') as HTMLCanvasElement,
      antialias: true,
      alpha: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.5;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x001133);
    this.scene.fog = new THREE.FogExp2(0x001133, 0.0008);

    // Camera
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 10000);
    this.camera.position.set(0, 50, 100);

    // Clock
    this.clock = new THREE.Clock();

    // Initialize systems
    this.water = new Water(this.scene);
    this.track = new Track(this.scene);
    this.particles = new ParticleSystem(this.scene);
    this.audio = new AudioManager();

    // Create player boat
    this.playerBoat = new Boat(this.scene, this.selectedBoatType, 0x00aaff);

    // Create AI boats
    this.createAIBoats();

    // Setup lighting
    this.setupLighting();

    // Setup environment
    this.setupEnvironment();

    // Get DOM elements
    this.initDOMElements();

    // Setup events
    this.setupEvents();

    // Start animation loop
    this.animate();
  }

  private initDOMElements(): void {
    this.hud = document.getElementById('hud')!;
    this.minimap = document.getElementById('minimap')!;
    this.minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.startScreen = document.getElementById('start-screen')!;
    this.countdown = document.getElementById('countdown')!;
    this.raceComplete = document.getElementById('race-complete')!;

    // Setup boat selection
    const boatOptions = document.querySelectorAll('.boat-option');
    boatOptions.forEach(option => {
      option.addEventListener('click', () => {
        boatOptions.forEach(o => o.classList.remove('selected'));
        option.classList.add('selected');
        this.selectedBoatType = option.getAttribute('data-boat') as BoatType;
      });
    });

    // Start button
    document.getElementById('start-btn')!.addEventListener('click', () => {
      this.startRace();
    });

    // Restart button
    document.getElementById('restart-btn')!.addEventListener('click', () => {
      this.restartRace();
    });

    // Menu button
    document.getElementById('menu-btn')!.addEventListener('click', () => {
      this.showMenu();
    });

    // Audio toggle
    document.getElementById('audio-toggle')!.addEventListener('click', () => {
      const isPlaying = this.audio.toggle();
      document.getElementById('audio-toggle')!.textContent = isPlaying ? '🔊' : '🔇';
    });
  }

  private setupEvents(): void {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') e.preventDefault();
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    // Reset on R
    window.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'r' && this.gameState === 'racing') {
        this.resetPlayerPosition();
      }
    });

    // Resize
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  private setupLighting(): void {
    // Ambient light
    const ambient = new THREE.AmbientLight(0x334466, 0.4);
    this.scene.add(ambient);

    // Directional light (sun/moon)
    const directional = new THREE.DirectionalLight(0xffffff, 1);
    directional.position.set(100, 100, 50);
    directional.castShadow = true;
    this.scene.add(directional);

    // Hemisphere light for sky/ground color bleed
    const hemisphere = new THREE.HemisphereLight(0x0066ff, 0x003366, 0.6);
    this.scene.add(hemisphere);

    // Point lights for atmosphere
    const colors = [0x00ffff, 0xff6600, 0x00ff88];
    colors.forEach((color, i) => {
      const light = new THREE.PointLight(color, 0.5, 200);
      light.position.set(
        Math.cos(i * Math.PI * 2 / 3) * 300,
        30,
        Math.sin(i * Math.PI * 2 / 3) * 300
      );
      this.scene.add(light);
    });
  }

  private setupEnvironment(): void {
    // Skybox gradient
    const skyGeo = new THREE.SphereGeometry(5000, 32, 32);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x001133) },
        bottomColor: { value: new THREE.Color(0x003366) },
        offset: { value: 400 },
        exponent: { value: 0.6 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + offset).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `,
      side: THREE.BackSide
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    // Stars
    const starsGeo = new THREE.BufferGeometry();
    const starPositions: number[] = [];
    for (let i = 0; i < 3000; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 4000 + Math.random() * 500;
      starPositions.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) + 500,
        r * Math.sin(phi) * Math.sin(theta)
      );
    }
    starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: true });
    const stars = new THREE.Points(starsGeo, starsMat);
    this.scene.add(stars);
  }

  private createAIBoats(): void {
    const aiColors = [0xff3333, 0x33ff33, 0xffff33];
    const aiTypes: BoatType[] = ['speedboat', 'hydrofoil', 'racing'];

    for (let i = 0; i < 3; i++) {
      const aiBoat = new AIBoat(this.scene, aiTypes[i], aiColors[i], this.track);
      this.aiBoats.push(aiBoat);
    }
  }

  private startRace(): void {
    // Hide start screen
    this.startScreen.classList.add('hidden');

    // Update player boat type
    this.playerBoat.setType(this.selectedBoatType);

    // Reset positions
    this.resetAllPositions();

    // Start countdown
    this.gameState = 'countdown';
    this.runCountdown();
  }

  private runCountdown(): void {
    const countdownEl = this.countdown;
    const numberEl = countdownEl.querySelector('.countdown-number')!;
    countdownEl.classList.remove('hidden');

    let count = 3;
    numberEl.textContent = count.toString();
    this.audio.playCountdown();

    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        numberEl.textContent = count.toString();
        // Reset animation
        numberEl.classList.remove('countdown-number');
        void (numberEl as HTMLElement).offsetWidth; // Force reflow
        numberEl.classList.add('countdown-number');
        this.audio.playCountdown();
      } else if (count === 0) {
        numberEl.textContent = 'GO!';
        numberEl.classList.remove('countdown-number');
        void (numberEl as HTMLElement).offsetWidth;
        numberEl.classList.add('countdown-number');
        this.audio.playStart();
      } else {
        clearInterval(interval);
        countdownEl.classList.add('hidden');
        this.beginRace();
      }
    }, 1000);
  }

  private beginRace(): void {
    this.gameState = 'racing';
    this.raceStartTime = Date.now();
    this.currentLapTime = 0;
    this.currentLap = 1;
    this.bestLapTime = Infinity;

    // Show HUD and minimap
    this.hud.classList.remove('hidden');
    this.minimap.classList.remove('hidden');

    // Start engine sounds
    this.audio.startEngine();
  }

  private finishRace(): void {
    this.gameState = 'finished';
    this.audio.stopEngine();
    this.audio.playFinish();

    // Hide HUD
    this.hud.classList.add('hidden');
    this.minimap.classList.add('hidden');

    // Calculate position
    const position = this.calculatePosition();
    const positions = ['1ST', '2ND', '3RD', '4TH'];

    // Show results
    this.raceComplete.classList.remove('hidden');
    this.raceComplete.querySelector('.final-position')!.textContent = `${positions[position - 1]} PLACE`;
    this.raceComplete.querySelector('.final-time')!.textContent = `Total Time: ${this.formatTime(this.totalRaceTime)}`;
    this.raceComplete.querySelector('.best-lap')!.textContent = `Best Lap: ${this.formatTime(this.bestLapTime)}`;
  }

  private restartRace(): void {
    this.raceComplete.classList.add('hidden');
    this.resetAllPositions();
    this.gameState = 'countdown';
    this.runCountdown();
  }

  private showMenu(): void {
    this.raceComplete.classList.add('hidden');
    this.hud.classList.add('hidden');
    this.minimap.classList.add('hidden');
    this.startScreen.classList.remove('hidden');
    this.gameState = 'menu';
    this.resetAllPositions();
  }

  private resetAllPositions(): void {
    const startPositions = this.track.getStartPositions();

    this.playerBoat.reset(startPositions[0].position, startPositions[0].rotation);

    this.aiBoats.forEach((ai, i) => {
      ai.reset(startPositions[i + 1].position, startPositions[i + 1].rotation);
    });

    this.currentLap = 1;
    this.bestLapTime = Infinity;
  }

  private resetPlayerPosition(): void {
    const checkpoint = this.track.getNearestCheckpoint(this.playerBoat.getPosition());
    this.playerBoat.reset(checkpoint.position, checkpoint.rotation);
  }

  private handleInput(_delta: number): void {
    if (this.gameState !== 'racing') return;

    const throttle = (this.keys['w'] || this.keys['arrowup']) ? 1 : (this.keys['s'] || this.keys['arrowdown']) ? -0.5 : 0;
    const steering = (this.keys['a'] || this.keys['arrowleft']) ? 1 : (this.keys['d'] || this.keys['arrowright']) ? -1 : 0;
    const boost = this.keys[' '];

    this.playerBoat.setInput(throttle, steering, boost);

    // Update engine sound based on throttle
    this.audio.updateEngine(Math.abs(throttle) + (boost ? 0.5 : 0));
  }

  private updateCamera(delta: number): void {
    if (this.gameState === 'menu') {
      // Orbit camera in menu
      const time = Date.now() * 0.0001;
      this.camera.position.x = Math.cos(time) * 150;
      this.camera.position.z = Math.sin(time) * 150;
      this.camera.position.y = 50 + Math.sin(time * 2) * 10;
      this.camera.lookAt(0, 0, 0);
      return;
    }

    // Chase camera
    const boatPos = this.playerBoat.getPosition();
    const boatRot = this.playerBoat.getRotation();

    // Calculate desired camera position
    const offset = this.cameraOffset.clone();
    offset.applyQuaternion(boatRot);

    const targetPos = boatPos.clone().add(offset);

    // Smooth camera follow
    this.camera.position.lerp(targetPos, delta * 5);

    // Look at point ahead of boat
    const lookTarget = boatPos.clone();
    const lookOffset = this.cameraLookOffset.clone();
    lookOffset.applyQuaternion(boatRot);
    lookTarget.add(lookOffset);

    const currentLook = new THREE.Vector3();
    this.camera.getWorldDirection(currentLook);
    const targetLook = lookTarget.clone().sub(this.camera.position).normalize();
    currentLook.lerp(targetLook, delta * 5);

    this.camera.lookAt(boatPos.x, boatPos.y + 2, boatPos.z);
  }

  private updateHUD(): void {
    if (this.gameState !== 'racing') return;

    // Speed
    const speed = Math.round(this.playerBoat.getSpeed() * 1.94384); // Convert to knots
    document.querySelector('.speed-value')!.textContent = speed.toString();

    // Position
    const position = this.calculatePosition();
    document.querySelector('.current-pos')!.textContent = position.toString();

    // Lap
    document.querySelector('.current-lap')!.textContent = this.currentLap.toString();

    // Timer
    const now = Date.now();
    this.currentLapTime = now - this.raceStartTime;
    document.querySelector('.lap-time')!.textContent = this.formatTime(this.currentLapTime);

    if (this.bestLapTime < Infinity) {
      document.querySelector('.best-time')!.textContent = `BEST: ${this.formatTime(this.bestLapTime)}`;
    }

    // Boost bar
    const boostPercent = this.playerBoat.getBoostAmount() * 100;
    (document.querySelector('.boost-fill') as HTMLElement).style.width = `${boostPercent}%`;
  }

  private calculatePosition(): number {
    const playerProgress = this.track.getProgress(this.playerBoat.getPosition(), this.currentLap);

    let position = 1;
    for (const ai of this.aiBoats) {
      const aiProgress = this.track.getProgress(ai.getPosition(), ai.getCurrentLap());
      if (aiProgress > playerProgress) {
        position++;
      }
    }

    return position;
  }

  private formatTime(ms: number): string {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = ms % 1000;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  }

  private updateMinimap(): void {
    if (this.gameState !== 'racing') return;

    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    const size = canvas.width;
    const center = size / 2;
    const scale = 0.15;

    // Clear
    ctx.fillStyle = 'rgba(0, 20, 40, 0.8)';
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.fill();

    // Draw track checkpoints
    const checkpoints = this.track.getCheckpoints();
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < checkpoints.length; i++) {
      const cp = checkpoints[i];
      const x = center + cp.position.x * scale;
      const y = center + cp.position.z * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw player
    const playerPos = this.playerBoat.getPosition();
    const playerX = center + playerPos.x * scale;
    const playerY = center + playerPos.z * scale;
    ctx.fillStyle = '#00aaff';
    ctx.beginPath();
    ctx.arc(playerX, playerY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Draw AI boats
    const aiColors = ['#ff3333', '#33ff33', '#ffff33'];
    this.aiBoats.forEach((ai, i) => {
      const pos = ai.getPosition();
      const x = center + pos.x * scale;
      const y = center + pos.z * scale;
      ctx.fillStyle = aiColors[i];
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private checkCheckpoints(): void {
    if (this.gameState !== 'racing') return;

    const result = this.track.checkCheckpoint(this.playerBoat.getPosition());

    if (result.lapCompleted) {
      // Lap completed
      if (this.currentLapTime < this.bestLapTime) {
        this.bestLapTime = this.currentLapTime;
      }

      this.currentLap++;
      this.raceStartTime = Date.now();

      if (this.currentLap > this.totalLaps) {
        // Race finished
        this.totalRaceTime = Date.now() - this.raceStartTime + this.currentLapTime;
        this.finishRace();
      } else {
        // Show lap notification
        this.showLapNotification(`LAP ${this.currentLap}`);
        this.audio.playLap();
      }
    }
  }

  private showLapNotification(text: string): void {
    const notification = document.createElement('div');
    notification.className = 'lap-notification';
    notification.textContent = text;
    document.body.appendChild(notification);

    setTimeout(() => notification.remove(), 1500);
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const time = this.clock.getElapsedTime();

    // Handle input
    this.handleInput(delta);

    // Update water
    this.water.update(time);

    // Update player boat
    this.playerBoat.update(delta, this.water.getWaveHeight.bind(this.water));

    // Update AI boats
    if (this.gameState === 'racing') {
      this.aiBoats.forEach(ai => {
        ai.update(delta, this.water.getWaveHeight.bind(this.water));
      });
    }

    // Update particles
    this.particles.update(delta);

    // Add wake particles
    if (this.gameState === 'racing') {
      this.particles.addWake(this.playerBoat.getPosition(), this.playerBoat.getSpeed());
      this.aiBoats.forEach(ai => {
        this.particles.addWake(ai.getPosition(), ai.getSpeed());
      });
    }

    // Check checkpoints
    this.checkCheckpoints();

    // Update camera
    this.updateCamera(delta);

    // Update HUD
    this.updateHUD();

    // Update minimap
    this.updateMinimap();

    // Render
    this.renderer.render(this.scene, this.camera);
  };
}

// Start game
new OceanStormRacing();
