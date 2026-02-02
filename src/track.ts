import * as THREE from 'three';

export interface Checkpoint {
  position: THREE.Vector3;
  rotation: number;
  width: number;
}

export class Track {
  private scene: THREE.Scene;
  private checkpoints: Checkpoint[] = [];
  private currentCheckpoint: number = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.createTrack();
    this.createEnvironment();
  }

  private createTrack(): void {
    // Create a circuit track with various turns
    // Track is roughly 600 units in diameter
    const trackPoints: { x: number; z: number; rotation: number }[] = [
      // Start/Finish straight
      { x: 0, z: -200, rotation: 0 },
      { x: 0, z: -100, rotation: 0 },

      // First turn (right)
      { x: 50, z: -50, rotation: -Math.PI / 4 },
      { x: 100, z: 0, rotation: -Math.PI / 2 },

      // Back straight
      { x: 150, z: 50, rotation: -Math.PI / 2 },
      { x: 200, z: 150, rotation: -Math.PI / 2 },

      // Hairpin turn
      { x: 200, z: 250, rotation: -Math.PI },
      { x: 150, z: 300, rotation: Math.PI * 3 / 4 },

      // Long sweeping left turn
      { x: 50, z: 350, rotation: Math.PI },
      { x: -100, z: 350, rotation: Math.PI },

      // Chicane
      { x: -200, z: 300, rotation: Math.PI * 3 / 4 },
      { x: -250, z: 200, rotation: Math.PI / 2 },
      { x: -200, z: 100, rotation: Math.PI / 4 },

      // Final turns back to start
      { x: -150, z: 0, rotation: 0 },
      { x: -100, z: -100, rotation: -Math.PI / 4 },
      { x: -50, z: -180, rotation: 0 },
    ];

    // Create checkpoints
    trackPoints.forEach((point, index) => {
      const checkpoint: Checkpoint = {
        position: new THREE.Vector3(point.x, 0, point.z),
        rotation: point.rotation,
        width: 60
      };
      this.checkpoints.push(checkpoint);

      // Create visual checkpoint gates
      this.createCheckpointGate(checkpoint, index === 0);

      // Create buoys along the track
      this.createBuoys(checkpoint);
    });

    // Create track boundary rope/markers
    this.createTrackBoundaries();
  }

  private createCheckpointGate(checkpoint: Checkpoint, isStartFinish: boolean): void {
    const group = new THREE.Group();

    // Gate posts
    const postGeo = new THREE.CylinderGeometry(1, 1.5, 15, 8);
    const postMat = new THREE.MeshStandardMaterial({
      color: isStartFinish ? 0xff6600 : 0x00aaff,
      metalness: 0.7,
      roughness: 0.3,
      emissive: isStartFinish ? 0xff3300 : 0x0066aa,
      emissiveIntensity: 0.5
    });

    [-checkpoint.width / 2, checkpoint.width / 2].forEach(offset => {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(offset, 7, 0);
      group.add(post);

      // Light on top
      const lightGeo = new THREE.SphereGeometry(1.5, 8, 8);
      const lightMat = new THREE.MeshBasicMaterial({
        color: isStartFinish ? 0xff6600 : 0x00ffff
      });
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.set(offset, 15, 0);
      group.add(light);

      // Point light
      const pointLight = new THREE.PointLight(
        isStartFinish ? 0xff6600 : 0x00ffff,
        2,
        50
      );
      pointLight.position.set(offset, 15, 0);
      group.add(pointLight);
    });

    // Banner for start/finish
    if (isStartFinish) {
      const bannerGeo = new THREE.BoxGeometry(checkpoint.width, 3, 0.5);
      const bannerMat = new THREE.MeshStandardMaterial({
        color: 0x222222,
        metalness: 0.5,
        roughness: 0.5
      });
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(0, 16, 0);
      group.add(banner);

      // Checkered pattern
      const checkerSize = 3;
      const checkerGeo = new THREE.PlaneGeometry(checkerSize, checkerSize);
      for (let i = 0; i < checkpoint.width / checkerSize; i++) {
        for (let j = 0; j < 1; j++) {
          const isBlack = (i + j) % 2 === 0;
          const checkerMat = new THREE.MeshBasicMaterial({
            color: isBlack ? 0x000000 : 0xffffff
          });
          const checker = new THREE.Mesh(checkerGeo, checkerMat);
          checker.position.set(
            -checkpoint.width / 2 + checkerSize / 2 + i * checkerSize,
            16,
            0.3
          );
          group.add(checker);
        }
      }
    }

    group.position.copy(checkpoint.position);
    group.rotation.y = checkpoint.rotation + Math.PI / 2;
    this.scene.add(group);
  }

  private createBuoys(checkpoint: Checkpoint): void {
    // Create buoys on both sides of the checkpoint
    const buoyGeo = new THREE.SphereGeometry(2, 16, 16);
    const buoyColors = [0xff3333, 0xffff33];

    [-1, 1].forEach((side, index) => {
      const group = new THREE.Group();

      // Main buoy sphere
      const buoyMat = new THREE.MeshStandardMaterial({
        color: buoyColors[index],
        metalness: 0.3,
        roughness: 0.7,
        emissive: buoyColors[index],
        emissiveIntensity: 0.2
      });
      const buoy = new THREE.Mesh(buoyGeo, buoyMat);
      buoy.position.y = 1;
      group.add(buoy);

      // Stripe
      const stripeGeo = new THREE.TorusGeometry(2.1, 0.3, 8, 16);
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.5,
        roughness: 0.5
      });
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 1;
      stripe.rotation.x = Math.PI / 2;
      group.add(stripe);

      // Light on top
      const lightGeo = new THREE.ConeGeometry(0.5, 1, 8);
      const lightMat = new THREE.MeshBasicMaterial({
        color: buoyColors[index]
      });
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.y = 3.5;
      group.add(light);

      // Point light
      const pointLight = new THREE.PointLight(buoyColors[index], 1, 30);
      pointLight.position.y = 4;
      group.add(pointLight);

      // Position buoy
      const offset = new THREE.Vector3(
        Math.cos(checkpoint.rotation) * (checkpoint.width / 2 + 10) * side,
        0,
        Math.sin(checkpoint.rotation) * (checkpoint.width / 2 + 10) * side
      );
      group.position.copy(checkpoint.position).add(offset);

      this.scene.add(group);
    });
  }

  private createTrackBoundaries(): void {
    // Create floating rope markers between checkpoints
    const ropePoints: THREE.Vector3[] = [];

    this.checkpoints.forEach((cp, i) => {
      const next = this.checkpoints[(i + 1) % this.checkpoints.length];

      // Add points along the outer edge
      const steps = 5;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const pos = new THREE.Vector3().lerpVectors(cp.position, next.position, t);
        // Offset to outer edge
        const angle = cp.rotation + (next.rotation - cp.rotation) * t;
        pos.x += Math.cos(angle + Math.PI / 2) * (cp.width / 2 + 15);
        pos.z += Math.sin(angle + Math.PI / 2) * (cp.width / 2 + 15);
        pos.y = 0.5;
        ropePoints.push(pos);
      }
    });

    // Create small floating markers
    ropePoints.forEach((point, i) => {
      if (i % 2 === 0) {
        const markerGeo = new THREE.SphereGeometry(0.5, 8, 8);
        const markerMat = new THREE.MeshBasicMaterial({
          color: 0x00ffff,
          transparent: true,
          opacity: 0.7
        });
        const marker = new THREE.Mesh(markerGeo, markerMat);
        marker.position.copy(point);
        this.scene.add(marker);
      }
    });
  }

  private createEnvironment(): void {
    // Create islands and obstacles around the track

    // Central island
    this.createIsland(new THREE.Vector3(0, 0, 100), 80);

    // Smaller islands
    this.createIsland(new THREE.Vector3(-300, 0, 200), 40);
    this.createIsland(new THREE.Vector3(300, 0, 100), 50);
    this.createIsland(new THREE.Vector3(-150, 0, -150), 30);
    this.createIsland(new THREE.Vector3(250, 0, 350), 35);

    // Rocks/obstacles
    this.createRocks(new THREE.Vector3(100, 0, 200), 5);
    this.createRocks(new THREE.Vector3(-50, 0, 300), 4);
    this.createRocks(new THREE.Vector3(50, 0, -50), 3);

    // Lighthouse
    this.createLighthouse(new THREE.Vector3(0, 0, 100));

    // Oil platforms in the distance
    this.createOilPlatform(new THREE.Vector3(400, 0, -200));
    this.createOilPlatform(new THREE.Vector3(-400, 0, 400));
  }

  private createIsland(position: THREE.Vector3, size: number): void {
    // Create a low-poly island
    const islandGeo = new THREE.ConeGeometry(size, size * 0.3, 8);
    const islandMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728,
      roughness: 0.9,
      metalness: 0.1,
      flatShading: true
    });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.copy(position);
    island.position.y = -size * 0.1;
    this.scene.add(island);

    // Beach/sand ring
    const beachGeo = new THREE.TorusGeometry(size * 0.9, size * 0.15, 8, 16);
    const beachMat = new THREE.MeshStandardMaterial({
      color: 0xc2b280,
      roughness: 0.95,
      metalness: 0
    });
    const beach = new THREE.Mesh(beachGeo, beachMat);
    beach.position.copy(position);
    beach.position.y = 0.5;
    beach.rotation.x = Math.PI / 2;
    this.scene.add(beach);

    // Palm trees
    const numTrees = Math.floor(size / 15);
    for (let i = 0; i < numTrees; i++) {
      const angle = (i / numTrees) * Math.PI * 2 + Math.random() * 0.5;
      const dist = size * 0.3 + Math.random() * size * 0.3;
      const treePos = position.clone();
      treePos.x += Math.cos(angle) * dist;
      treePos.z += Math.sin(angle) * dist;
      treePos.y = size * 0.1;
      this.createPalmTree(treePos);
    }
  }

  private createPalmTree(position: THREE.Vector3): void {
    const group = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 10, 8);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x8b4513,
      roughness: 0.9
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 5;
    // Slight lean
    trunk.rotation.x = Math.random() * 0.2 - 0.1;
    trunk.rotation.z = Math.random() * 0.2 - 0.1;
    group.add(trunk);

    // Leaves
    const leafGeo = new THREE.ConeGeometry(3, 6, 4);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x228b22,
      roughness: 0.8,
      side: THREE.DoubleSide
    });

    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.y = 10;
      leaf.rotation.x = Math.PI / 3;
      leaf.rotation.y = (i / 6) * Math.PI * 2;
      group.add(leaf);
    }

    group.position.copy(position);
    this.scene.add(group);
  }

  private createRocks(position: THREE.Vector3, count: number): void {
    for (let i = 0; i < count; i++) {
      const rockGeo = new THREE.DodecahedronGeometry(2 + Math.random() * 3, 0);
      const rockMat = new THREE.MeshStandardMaterial({
        color: 0x555566,
        roughness: 0.9,
        metalness: 0.1,
        flatShading: true
      });
      const rock = new THREE.Mesh(rockGeo, rockMat);

      rock.position.copy(position);
      rock.position.x += (Math.random() - 0.5) * 20;
      rock.position.z += (Math.random() - 0.5) * 20;
      rock.position.y = Math.random() * 2;

      rock.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );

      this.scene.add(rock);
    }
  }

  private createLighthouse(position: THREE.Vector3): void {
    const group = new THREE.Group();

    // Tower
    const towerGeo = new THREE.CylinderGeometry(3, 5, 30, 8);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0xeeeeee,
      roughness: 0.7
    });
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.y = 15;
    group.add(tower);

    // Red stripes
    for (let i = 0; i < 3; i++) {
      const stripeGeo = new THREE.CylinderGeometry(
        3.5 - i * 0.3,
        4.5 - i * 0.3,
        5,
        8
      );
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xff3333,
        roughness: 0.7
      });
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 5 + i * 10;
      group.add(stripe);
    }

    // Light house top
    const topGeo = new THREE.CylinderGeometry(4, 3, 5, 8);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      metalness: 0.5
    });
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.y = 32;
    group.add(top);

    // Light
    const lightGeo = new THREE.SphereGeometry(2, 16, 16);
    const lightMat = new THREE.MeshBasicMaterial({
      color: 0xffffaa
    });
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.y = 32;
    group.add(light);

    // Point light
    const pointLight = new THREE.PointLight(0xffffaa, 5, 200);
    pointLight.position.y = 32;
    group.add(pointLight);

    group.position.copy(position);
    this.scene.add(group);
  }

  private createOilPlatform(position: THREE.Vector3): void {
    const group = new THREE.Group();

    // Main platform
    const platformGeo = new THREE.BoxGeometry(40, 5, 40);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      metalness: 0.7,
      roughness: 0.5
    });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.y = 20;
    group.add(platform);

    // Support legs
    const legGeo = new THREE.CylinderGeometry(2, 2, 25, 8);
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x666666,
      metalness: 0.6
    });

    [[-15, -15], [-15, 15], [15, -15], [15, 15]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x, 10, z);
      group.add(leg);
    });

    // Crane/tower
    const towerGeo = new THREE.BoxGeometry(5, 40, 5);
    const tower = new THREE.Mesh(towerGeo, platformMat);
    tower.position.set(0, 42, 0);
    group.add(tower);

    // Lights
    const lightColor = 0xff3300;
    const lightGeo = new THREE.SphereGeometry(1, 8, 8);
    const lightMat = new THREE.MeshBasicMaterial({ color: lightColor });

    [[-18, 22, -18], [18, 22, 18], [0, 62, 0]].forEach(([x, y, z]) => {
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.set(x, y, z);
      group.add(light);

      const pointLight = new THREE.PointLight(lightColor, 2, 100);
      pointLight.position.set(x, y, z);
      group.add(pointLight);
    });

    group.position.copy(position);
    this.scene.add(group);
  }

  getCheckpoints(): Checkpoint[] {
    return this.checkpoints;
  }

  getStartPositions(): { position: THREE.Vector3; rotation: number }[] {
    const startCheckpoint = this.checkpoints[0];
    const positions: { position: THREE.Vector3; rotation: number }[] = [];

    // Grid start positions (2x2)
    const offsets = [
      { x: -10, z: 10 },
      { x: 10, z: 10 },
      { x: -10, z: 25 },
      { x: 10, z: 25 }
    ];

    offsets.forEach(offset => {
      const pos = startCheckpoint.position.clone();
      pos.x += offset.x;
      pos.z += offset.z;
      positions.push({
        position: pos,
        rotation: startCheckpoint.rotation
      });
    });

    return positions;
  }

  getNearestCheckpoint(position: THREE.Vector3): { position: THREE.Vector3; rotation: number } {
    let nearest = this.checkpoints[0];
    let minDist = Infinity;

    this.checkpoints.forEach(cp => {
      const dist = position.distanceTo(cp.position);
      if (dist < minDist) {
        minDist = dist;
        nearest = cp;
      }
    });

    return {
      position: nearest.position.clone(),
      rotation: nearest.rotation
    };
  }

  checkCheckpoint(position: THREE.Vector3): { passed: boolean; lapCompleted: boolean } {
    const checkpoint = this.checkpoints[this.currentCheckpoint];
    const distance = position.distanceTo(checkpoint.position);

    if (distance < checkpoint.width) {
      this.currentCheckpoint++;

      if (this.currentCheckpoint >= this.checkpoints.length) {
        this.currentCheckpoint = 0;
        return { passed: true, lapCompleted: true };
      }

      return { passed: true, lapCompleted: false };
    }

    return { passed: false, lapCompleted: false };
  }

  getProgress(position: THREE.Vector3, lap: number): number {
    // Calculate progress along track (0-1 per lap, plus lap number)
    let closestIndex = 0;
    let minDist = Infinity;

    this.checkpoints.forEach((cp, i) => {
      const dist = position.distanceTo(cp.position);
      if (dist < minDist) {
        minDist = dist;
        closestIndex = i;
      }
    });

    const progress = closestIndex / this.checkpoints.length;
    return lap - 1 + progress;
  }

  getNextCheckpoint(): Checkpoint {
    return this.checkpoints[this.currentCheckpoint];
  }

  getCurrentCheckpointIndex(): number {
    return this.currentCheckpoint;
  }

  resetCheckpoints(): void {
    this.currentCheckpoint = 0;
  }
}
