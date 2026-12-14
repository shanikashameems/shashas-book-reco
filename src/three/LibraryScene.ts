import gsap from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HeroBook } from './HeroBook';
import {
  createContactShadowTexture,
  createDustSpriteTexture,
  createLightShaftTexture,
  createParquetFloorTexture,
  createRunnerRugTexture,
  createShelfBookSpineTexture,
  createWalnutTextures,
} from './proceduralTextures';

export type SceneStage = 'landing' | 'question' | 'loading' | 'result';

interface BookMetadataForScene {
  title: string;
  author: string;
  publishedDate: string;
  proxiedCoverUrl: string | null;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LibraryScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;
  private readonly reducedMotion: boolean;
  private readonly maxAnisotropy: number;

  // Lights
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly heroSpotLight: THREE.SpotLight;
  private readonly heroFillLight: THREE.PointLight;
  private readonly sconceLights: THREE.PointLight[] = [];

  // Dynamic elements
  private readonly heroBook: HeroBook;
  private readonly contactShadow: THREE.Mesh;
  private readonly dustPoints: THREE.Points;
  private readonly dustCount: number;
  private readonly dustBasePositions: Float32Array;
  private readonly lightShafts: THREE.Mesh[] = [];

  // Camera rig state (animated by GSAP + damped pointer parallax)
  private readonly camState = {
    x: 0,
    y: 1.85,
    z: 7.4,
    lookX: 0,
    lookY: 1.72,
    lookZ: -6.0,
    fov: 45,
  };
  private readonly pointerTarget = { x: 0, y: 0 };
  private readonly pointerDamped = { x: 0, y: 0 };

  // Interactive book inspection drag in result stage
  private isDraggingBook = false;
  private dragStart = { x: 0, y: 0 };
  private bookInspectOffset = { rotY: 0, rotX: 0 };
  private bookInspectDamped = { rotY: 0, rotX: 0 };

  // Reusable math objects (zero GC in loop)
  private readonly _lookVec = new THREE.Vector3();
  private readonly clock = new THREE.Clock();

  private stage: SceneStage = 'landing';
  private questionIndex = 0;
  private activeTimeline: gsap.core.Timeline | null = null;
  private frameId = 0;
  private disposed = false;
  private onContextLostCb?: () => void;
  private onContextRestoredCb?: () => void;

