import * as THREE from 'three';

export type BoatType = 'speedboat' | 'hydrofoil' | 'racing';

export interface BoatConfig {
  maxSpeed: number;
  acceleration: number;
  handling: number;
  boostMultiplier: number;
  boostDuration: number;
  boostRecharge: number;
  mass: number;
  drag: number;
}

export const BOAT_CONFIGS: Record<BoatType, BoatConfig> = {
  speedboat: {
    maxSpeed: 45,
    acceleration: 25,
    handling: 2.5,
    boostMultiplier: 1.8,
    boostDuration: 3,
    boostRecharge: 5,
    mass: 1.0,
    drag: 0.98
  },
  hydrofoil: {
    maxSpeed: 38,
    acceleration: 30,
    handling: 3.5,
    boostMultiplier: 1.6,
    boostDuration: 2.5,
    boostRecharge: 4,
    mass: 0.8,
    drag: 0.99
  },
  racing: {
    maxSpeed: 42,
    acceleration: 28,
    handling: 3.0,
    boostMultiplier: 2.0,
    boostDuration: 2,
    boostRecharge: 6,
    mass: 0.9,
    drag: 0.985
  }
};

export class Boat {
  protected mesh: THREE.Group;
  protected scene: THREE.Scene;
  protected config: BoatConfig;
  protected boatType: BoatType;

  // Physics state
  protected position: THREE.Vector3;
  protected velocity: THREE.Vector3;
  protected rotation: THREE.Quaternion;
  protected angularVelocity: number = 0;

  // Input state
  protected throttle: number = 0;
  protected steering: number = 0;
  protected isBoosting: boolean = false;

  // Boost state
  protected boostAmount: number = 1.0;
  protected boostActive: boolean = false;

  // Visual effects
  protected engineGlow: THREE.PointLight;
  protected boostTrail: THREE.Mesh;

