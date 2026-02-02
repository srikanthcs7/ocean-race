import * as THREE from 'three';
import { Boat, type BoatType } from './boat';
import { Track, type Checkpoint } from './track';

export class AIBoat extends Boat {
  private track: Track;
  private targetCheckpoint: number = 0;
  private currentLap: number = 1;
  private difficulty: number;

  // AI behavior parameters
  private reactionTime: number;
  private accuracy: number;
  private aggressiveness: number;

  constructor(scene: THREE.Scene, type: BoatType, color: number, track: Track) {
    super(scene, type, color);
    this.track = track;

    // Randomize AI characteristics for variety
    this.difficulty = 0.7 + Math.random() * 0.3; // 0.7 - 1.0
    this.reactionTime = 0.1 + (1 - this.difficulty) * 0.2;
    this.accuracy = 0.8 + this.difficulty * 0.2;
    this.aggressiveness = 0.5 + Math.random() * 0.5;
  }

  update(delta: number, getWaveHeight: (x: number, z: number) => number): void {
    // AI decision making
    this.makeDecisions(delta);

    // Call parent update for physics
    super.update(delta, getWaveHeight);

    // Check if passed checkpoint
    this.checkCheckpointProgress();
  }

  private makeDecisions(delta: number): void {
    const checkpoints = this.track.getCheckpoints();
    const targetCP = checkpoints[this.targetCheckpoint];

    if (!targetCP) return;

    // Calculate direction to target
    const toTarget = new THREE.Vector3()
      .subVectors(targetCP.position, this.position)
      .normalize();

    // Get current forward direction
    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyQuaternion(this.rotation);

    // Calculate steering
    const cross = new THREE.Vector3().crossVectors(forward, toTarget);
    let steerAmount = cross.y;

    // Add some noise based on accuracy
    steerAmount += (Math.random() - 0.5) * (1 - this.accuracy) * 0.5;

    // Clamp steering
    steerAmount = Math.max(-1, Math.min(1, steerAmount * 3));

    // Calculate throttle
    let throttle = 1.0;

    // Distance to checkpoint
    const distanceToTarget = this.position.distanceTo(targetCP.position);

    // Slow down for turns
    if (Math.abs(steerAmount) > 0.5) {
      throttle *= 0.8;
    }

    // Look ahead for sharp turns
    const nextCheckpoint = checkpoints[(this.targetCheckpoint + 1) % checkpoints.length];
    if (nextCheckpoint && distanceToTarget < 50) {
      const turnAngle = this.calculateTurnAngle(targetCP, nextCheckpoint);
      if (turnAngle > Math.PI / 3) {
        throttle *= 0.6;
      }
    }

    // Boost logic
    let boost = false;
    if (this.boostAmount > 0.3) {
      // Use boost on straights
      if (Math.abs(steerAmount) < 0.2 && distanceToTarget > 100) {
        boost = Math.random() < this.aggressiveness * 0.1;
      }
    }

    // Apply rubber-banding based on position
    // (AI speeds up when behind, slows down when far ahead)
    const progress = this.track.getProgress(this.position, this.currentLap);
    if (progress < 0.5) {
      // Behind - speed up slightly
      throttle = Math.min(1, throttle * (1 + (1 - progress) * 0.1));
    }

    // Add reaction time delay (smoother inputs)
    const smoothing = 1 - Math.exp(-delta / this.reactionTime);

    // Set inputs
    this.setInput(
      this.throttle + (throttle - this.throttle) * smoothing,
      this.steering + (steerAmount - this.steering) * smoothing,
      boost
    );
  }

  private calculateTurnAngle(current: Checkpoint, next: Checkpoint): number {
    const currentDir = new THREE.Vector2(
      Math.cos(current.rotation),
      Math.sin(current.rotation)
    );
    const nextDir = new THREE.Vector2(
      Math.cos(next.rotation),
      Math.sin(next.rotation)
    );

    return Math.acos(currentDir.dot(nextDir));
  }

  private checkCheckpointProgress(): void {
    const checkpoints = this.track.getCheckpoints();
    const targetCP = checkpoints[this.targetCheckpoint];

    if (!targetCP) return;

    const distance = this.position.distanceTo(targetCP.position);

    if (distance < targetCP.width) {
      this.targetCheckpoint++;

      if (this.targetCheckpoint >= checkpoints.length) {
        this.targetCheckpoint = 0;
        this.currentLap++;
      }
    }
  }

  reset(position: THREE.Vector3, rotation: number): void {
    super.reset(position, rotation);
    this.targetCheckpoint = 0;
    this.currentLap = 1;
  }

  getCurrentLap(): number {
    return this.currentLap;
  }

  getTargetCheckpoint(): number {
    return this.targetCheckpoint;
  }
}