  constructor(
    container: HTMLElement,
    options?: {
      onContextLost?: () => void;
      onContextRestored?: () => void;
    }
  ) {
    this.container = container;
    this.onContextLostCb = options?.onContextLost;
    this.onContextRestoredCb = options?.onContextRestored;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x110b07);
    this.scene.fog = new THREE.FogExp2(0x110b07, 0.048);

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 60);
    this.camera.position.set(this.camState.x, this.camState.y, this.camState.z);

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x8ea0bf, 0x2b1a10, 0.48);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffcf8b, 1.85);
    this.keyLight.position.set(-4.5, 9.5, 5.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 8;
    this.keyLight.shadow.camera.bottom = -8;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xb2c2dc, 0.6);
    this.rimLight.position.set(4.5, 5.5, -14);
    this.scene.add(this.rimLight);

    this.heroSpotLight = new THREE.SpotLight(0xffdba2, 0, 14, Math.PI / 5.5, 0.65, 1.4);
    this.heroSpotLight.position.set(0.6, 4.4, 3.2);
    this.heroSpotLight.castShadow = !this.isSoftwareGl;
    this.heroSpotLight.shadow.mapSize.set(1024, 1024);
    this.heroSpotLight.shadow.bias = -0.0003;
    this.scene.add(this.heroSpotLight);
    this.scene.add(this.heroSpotLight.target);

    this.heroFillLight = new THREE.PointLight(0xffe1b0, 0, 5.5, 1.5);
    this.scene.add(this.heroFillLight);

    // Build Library Architecture
    this.buildArchitecture();
    this.buildLightShafts();

    // Dust Particles
    this.dustCount = isMobile ? 140 : 320;
    this.dustBasePositions = new Float32Array(this.dustCount * 3);
    this.dustPoints = this.buildDustParticles();
    this.scene.add(this.dustPoints);

    // Hero Book + Contact Shadow
    this.heroBook = new HeroBook(this.maxAnisotropy);
    this.heroBook.group.visible = false;
    this.scene.add(this.heroBook.group);

    const shadowGeo = new THREE.PlaneGeometry(1.4, 1.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.025, 0);
    this.scene.add(this.contactShadow);

    // Pre-warm shaders when on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.handleResize = this.handleResize.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleContextLost = this.handleContextLost.bind(this);
    this.handleContextRestored = this.handleContextRestored.bind(this);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.enterLanding();
    this.startLoop();
  }

  private buildArchitecture(): void {
    const walnut = createWalnutTextures(this.maxAnisotropy);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnut.map,
      roughnessMap: walnut.roughnessMap,
      roughness: 0.44,
      metalness: 0.04,
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1b110b,
      roughness: 0.55,
      metalness: 0.06,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc9a05c,
      roughness: 0.24,
      metalness: 0.88,
    });

    const sconceGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffb862,
      emissiveIntensity: 1.65,
      roughness: 0.3,
    });

    // 1. Parquet Floor & Runner Rug
    const floorTex = createParquetFloorTexture(this.maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.36,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 34), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const rugTex = createRunnerRugTexture(this.maxAnisotropy);
    const rugMat = new THREE.MeshStandardMaterial({
      map: rugTex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 22), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.018, -3.5);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // 2. Coffered Dark Ceiling & Arch Ribs
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 34), darkTrimMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 5.2, -4);
    this.scene.add(ceiling);

    const beamGeo = new THREE.BoxGeometry(7.6, 0.28, 0.34);
    for (let z = 6; z >= -16; z -= 3.6) {
      const beam = new THREE.Mesh(beamGeo, walnutMat);
      beam.position.set(0, 5.05, z);
      this.scene.add(beam);
    }

    // 3. Left & Right Walnut Bookshelf Colonnades (5 bays each side, 5 tiers high)
    const bayLength = 3.2;
    const bayHeight = 4.9;
    const bayDepth = 0.56;
    const shelfHeights = [0.42, 1.24, 2.08, 2.94, 3.82];
    const bookPlacements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      leanZ: number;
      w: number;
      h: number;
      d: number;
      colorIdx: number;
    }> = [];

    const buildBay = (side: -1 | 1, centerZ: number, bayIdx: number) => {
      const bayGroup = new THREE.Group();
      const wallX = side * 2.95;
      bayGroup.position.set(wallX, 0, centerZ);

      // Back panel
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, bayHeight, bayLength),
        darkTrimMat
      );
      back.position.set(side * (bayDepth * 0.48), bayHeight / 2, 0);
      back.receiveShadow = true;
      bayGroup.add(back);

      // Base plinth & Crown cornice
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(bayDepth + 0.08, 0.42, bayLength + 0.04),
        walnutMat
      );
      plinth.position.set(0, 0.21, 0);
      plinth.receiveShadow = true;
      bayGroup.add(plinth);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(bayDepth + 0.18, 0.32, bayLength + 0.08),
        walnutMat
      );
      crown.position.set(-side * 0.05, bayHeight - 0.16, 0);
      bayGroup.add(crown);

      // Vertical fluted pilasters at bay edges
      const pilasterGeo = new THREE.BoxGeometry(bayDepth + 0.12, bayHeight, 0.22);
      for (const zOff of [-bayLength / 2, bayLength / 2]) {
        const pilaster = new THREE.Mesh(pilasterGeo, walnutMat);
        pilaster.position.set(-side * 0.03, bayHeight / 2, zOff);
        pilaster.castShadow = true;
        pilaster.receiveShadow = true;
        bayGroup.add(pilaster);
      }

      // Shelf planks
      const plankGeo = new THREE.BoxGeometry(bayDepth, 0.065, bayLength - 0.16);
      for (let s = 0; s < shelfHeights.length; s++) {
        const sy = shelfHeights[s];
        const plank = new THREE.Mesh(plankGeo, walnutMat);
        plank.position.set(0, sy, 0);
        plank.castShadow = true;
        plank.receiveShadow = true;
        bayGroup.add(plank);

        // Populate books along this shelf (leave one curated slot open on right bay #2 for the emerging book!)
        let cursorZ = -bayLength / 2 + 0.26;
        const maxZ = bayLength / 2 - 0.26;
        let bookCounter = 0;
        while (cursorZ < maxZ) {
          const thickness = 0.055 + ((bookCounter * 19 + s * 7 + bayIdx * 13) % 7) * 0.008;
          const height = 0.42 + ((bookCounter * 11 + s * 23) % 10) * 0.024;
          const depth = 0.32 + ((bookCounter * 5 + bayIdx * 17) % 5) * 0.022;

          // Skip one specific slot on right bayIdx === 2, shelf s === 1 for HeroBook emergence
          const isReservedSlot =
            side === 1 && bayIdx === 2 && s === 1 && cursorZ > -0.18 && cursorZ < 0.18;

          if (!isReservedSlot && cursorZ + thickness < maxZ) {
            const lean =
              bookCounter % 11 === 0 ? (side === 1 ? 0.08 : -0.08) : 0;
            bookPlacements.push({
              x: wallX - side * 0.04,
              y: sy + 0.032 + height / 2,
              z: centerZ + cursorZ + thickness / 2,
              rotY: side === 1 ? -Math.PI / 2 : Math.PI / 2,
              leanZ: lean,
              w: thickness,
              h: height,
              d: depth,
              colorIdx: (bookCounter + s * 3 + bayIdx * 5) % 9,
            });
          }
          cursorZ += thickness + 0.008;
          bookCounter++;
        }
      }

      // Brass library gallery rail along upper shelf
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, bayLength, 8),
        brassMat
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(-side * 0.28, 3.02, 0);
      bayGroup.add(rail);

      // Warm brass wall sconce on every other pilaster
      if (bayIdx % 2 === 1) {
        const sconceGroup = new THREE.Group();
        sconceGroup.position.set(-side * 0.34, 2.75, -bayLength / 2);

        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 14), brassMat);
        plate.rotation.z = Math.PI / 2;
        sconceGroup.add(plate);

        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), brassMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.x = -side * 0.09;
        sconceGroup.add(arm);

        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.1, 0.14, 14),
          sconceGlowMat
        );
        shade.position.set(-side * 0.16, 0.09, 0);
        sconceGroup.add(shade);

        bayGroup.add(sconceGroup);

        const sconceLight = new THREE.PointLight(0xffbd6b, 2.2, 8.5, 1.7);
        sconceLight.position.set(wallX - side * 0.55, 2.85, centerZ - bayLength / 2);
        this.scene.add(sconceLight);
        this.sconceLights.push(sconceLight);
      }

      this.scene.add(bayGroup);
    };

    const bayZPositions = [4.6, 1.4, -1.8, -5.0, -8.2];
    bayZPositions.forEach((bz, idx) => {
      buildBay(-1, bz, idx);
      buildBay(1, bz, idx);
    });

    // 4. Grand Focal End-Alcove Bookshelf Wall (at z = -10.4)
    const endWall = new THREE.Group();
    endWall.position.set(0, 0, -10.4);
    const endBack = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.1, 0.2), darkTrimMat);
    endBack.position.set(0, 2.55, 0);
    endWall.add(endBack);

    const endPilasterGeo = new THREE.BoxGeometry(0.32, 5.1, 0.52);
    for (const px of [-2.8, -1.05, 1.05, 2.8]) {
      const p = new THREE.Mesh(endPilasterGeo, walnutMat);
      p.position.set(px, 2.55, 0.22);
      endWall.add(p);
    }
    for (const sy of shelfHeights) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.07, 0.48), walnutMat);
      sp.position.set(0, sy, 0.2);
      endWall.add(sp);
    }
    this.scene.add(endWall);

    // 5. Rolling Walnut Library Ladder on Left Colonnade
    const ladder = new THREE.Group();
    ladder.position.set(-2.22, 0, -0.5);
    ladder.rotation.z = -0.17;
    const railGeo = new THREE.BoxGeometry(0.045, 3.25, 0.07);
    const leftRail = new THREE.Mesh(railGeo, walnutMat);
    leftRail.position.set(0, 1.62, -0.22);
    const rightRail = new THREE.Mesh(railGeo, walnutMat);
    rightRail.position.set(0, 1.62, 0.22);
    ladder.add(leftRail, rightRail);

    const rungGeo = new THREE.BoxGeometry(0.06, 0.028, 0.44);
    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(rungGeo, walnutMat);
      rung.position.set(0, 0.34 + r * 0.33, 0);
      ladder.add(rung);
    }
    // Brass top hooks
    const hookGeo = new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI);
    for (const hz of [-0.22, 0.22]) {
      const hook = new THREE.Mesh(hookGeo, brassMat);
      hook.position.set(-0.02, 3.12, hz);
      ladder.add(hook);
    }
    this.scene.add(ladder);

    // 6. Instanced Antique Hardcover Books
    const spineTex = createShelfBookSpineTexture(this.maxAnisotropy);
    const instBookGeo = new THREE.BoxGeometry(1, 1, 1);
    const instBookMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.58,
      metalness: 0.14,
    });

    const instMesh = new THREE.InstancedMesh(
      instBookGeo,
      instBookMat,
      bookPlacements.length
    );
    instMesh.castShadow = !this.isSoftwareGl;
    instMesh.receiveShadow = true;

    const palette = [
      new THREE.Color('#4a201b'), // oxblood leather
      new THREE.Color('#1f3328'), // deep forest cloth
      new THREE.Color('#1e2838'), // midnight navy
      new THREE.Color('#422c1d'), // raw umber
      new THREE.Color('#2c2420'), // charcoal espresso
      new THREE.Color('#6b4d2a'), // antique ochre
      new THREE.Color('#3b1c22'), // burgundy
      new THREE.Color('#2f3023'), // olive slate
      new THREE.Color('#5a3921'), // saddle brown
    ];

    const dummy = new THREE.Object3D();
    bookPlacements.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, b.leanZ);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      instMesh.setMatrixAt(i, dummy.matrix);
      instMesh.setColorAt(i, palette[b.colorIdx]);
    });

    instMesh.instanceMatrix.needsUpdate = true;
    if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
    instMesh.computeBoundingSphere();
    this.scene.add(instMesh);
  }

  private buildLightShafts(): void {
    const shaftTex = createLightShaftTexture();
    const shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.55,
    });

    const shaftConfigs = [
      { x: -0.6, y: 2.8, z: 3.4, rotZ: -0.34, rotY: 0.25, w: 1.9, h: 6.2 },
      { x: -0.4, y: 2.8, z: 0.2, rotZ: -0.34, rotY: 0.2, w: 2.2, h: 6.4 },
      { x: -0.2, y: 2.8, z: -3.2, rotZ: -0.34, rotY: 0.22, w: 2.1, h: 6.4 },
      { x: 0.1, y: 2.9, z: -6.8, rotZ: -0.32, rotY: 0.18, w: 2.4, h: 6.5 },
    ];

    for (const cfg of shaftConfigs) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), shaftMat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.rotation.set(0, cfg.rotY, cfg.rotZ);
      this.scene.add(mesh);
      this.lightShafts.push(mesh);
    }
  }

  private buildDustParticles(): THREE.Points {
    const positions = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      const x = (Math.random() - 0.5) * 4.6;
      const y = 0.35 + Math.random() * 4.1;
      const z = -9.0 + Math.random() * 16.5;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.dustBasePositions[i * 3] = x;
      this.dustBasePositions[i * 3 + 1] = y;
      this.dustBasePositions[i * 3 + 2] = z;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.055,
      map: createDustSpriteTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.65,
      color: 0xf7d89c,
      sizeAttenuation: true,
    });

    return new THREE.Points(geo, mat);
  }

  private killActiveTimeline(): void {
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }
  }

  public enterLanding(): void {
    this.stage = 'landing';
    this.killActiveTimeline();
    this.heroBook.setLoadingPageTurnMode(false);
    this.heroBook.group.visible = false;

    const dur = this.reducedMotion ? 0.2 : 2.2;
    this.activeTimeline = gsap.timeline();

    this.activeTimeline
      .to(
        this.camState,
        {
          x: 0,
          y: 1.88,
          z: 7.4,
          lookX: 0,
          lookY: 1.75,
          lookZ: -6.0,
          fov: 45,
          duration: dur,
          ease: 'power3.out',
        },
        0
      )
      .to(this.heroSpotLight, { intensity: 0, duration: 0.8 }, 0)
      .to(this.heroFillLight, { intensity: 0, duration: 0.8 }, 0)
      .to(this.keyLight, { intensity: 1.85, duration: 1.0 }, 0)
      .to(this.contactShadow.material, { opacity: 0, duration: 0.5 }, 0);
  }

  public enterQuestion(stepIndex: number): void {
    this.stage = 'question';
    this.questionIndex = stepIndex;
    this.killActiveTimeline();
    this.heroBook.setLoadingPageTurnMode(false);
    this.heroBook.group.visible = false;

    // Gentle spatial progression deeper down the library aisle per question
    const waypoints = [
      { x: -0.25, y: 1.88, z: 5.5, lookX: 0.35, lookY: 1.85, lookZ: -4.0 },
      { x: 0.28, y: 1.94, z: 4.1, lookX: -0.45, lookY: 1.92, lookZ: -5.5 },
      { x: -0.22, y: 1.82, z: 2.8, lookX: 0.4, lookY: 1.8, lookZ: -6.8 },
      { x: 0.24, y: 1.9, z: 1.6, lookX: -0.35, lookY: 1.88, lookZ: -8.0 },
      { x: -0.14, y: 1.84, z: 0.75, lookX: 0.25, lookY: 1.84, lookZ: -9.0 },
      { x: 0.12, y: 1.82, z: 0.25, lookX: -0.18, lookY: 1.82, lookZ: -9.6 },
      { x: 0.0, y: 1.8, z: -0.15, lookX: 0.0, lookY: 1.8, lookZ: -10.2 },
    ];
    const target = waypoints[Math.max(0, Math.min(waypoints.length - 1, stepIndex))];
    const dur = this.reducedMotion ? 0.15 : 0.85;

    this.activeTimeline = gsap.timeline();
    this.activeTimeline
      .to(
        this.camState,
        {
          ...target,
          fov: 44,
          duration: dur,
          ease: 'power2.inOut',
        },
        0
      )
      .to(this.heroSpotLight, { intensity: 0, duration: 0.6 }, 0)
      .to(this.heroFillLight, { intensity: 0, duration: 0.6 }, 0)
      .to(this.keyLight, { intensity: 1.75, duration: 0.8 }, 0)
      .to(this.contactShadow.material, { opacity: 0, duration: 0.4 }, 0);
  }

  public enterLoading(): void {
    this.stage = 'loading';
    this.killActiveTimeline();
    this.bookInspectOffset = { rotY: 0, rotX: 0 };

    // Position HeroBook floating gently in the central aisle and begin page turning
    this.heroBook.setArchivalCover("SHASHA'S BOOK RECO", 'Consulting the Archives', '');
    this.heroBook.group.visible = true;
    this.heroBook.group.position.set(0, 1.56, -1.65);
    this.heroBook.group.rotation.set(0.32, 0.28, -0.05);
    this.heroBook.group.scale.setScalar(0.88);
    this.heroBook.setLoadingPageTurnMode(!this.reducedMotion);

    this.heroSpotLight.target.position.set(0, 1.5, -1.65);
    this.heroFillLight.position.set(0.3, 1.9, -0.5);

    const dur = this.reducedMotion ? 0.15 : 0.75;
    this.activeTimeline = gsap.timeline();
    this.activeTimeline
      .to(
        this.camState,
        {
          x: 0.25,
          y: 1.78,
          z: 0.45,
          lookX: 0,
          lookY: 1.54,
          lookZ: -1.65,
          fov: 42,
          duration: dur,
          ease: 'power2.inOut',
        },
        0
      )
      .to(this.keyLight, { intensity: 1.15, duration: 1.0 }, 0)
      .to(this.heroSpotLight, { intensity: 12, duration: 1.0 }, 0)
      .to(this.heroFillLight, { intensity: 2.2, duration: 1.0 }, 0);
  }

  public async revealBook(book: BookMetadataForScene): Promise<void> {
    this.stage = 'result';
    this.killActiveTimeline();
    this.heroBook.setLoadingPageTurnMode(false);
    this.bookInspectOffset = { rotY: 0, rotX: 0 };
    this.bookInspectDamped = { rotY: 0, rotX: 0 };

    await this.heroBook.setVerifiedBookCover(
      book.proxiedCoverUrl,
      book.title,
      book.author,
      book.publishedDate
    );

    const isMobile = (this.container.clientWidth || window.innerWidth) < 900;

    // Starting position: nestled inside the reserved illuminated shelf bay on the right!
    const shelfPos = { x: 2.52, y: 1.58, z: -1.8 };
    // Final presentation position: asymmetric left-of-center on desktop so editorial text never overlaps it
    const presentPos = isMobile
      ? { x: 0.0, y: 1.88, z: -0.15 }
      : { x: -0.62, y: 1.56, z: -0.18 };

    const camTarget = isMobile
      ? { x: 0.0, y: 1.62, z: 1.68, lookX: 0.0, lookY: 1.58, lookZ: -0.25 }
      : { x: 0.08, y: 1.62, z: 1.55, lookX: 0.05, lookY: 1.55, lookZ: -0.25 };

    this.heroBook.group.visible = true;
    this.heroBook.group.position.set(shelfPos.x, shelfPos.y, shelfPos.z);
    // Start spine-facing outward inside shelf
    this.heroBook.group.rotation.set(0, -Math.PI / 2, 0);
    this.heroBook.group.scale.setScalar(0.68);

    this.heroSpotLight.target.position.set(presentPos.x, presentPos.y, presentPos.z);
    this.heroFillLight.position.set(presentPos.x + 0.5, presentPos.y + 0.4, presentPos.z + 1.1);

    if (this.reducedMotion) {
      Object.assign(this.camState, camTarget);
      this.heroBook.group.position.set(presentPos.x, presentPos.y, presentPos.z);
      this.heroBook.group.rotation.set(-0.06, isMobile ? 0.14 : 0.34, 0.02);
      this.heroBook.group.scale.setScalar(isMobile ? 0.85 : 1.05);
      this.keyLight.intensity = 0.85;
      this.heroSpotLight.intensity = 16;
      this.heroFillLight.intensity = 2.4;
      return;
    }

    this.activeTimeline = gsap.timeline();

    // 1. Lighting shift & camera glide into showcase framing
    this.activeTimeline
      .to(this.keyLight, { intensity: 0.82, duration: 0.85, ease: 'power2.out' }, 0)
      .to(this.heroSpotLight, { intensity: 17, duration: 0.9, ease: 'power2.out' }, 0.1)
      .to(this.heroFillLight, { intensity: 2.5, duration: 0.85, ease: 'power2.out' }, 0.15)
      .to(
        this.camState,
        {
          ...camTarget,
          fov: 40,
          duration: 1.25,
          ease: 'power3.inOut',
        },
        0
      );

    // 2. Book slides cleanly forward off the shelf
    this.activeTimeline.to(
      this.heroBook.group.position,
      {
        x: 1.65,
        y: 1.66,
        z: -1.45,
        duration: 0.5,
        ease: 'power2.out',
      },
      0.08
    );

    // 3. Book arcs forward into foreground & rotates gently to reveal verified cover
    this.activeTimeline.to(
      this.heroBook.group.position,
      {
        x: presentPos.x,
        y: presentPos.y,
        z: presentPos.z,
        duration: 0.95,
        ease: 'power3.inOut',
      },
      0.55
    );

    this.activeTimeline.to(
      this.heroBook.group.rotation,
      {
        x: -0.05,
        y: isMobile ? 0.16 : 0.34,
        z: 0.02,
        duration: 1.0,
        ease: 'power3.inOut',
      },
      0.55
    );

    this.activeTimeline.to(
      this.heroBook.group.scale,
      {
        x: isMobile ? 0.85 : 1.04,
        y: isMobile ? 0.85 : 1.04,
        z: isMobile ? 0.85 : 1.04,
        duration: 0.9,
        ease: 'power3.out',
      },
      0.55
    );
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2)
    );
  }

  private handlePointerMove(e: PointerEvent): void {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    this.pointerTarget.x = nx;
    this.pointerTarget.y = ny;

    if (this.isDraggingBook && this.stage === 'result') {
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.bookInspectOffset.rotY = THREE.MathUtils.clamp(
        this.bookInspectOffset.rotY + dx * 0.008,
        -0.95,
        0.95
      );
      this.bookInspectOffset.rotX = THREE.MathUtils.clamp(
        this.bookInspectOffset.rotX + dy * 0.005,
        -0.35,
        0.35
      );
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.stage !== 'result') return;
    this.isDraggingBook = true;
    this.dragStart = { x: e.clientX, y: e.clientY };
  }

  private handlePointerUp(): void {
    this.isDraggingBook = false;
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    this.stopLoop();
    this.onContextLostCb?.();
  }

  private handleContextRestored(): void {
    this.onContextRestoredCb?.();
    this.startLoop();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();

      // Smooth pointer parallax damping
      this.pointerDamped.x = THREE.MathUtils.damp(
        this.pointerDamped.x,
        this.pointerTarget.x,
        3.5,
        delta
      );
      this.pointerDamped.y = THREE.MathUtils.damp(
        this.pointerDamped.y,
        this.pointerTarget.y,
        3.5,
        delta
      );

      // Gentle ambient drift during landing
      const driftZ =
        this.stage === 'landing' && !this.reducedMotion
          ? Math.sin(elapsed * 0.22) * 0.55
          : 0;
      const driftX =
        this.stage === 'landing' && !this.reducedMotion
          ? Math.cos(elapsed * 0.16) * 0.14
          : 0;

      const parallaxScale = this.reducedMotion ? 0 : this.stage === 'result' ? 0.04 : 0.18;

      this.camera.position.set(
        this.camState.x + driftX + this.pointerDamped.x * parallaxScale,
        this.camState.y - this.pointerDamped.y * (parallaxScale * 0.5),
        this.camState.z + driftZ
      );

      if (Math.abs(this.camera.fov - this.camState.fov) > 0.05) {
        this.camera.fov = this.camState.fov;
        this.camera.updateProjectionMatrix();
      }

      this._lookVec.set(
        this.camState.lookX + this.pointerDamped.x * 0.08,
        this.camState.lookY - this.pointerDamped.y * 0.05,
        this.camState.lookZ
      );
      this.camera.lookAt(this._lookVec);

      // Subtle warm sconce candle breathing
      if (!this.reducedMotion) {
        for (let i = 0; i < this.sconceLights.length; i++) {
          this.sconceLights[i].intensity = 2.15 + Math.sin(elapsed * 1.9 + i * 1.4) * 0.14;
        }
      }

      // Floating atmospheric dust particles
      if (!this.reducedMotion) {
        const posAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < this.dustCount; i++) {
          const bx = this.dustBasePositions[i * 3];
          const by = this.dustBasePositions[i * 3 + 1];
          const bz = this.dustBasePositions[i * 3 + 2];
          const yOffset = ((elapsed * 0.07 + i * 0.13) % 1.4) - 0.7;
          posAttr.setXYZ(
            i,
            bx + Math.sin(elapsed * 0.4 + i) * 0.12,
            by + yOffset,
            bz + Math.cos(elapsed * 0.35 + i * 0.7) * 0.12
          );
        }
        posAttr.needsUpdate = true;
      }

      // Hero book breathing & interactive inspection tilt
      this.heroBook.update(delta);
      if (this.heroBook.group.visible && !this.reducedMotion) {
        if (this.stage === 'loading') {
          this.heroBook.group.position.y = 1.56 + Math.sin(elapsed * 1.3) * 0.035;
          this.heroBook.group.rotation.y = 0.28 + Math.sin(elapsed * 0.65) * 0.12;
        } else if (this.stage === 'result') {
          // Gentle release back when not dragging
          if (!this.isDraggingBook) {
            this.bookInspectOffset.rotY = THREE.MathUtils.damp(
              this.bookInspectOffset.rotY,
              0,
              1.8,
              delta
            );
            this.bookInspectOffset.rotX = THREE.MathUtils.damp(
              this.bookInspectOffset.rotX,
              0,
              1.8,
              delta
            );
          }
          this.bookInspectDamped.rotY = THREE.MathUtils.damp(
            this.bookInspectDamped.rotY,
            this.bookInspectOffset.rotY,
            6,
            delta
          );
          this.bookInspectDamped.rotX = THREE.MathUtils.damp(
            this.bookInspectDamped.rotX,
            this.bookInspectOffset.rotX,
            6,
            delta
          );

          // Apply interactive inspection only after emergence timeline finishes
          if (!this.activeTimeline?.isActive()) {
            const isMobile = (this.container.clientWidth || window.innerWidth) < 900;
            const baseRotY = isMobile ? 0.16 : 0.34;
            const baseY = isMobile ? 1.88 : 1.56;
            this.heroBook.group.position.y = baseY + Math.sin(elapsed * 1.1) * 0.018;
            this.heroBook.group.rotation.y =
              baseRotY + this.bookInspectDamped.rotY + this.pointerDamped.x * 0.09;
            this.heroBook.group.rotation.x =
              -0.05 + this.bookInspectDamped.rotX + this.pointerDamped.y * 0.05;
          }
        }
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.killActiveTimeline();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );

    this.heroBook.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
