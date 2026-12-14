import * as THREE from 'three';
import {
  createArchivalClothCoverTexture,
  createHeroSpineTexture,
  createPageBlockTexture,
} from './proceduralTextures';

interface PageSheet {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  phaseOffset: number;
}

export class HeroBook {
  public readonly group: THREE.Group;
  private readonly maxAnisotropy: number;

  private readonly frontBoardPivot: THREE.Group;
  private readonly frontCoverMesh: THREE.Mesh;
  private readonly frontCoverMat: THREE.MeshStandardMaterial;
  private readonly backCoverMesh: THREE.Mesh;
  private readonly spineMesh: THREE.Mesh;
  private readonly spineMat: THREE.MeshStandardMaterial;
  private readonly pageBlockMesh: THREE.Mesh;
  private readonly topGiltMesh: THREE.Mesh;
  private readonly ribbonMesh: THREE.Mesh;
  private readonly pageSheets: PageSheet[] = [];

  private currentCoverTexture: THREE.Texture | null = null;
  private currentSpineTexture: THREE.Texture | null = null;

  private isTurningPages = false;
  private openProgress = 0; // 0 = closed, 1 = gently open for loading page-turns
  private clockTime = 0;

  // Book dimensions (classic royal octavo hardcover)
  public static readonly WIDTH = 0.62;
  public static readonly HEIGHT = 0.92;
  public static readonly THICKNESS = 0.145;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.group = new THREE.Group();

    const W = HeroBook.WIDTH;
    const H = HeroBook.HEIGHT;
    const T = HeroBook.THICKNESS;
    const boardThick = 0.016;
    const pageThick = T - boardThick * 2;