  constructor(scene: THREE.Scene, type: BoatType, color: number) {
    this.scene = scene;
    this.boatType = type;
    this.config = { ...BOAT_CONFIGS[type] };

    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.rotation = new THREE.Quaternion();

    this.mesh = this.createBoatMesh(color);
    scene.add(this.mesh);

    // Engine glow
    this.engineGlow = new THREE.PointLight(color, 1, 20);
    this.engineGlow.position.set(0, 1, 3);
    this.mesh.add(this.engineGlow);

    // Boost trail
    const trailGeo = new THREE.ConeGeometry(0.3, 4, 8);
    trailGeo.rotateX(Math.PI / 2);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0
    });
    this.boostTrail = new THREE.Mesh(trailGeo, trailMat);
    this.boostTrail.position.set(0, 0.5, 4);
    this.mesh.add(this.boostTrail);
  }

  protected createBoatMesh(color: number): THREE.Group {
    const group = new THREE.Group();

    // Hull
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, -4);
    hullShape.quadraticCurveTo(2, -3, 2, 0);
    hullShape.lineTo(2, 2);
    hullShape.quadraticCurveTo(2, 3, 0, 4);
    hullShape.quadraticCurveTo(-2, 3, -2, 2);
    hullShape.lineTo(-2, 0);
    hullShape.quadraticCurveTo(-2, -3, 0, -4);

    const extrudeSettings = {
      steps: 1,
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.3,
      bevelSize: 0.3,
      bevelSegments: 3
    };

    const hullGeo = new THREE.ExtrudeGeometry(hullShape, extrudeSettings);
    hullGeo.rotateX(-Math.PI / 2);
    hullGeo.translate(0, 0.5, 0);

    const hullMat = new THREE.MeshStandardMaterial({
      color: color,
      metalness: 0.8,
      roughness: 0.2,
      envMapIntensity: 1
    });

    const hull = new THREE.Mesh(hullGeo, hullMat);
    group.add(hull);

    // Deck
    const deckGeo = new THREE.BoxGeometry(3, 0.3, 5);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x333344,
      metalness: 0.5,
      roughness: 0.5
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, 1.2, 0);
    group.add(deck);

    // Cockpit/Cabin
    const cabinGeo = new THREE.BoxGeometry(2, 1.2, 2);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x222233,
      metalness: 0.6,
      roughness: 0.3
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 1.9, -0.5);
    group.add(cabin);

    // Windshield
    const windshieldGeo = new THREE.PlaneGeometry(1.8, 0.8);
    const windshieldMat = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.7
    });
    const windshield = new THREE.Mesh(windshieldGeo, windshieldMat);
    windshield.position.set(0, 2.3, -1.5);
    windshield.rotation.x = -0.5;
    group.add(windshield);

    // Engine exhausts
    const exhaustGeo = new THREE.CylinderGeometry(0.2, 0.3, 0.8, 8);
    const exhaustMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      metalness: 0.9,
      roughness: 0.2
    });

    [-0.8, 0.8].forEach(x => {
      const exhaust = new THREE.Mesh(exhaustGeo, exhaustMat);
      exhaust.position.set(x, 1, 3.5);
      exhaust.rotation.x = Math.PI / 2;
      group.add(exhaust);
    });

    // Racing stripes based on boat type
    if (this.boatType === 'speedboat') {
      const stripeGeo = new THREE.BoxGeometry(0.2, 0.1, 6);
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.3
      });
      [-1.2, 1.2].forEach(x => {
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.set(x, 1.4, 0);
        group.add(stripe);
      });
    }

    // Hydrofoil wings
    if (this.boatType === 'hydrofoil') {
      const wingGeo = new THREE.BoxGeometry(4, 0.1, 0.8);
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0x666677,
        metalness: 0.8,
        roughness: 0.2
      });

      const frontWing = new THREE.Mesh(wingGeo, wingMat);
      frontWing.position.set(0, -0.5, -2);
      group.add(frontWing);

      const rearWing = new THREE.Mesh(wingGeo, wingMat);
      rearWing.position.set(0, -0.5, 2);
      group.add(rearWing);
    }

    // Spoiler for racing type
    if (this.boatType === 'racing') {
      const spoilerGeo = new THREE.BoxGeometry(3, 0.1, 0.5);
      const spoilerMat = new THREE.MeshStandardMaterial({
        color: 0xff3300,
        metalness: 0.7,
        roughness: 0.3
      });
      const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
      spoiler.position.set(0, 2.5, 2.5);
      group.add(spoiler);

      // Spoiler supports
      const supportGeo = new THREE.BoxGeometry(0.1, 0.6, 0.1);
      [-1.2, 1.2].forEach(x => {
        const support = new THREE.Mesh(supportGeo, spoilerMat);
        support.position.set(x, 2.2, 2.5);
        group.add(support);
      });
    }

    // Lights
    const lightGeo = new THREE.SphereGeometry(0.15, 8, 8);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    [-0.8, 0.8].forEach(x => {
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.set(x, 1.5, -3.5);
      group.add(light);
    });

    return group;
  }

  setType(type: BoatType): void {
    this.boatType = type;
    this.config = { ...BOAT_CONFIGS[type] };

    // Recreate mesh with new type
    this.scene.remove(this.mesh);
    const color = (this.mesh.children[0] as THREE.Mesh).material;
    const colorValue = color instanceof THREE.MeshStandardMaterial ? color.color.getHex() : 0x00aaff;
    this.mesh = this.createBoatMesh(colorValue);
    this.scene.add(this.mesh);

    // Re-add engine glow
    this.engineGlow = new THREE.PointLight(colorValue, 1, 20);
    this.engineGlow.position.set(0, 1, 3);
    this.mesh.add(this.engineGlow);

    // Re-add boost trail
    const trailGeo = new THREE.ConeGeometry(0.3, 4, 8);
    trailGeo.rotateX(Math.PI / 2);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0
    });
    this.boostTrail = new THREE.Mesh(trailGeo, trailMat);
    this.boostTrail.position.set(0, 0.5, 4);
    this.mesh.add(this.boostTrail);
  }

  setInput(throttle: number, steering: number, boost: boolean): void {
    this.throttle = throttle;
    this.steering = steering;
    this.isBoosting = boost && this.boostAmount > 0;
  }

  update(delta: number, getWaveHeight: (x: number, z: number) => number): void {
    // Update boost
    if (this.isBoosting && this.boostAmount > 0) {
      this.boostAmount -= delta / this.config.boostDuration;
      this.boostActive = true;
    } else {
      this.boostActive = false;
      this.boostAmount = Math.min(1.0, this.boostAmount + delta / this.config.boostRecharge);
    }

    // Calculate forward direction
    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyQuaternion(this.rotation);

    // Calculate speed multiplier
    const speedMultiplier = this.boostActive ? this.config.boostMultiplier : 1.0;
    const maxSpeed = this.config.maxSpeed * speedMultiplier;

    // Apply acceleration
    if (this.throttle !== 0) {
      const acceleration = forward.clone().multiplyScalar(
        this.throttle * this.config.acceleration * delta
      );
      this.velocity.add(acceleration);
    }

    // Apply drag
    this.velocity.multiplyScalar(this.config.drag);

    // Clamp speed
    const speed = this.velocity.length();
    if (speed > maxSpeed) {
      this.velocity.normalize().multiplyScalar(maxSpeed);
    }

    // Apply steering (only when moving)
    if (speed > 0.5) {
      const steerAmount = this.steering * this.config.handling * delta * (speed / maxSpeed);
      this.angularVelocity += steerAmount;
    }

    // Apply angular drag
    this.angularVelocity *= 0.9;

    // Update rotation
    const rotationDelta = new THREE.Quaternion();
    rotationDelta.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.angularVelocity * delta);
    this.rotation.multiply(rotationDelta);

    // Rotate velocity with boat
    this.velocity.applyQuaternion(rotationDelta);

    // Update position
    this.position.add(this.velocity.clone().multiplyScalar(delta));

    // Get water height at boat position
    const waterHeight = getWaveHeight(this.position.x, this.position.z);
    this.position.y = waterHeight + 1.0; // Boat floats above water

    // Calculate pitch and roll from wave normal
    const waveNormal = this.getWaveNormalApprox(this.position.x, this.position.z, getWaveHeight);

    // Apply pitch based on velocity and waves
    const pitchAngle = Math.atan2(waveNormal.z, waveNormal.y) * 0.5;
    const rollAngle = Math.atan2(waveNormal.x, waveNormal.y) * 0.5 - this.steering * 0.2 * (speed / maxSpeed);

    // Create pitch and roll quaternions
    const pitch = new THREE.Quaternion();
    pitch.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitchAngle);

    const roll = new THREE.Quaternion();
    roll.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rollAngle);

    // Combine rotations
    const finalRotation = this.rotation.clone();
    finalRotation.multiply(pitch);
    finalRotation.multiply(roll);

    // Update mesh
    this.mesh.position.copy(this.position);
    this.mesh.quaternion.copy(finalRotation);

    // Update visual effects
    this.updateEffects(speed, maxSpeed);
  }

  private getWaveNormalApprox(x: number, z: number, getWaveHeight: (x: number, z: number) => number): THREE.Vector3 {
    const delta = 2.0;
    const heightL = getWaveHeight(x - delta, z);
    const heightR = getWaveHeight(x + delta, z);
    const heightD = getWaveHeight(x, z - delta);
    const heightU = getWaveHeight(x, z + delta);

    return new THREE.Vector3(heightL - heightR, 2.0 * delta, heightD - heightU).normalize();
  }

  private updateEffects(_speed: number, _maxSpeed: number): void {
    // Engine glow intensity based on throttle
    this.engineGlow.intensity = 0.5 + this.throttle * 1.5;

    // Boost trail
    const trailMat = this.boostTrail.material as THREE.MeshBasicMaterial;
    if (this.boostActive) {
      trailMat.opacity = 0.8;
      this.boostTrail.scale.setScalar(1 + Math.random() * 0.3);
    } else {
      trailMat.opacity = Math.max(0, trailMat.opacity - 0.1);
    }
  }

  reset(position: THREE.Vector3, rotation: number): void {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
    this.angularVelocity = 0;
    this.boostAmount = 1.0;
    this.throttle = 0;
    this.steering = 0;

    this.mesh.position.copy(this.position);
    this.mesh.quaternion.copy(this.rotation);
  }

  getPosition(): THREE.Vector3 {
    return this.position.clone();
  }

  getRotation(): THREE.Quaternion {
    return this.rotation.clone();
  }

  getSpeed(): number {
    return this.velocity.length();
  }

  getBoostAmount(): number {
    return this.boostAmount;
  }

  getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }
}
