import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private points: THREE.Points;

  private maxParticles: number = 3000;
  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;

  private lastWakeTime: number = 0;
  private wakeInterval: number = 0.02;

  constructor(scene: THREE.Scene) {
    // Initialize buffers
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);

    // Create geometry
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

    // Create material
    this.material = new THREE.PointsMaterial({
      size: 1,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Create particle texture (circular gradient)
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.CanvasTexture(canvas);
    this.material.map = texture;

    // Create points mesh
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  addWake(position: THREE.Vector3, speed: number): void {
    const now = performance.now() / 1000;
    if (now - this.lastWakeTime < this.wakeInterval) return;
    this.lastWakeTime = now;

    if (speed < 5) return;

    const particleCount = Math.floor(speed / 5);

    for (let i = 0; i < particleCount; i++) {
      this.addParticle({
        position: position.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          Math.random() * 0.5,
          (Math.random() - 0.5) * 4
        )),
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          Math.random() * 5 + 2,
          (Math.random() - 0.5) * 10
        ),
        life: 1.0,
        maxLife: 1.0 + Math.random() * 0.5,
        size: 1 + Math.random() * 2,
        color: new THREE.Color().setHSL(0.55 + Math.random() * 0.05, 0.8, 0.7 + Math.random() * 0.2)
      });
    }

    // Add foam/spray particles
    if (speed > 20) {
      for (let i = 0; i < 3; i++) {
        this.addParticle({
          position: position.clone().add(new THREE.Vector3(
            (Math.random() - 0.5) * 2,
            0.5,
            Math.random() * 3
          )),
          velocity: new THREE.Vector3(
            (Math.random() - 0.5) * 5,
            Math.random() * 8 + 3,
            Math.random() * 5
          ),
          life: 1.0,
          maxLife: 0.8,
          size: 2 + Math.random() * 2,
          color: new THREE.Color(0xffffff)
        });
      }
    }
  }

  addBoostEffect(position: THREE.Vector3, direction: THREE.Vector3): void {
    for (let i = 0; i < 10; i++) {
      this.addParticle({
        position: position.clone(),
        velocity: direction.clone().multiplyScalar(-15).add(new THREE.Vector3(
          (Math.random() - 0.5) * 5,
          Math.random() * 3,
          (Math.random() - 0.5) * 5
        )),
        life: 1.0,
        maxLife: 0.5,
        size: 2 + Math.random() * 3,
        color: new THREE.Color().setHSL(0.08 + Math.random() * 0.05, 1, 0.5)
      });
    }
  }

  addSplash(position: THREE.Vector3, intensity: number = 1): void {
    const particleCount = Math.floor(20 * intensity);

    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 5 + Math.random() * 10 * intensity;

      this.addParticle({
        position: position.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 2,
          0,
          (Math.random() - 0.5) * 2
        )),
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          Math.random() * 10 + 5 * intensity,
          Math.sin(angle) * speed
        ),
        life: 1.0,
        maxLife: 1.0 + Math.random() * 0.5,
        size: 1 + Math.random() * 2 * intensity,
        color: new THREE.Color().setHSL(0.55, 0.6, 0.8)
      });
    }
  }

  private addParticle(particle: Particle): void {
    if (this.particles.length >= this.maxParticles) {
      // Remove oldest particle
      this.particles.shift();
    }
    this.particles.push(particle);
  }

  update(delta: number): void {
    const gravity = new THREE.Vector3(0, -15, 0);

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];

      // Update life
      particle.life -= delta / particle.maxLife;

      if (particle.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      // Apply gravity
      particle.velocity.add(gravity.clone().multiplyScalar(delta));

      // Apply drag
      particle.velocity.multiplyScalar(0.98);

      // Update position
      particle.position.add(particle.velocity.clone().multiplyScalar(delta));

      // Bounce off water surface
      if (particle.position.y < 0) {
        particle.position.y = 0;
        particle.velocity.y *= -0.3;
        particle.velocity.x *= 0.8;
        particle.velocity.z *= 0.8;
      }
    }

    // Update geometry buffers
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const particle = this.particles[i];
        const i3 = i * 3;

        this.positions[i3] = particle.position.x;
        this.positions[i3 + 1] = particle.position.y;
        this.positions[i3 + 2] = particle.position.z;

        const alpha = particle.life;
        this.colors[i3] = particle.color.r * alpha;
        this.colors[i3 + 1] = particle.color.g * alpha;
        this.colors[i3 + 2] = particle.color.b * alpha;

        this.sizes[i] = particle.size * particle.life;
      } else {
        // Hide unused particles
        const i3 = i * 3;
        this.positions[i3] = 0;
        this.positions[i3 + 1] = -1000;
        this.positions[i3 + 2] = 0;
        this.sizes[i] = 0;
      }
    }

    // Mark attributes as needing update
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.size.needsUpdate = true;
  }

  clear(): void {
    this.particles = [];
  }
}