    // 1. Back cover board
    const boardGeo = new THREE.BoxGeometry(W, H, boardThick);
    const backLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x26160f,
      roughness: 0.58,
      metalness: 0.08,
    });
    this.backCoverMesh = new THREE.Mesh(boardGeo, backLeatherMat);
    this.backCoverMesh.position.set(0, 0, -T / 2 + boardThick / 2);
    this.backCoverMesh.castShadow = true;
    this.backCoverMesh.receiveShadow = true;
    this.group.add(this.backCoverMesh);

    // 2. Front cover board (pivoted along spine edge at x = -W / 2 so it can open during loading)
    this.frontBoardPivot = new THREE.Group();
    this.frontBoardPivot.position.set(-W / 2, 0, T / 2 - boardThick / 2);
    this.group.add(this.frontBoardPivot);

    this.frontCoverMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.06,
    });

    const boardSideMat = new THREE.MeshStandardMaterial({
      color: 0x2b1a12,
      roughness: 0.55,
      metalness: 0.1,
    });

    // Front face (+z) uses frontCoverMat, other faces use boardSideMat
    const frontMaterials = [
      boardSideMat,
      boardSideMat,
      boardSideMat,
      boardSideMat,
      this.frontCoverMat,
      boardSideMat,
    ];
    this.frontCoverMesh = new THREE.Mesh(boardGeo, frontMaterials);
    this.frontCoverMesh.position.set(W / 2, 0, 0);
    this.frontCoverMesh.castShadow = true;
    this.frontCoverMesh.receiveShadow = true;
    this.frontBoardPivot.add(this.frontCoverMesh);

    // 3. Rounded spine cylinder segment
    const spineGeo = new THREE.CylinderGeometry(
      T / 2,
      T / 2,
      H,
      20,
      1,
      false,
      Math.PI / 2,
      Math.PI
    );
    this.currentSpineTexture = createHeroSpineTexture(
      "SHASHA'S LIBRARY",
      'PRIVATE CURATION',
      this.maxAnisotropy
    );
    this.spineMat = new THREE.MeshStandardMaterial({
      map: this.currentSpineTexture,
      roughness: 0.5,
      metalness: 0.18,
    });
    this.spineMesh = new THREE.Mesh(spineGeo, this.spineMat);
    this.spineMesh.position.set(-W / 2 + 0.002, 0, 0);
    this.spineMesh.castShadow = true;
    this.group.add(this.spineMesh);

    // 4. Recessed parchment page block
    const pageGeo = new THREE.BoxGeometry(W - 0.025, H - 0.036, pageThick);
    const pageTex = createPageBlockTexture(this.maxAnisotropy);
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const paperFaceMat = new THREE.MeshStandardMaterial({
      color: 0xebe0cc,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.pageBlockMesh = new THREE.Mesh(pageGeo, [
      pageEdgeMat, // fore-edge
      paperFaceMat, // spine interior
      pageEdgeMat, // top edge
      pageEdgeMat, // bottom edge
      paperFaceMat,
      paperFaceMat,
    ]);
    this.pageBlockMesh.position.set(-0.005, 0, 0);
    this.pageBlockMesh.castShadow = true;
    this.pageBlockMesh.receiveShadow = true;
    this.group.add(this.pageBlockMesh);

    // 5. Gold-gilt top edge shimmer strip & headbands
    const giltGeo = new THREE.PlaneGeometry(W - 0.03, pageThick - 0.004);
    const giltMat = new THREE.MeshStandardMaterial({
      color: 0xd6b276,
      roughness: 0.28,
      metalness: 0.82,
    });
    this.topGiltMesh = new THREE.Mesh(giltGeo, giltMat);
    this.topGiltMesh.rotation.x = -Math.PI / 2;
    this.topGiltMesh.position.set(-0.005, (H - 0.036) / 2 + 0.001, 0);
    this.group.add(this.topGiltMesh);

    // 6. Headband & tailband (crimson-gold woven trim at top/bottom of spine)
    const bandGeo = new THREE.CylinderGeometry(T * 0.38, T * 0.38, 0.014, 12);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x7b2d26,
      roughness: 0.72,
      metalness: 0.1,
    });
    const headBand = new THREE.Mesh(bandGeo, bandMat);
    headBand.position.set(-W / 2 + 0.018, (H - 0.036) / 2, 0);
    this.group.add(headBand);

    const tailBand = new THREE.Mesh(bandGeo, bandMat);
    tailBand.position.set(-W / 2 + 0.018, -(H - 0.036) / 2, 0);
    this.group.add(tailBand);

    // 7. Silk bookmark ribbon emerging subtly from the bottom edge
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, -H / 2 + 0.04, 0.01),
      new THREE.Vector3(0.11, -H / 2 - 0.07, 0.025),
      new THREE.Vector3(0.08, -H / 2 - 0.15, 0.01),
    ]);
    const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 12, 0.009, 6, false);
    ribbonGeo.scale(1.6, 1, 0.28);
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x9b3629,
      roughness: 0.45,
      metalness: 0.15,
    });
    this.ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.group.add(this.ribbonMesh);

    // 8. Animated turning parchment pages (visible when book opens during loading)
    const sheetGeo = new THREE.PlaneGeometry(W - 0.04, H - 0.05, 8, 1);
    // Shift geometry so pivot is at left edge
    sheetGeo.translate((W - 0.04) / 2, 0, 0);
    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0xf1e7d5,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(-W / 2 + 0.02, 0, pageThick * 0.48);
      const mesh = new THREE.Mesh(sheetGeo, sheetMat);
      pivot.add(mesh);
      pivot.visible = false;
      this.group.add(pivot);
      this.pageSheets.push({
        pivot,
        mesh,
        phaseOffset: i * 0.25,
      });
    }

    // Set default cover initially
    this.setArchivalCover("SHASHA'S BOOK RECO", 'Curated Private Library', '');
  }

  public setArchivalCover(title: string, author: string, year: string): void {
    const tex = createArchivalClothCoverTexture(title, author, year, this.maxAnisotropy);
    this.applyCoverTexture(tex);
    this.updateSpine(title, author);
  }

  public async setVerifiedBookCover(
    proxiedCoverUrl: string | null,
    title: string,
    author: string,
    year: string
  ): Promise<void> {
    this.updateSpine(title, author);

    if (!proxiedCoverUrl) {
      this.setArchivalCover(title, author, year);
      return;
    }

    try {
      const tex = await new Promise<THREE.Texture>((resolve, reject) => {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(proxiedCoverUrl, resolve, undefined, reject);
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.maxAnisotropy;
      this.applyCoverTexture(tex);
    } catch {
      this.setArchivalCover(title, author, year);
    }
  }

  private applyCoverTexture(tex: THREE.Texture): void {
    if (this.currentCoverTexture) {
      this.currentCoverTexture.dispose();
    }
    this.currentCoverTexture = tex;
    this.frontCoverMat.map = tex;
    this.frontCoverMat.needsUpdate = true;
  }

  private updateSpine(title: string, author: string): void {
    const newSpine = createHeroSpineTexture(title, author, this.maxAnisotropy);
    if (this.currentSpineTexture) {
      this.currentSpineTexture.dispose();
    }
    this.currentSpineTexture = newSpine;
    this.spineMat.map = newSpine;
    this.spineMat.needsUpdate = true;
  }

  public setLoadingPageTurnMode(enabled: boolean): void {
    this.isTurningPages = enabled;
    for (const sheet of this.pageSheets) {
      sheet.pivot.visible = enabled;
    }
  }

  public update(delta: number): void {
    this.clockTime += delta;
    const targetOpen = this.isTurningPages ? 1 : 0;
    this.openProgress = THREE.MathUtils.damp(this.openProgress, targetOpen, 4.5, delta);

    // Gently lift front board when loading
    this.frontBoardPivot.rotation.y = -this.openProgress * 1.15;

    if (this.openProgress > 0.05) {
      const speed = 0.65;
      for (const sheet of this.pageSheets) {
        sheet.pivot.visible = true;
        const cycle = (this.clockTime * speed + sheet.phaseOffset) % 1;
        // Smooth ease-in-out curve from 0 to -1.12 rad
        const eased = 0.5 - 0.5 * Math.cos(cycle * Math.PI);
        sheet.pivot.rotation.y = -eased * 1.1 * this.openProgress;
        // Subtle gentle flutter
        sheet.mesh.rotation.z = Math.sin(cycle * Math.PI) * 0.04 * this.openProgress;
      }
    } else if (!this.isTurningPages) {
      for (const sheet of this.pageSheets) {
        sheet.pivot.visible = false;
      }
    }
  }

  public dispose(): void {
    this.currentCoverTexture?.dispose();
    this.currentSpineTexture?.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
