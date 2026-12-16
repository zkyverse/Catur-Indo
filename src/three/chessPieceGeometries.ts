import * as THREE from 'three';
import type { PieceColor, PieceType } from '../game/types';
import type { ChessMaterialsBundle } from './chessMaterials';

/**
 * Shared Staunton-style procedural geometry cache so all 32 pieces share
 * minimal GPU buffers for fast 60fps rendering on both laptop and mobile.
 */
export class PieceGeometryCache {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly collarGeo: THREE.CylinderGeometry;
  private readonly brassRingGeo: THREE.TorusGeometry;
  private readonly pawnBodyGeo: THREE.LatheGeometry;
  private readonly pawnOrbGeo: THREE.SphereGeometry;
  private readonly rookBodyGeo: THREE.LatheGeometry;
  private readonly rookMerlonGeo: THREE.BoxGeometry;
  private readonly knightBaseGeo: THREE.LatheGeometry;
  private readonly knightHeadGeo: THREE.ExtrudeGeometry;
  private readonly knightEarGeo: THREE.ConeGeometry;
  private readonly bishopBodyGeo: THREE.LatheGeometry;
  private readonly bishopHeadGeo: THREE.LatheGeometry;
  private readonly bishopOrbGeo: THREE.SphereGeometry;
  private readonly queenBodyGeo: THREE.LatheGeometry;
  private readonly queenCrownPointGeo: THREE.SphereGeometry;
  private readonly queenOrbGeo: THREE.SphereGeometry;
  private readonly kingBodyGeo: THREE.LatheGeometry;
  private readonly kingCrossVGeo: THREE.BoxGeometry;
  private readonly kingCrossHGeo: THREE.BoxGeometry;

  constructor(isLowPoly: boolean = false) {
    const seg = isLowPoly ? 16 : 24;

    this.collarGeo = this.track(new THREE.CylinderGeometry(0.32, 0.35, 0.08, seg));
    this.brassRingGeo = this.track(new THREE.TorusGeometry(0.285, 0.022, 8, seg));
    this.brassRingGeo.rotateX(Math.PI / 2);

    // Pawn
    this.pawnBodyGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.31, 0.0),
          new THREE.Vector2(0.30, 0.09),
          new THREE.Vector2(0.22, 0.16),
          new THREE.Vector2(0.16, 0.25),
          new THREE.Vector2(0.11, 0.44),
          new THREE.Vector2(0.16, 0.50),
          new THREE.Vector2(0.12, 0.54),
          new THREE.Vector2(0.0, 0.55),
        ],
        seg,
      ),
    );
    this.pawnOrbGeo = this.track(new THREE.SphereGeometry(0.145, seg, 14));

    // Rook
    this.rookBodyGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.34, 0.0),
          new THREE.Vector2(0.33, 0.11),
          new THREE.Vector2(0.25, 0.20),
          new THREE.Vector2(0.21, 0.56),
          new THREE.Vector2(0.27, 0.65),
          new THREE.Vector2(0.27, 0.78),
          new THREE.Vector2(0.19, 0.78),
          new THREE.Vector2(0.19, 0.71),
          new THREE.Vector2(0.0, 0.71),
        ],
        seg,
      ),
    );
    this.rookMerlonGeo = this.track(new THREE.BoxGeometry(0.11, 0.11, 0.09));

    // Knight
    this.knightBaseGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.34, 0.0),
          new THREE.Vector2(0.33, 0.11),
          new THREE.Vector2(0.25, 0.21),
          new THREE.Vector2(0.22, 0.30),
          new THREE.Vector2(0.0, 0.30),
        ],
        seg,
      ),
    );

    const horseShape = new THREE.Shape();
    horseShape.moveTo(-0.14, 0.0);
    horseShape.lineTo(0.15, 0.0);
    horseShape.quadraticCurveTo(0.20, 0.25, 0.11, 0.45);
    horseShape.lineTo(0.23, 0.52);
    horseShape.lineTo(0.19, 0.61);
    horseShape.lineTo(0.04, 0.66);
    horseShape.lineTo(-0.02, 0.74);
    horseShape.lineTo(-0.09, 0.66);
    horseShape.quadraticCurveTo(-0.22, 0.42, -0.14, 0.0);

    this.knightHeadGeo = this.track(
      new THREE.ExtrudeGeometry(horseShape, {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.03,
        bevelSegments: 2,
      }),
    );
    this.knightHeadGeo.translate(0, 0, -0.09);
    this.knightEarGeo = this.track(new THREE.ConeGeometry(0.042, 0.13, 8));

    // Bishop
    this.bishopBodyGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.33, 0.0),
          new THREE.Vector2(0.32, 0.10),
          new THREE.Vector2(0.23, 0.18),
          new THREE.Vector2(0.17, 0.28),
          new THREE.Vector2(0.12, 0.58),
          new THREE.Vector2(0.20, 0.64),
          new THREE.Vector2(0.13, 0.68),
          new THREE.Vector2(0.0, 0.68),
        ],
        seg,
      ),
    );
    this.bishopHeadGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.13, 0.0),
          new THREE.Vector2(0.17, 0.11),
          new THREE.Vector2(0.13, 0.24),
          new THREE.Vector2(0.04, 0.34),
          new THREE.Vector2(0.0, 0.35),
        ],
        seg,
      ),
    );
    this.bishopOrbGeo = this.track(new THREE.SphereGeometry(0.055, 12, 10));

    // Queen
    this.queenBodyGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.36, 0.0),
          new THREE.Vector2(0.35, 0.11),
          new THREE.Vector2(0.25, 0.20),
          new THREE.Vector2(0.19, 0.32),
          new THREE.Vector2(0.14, 0.72),
          new THREE.Vector2(0.24, 0.82),
          new THREE.Vector2(0.18, 0.90),
          new THREE.Vector2(0.25, 1.03),
          new THREE.Vector2(0.15, 1.04),
          new THREE.Vector2(0.0, 0.96),
        ],
        seg,
      ),
    );
    this.queenCrownPointGeo = this.track(new THREE.SphereGeometry(0.042, 10, 8));
    this.queenOrbGeo = this.track(new THREE.SphereGeometry(0.075, 12, 10));

    // King
    this.kingBodyGeo = this.track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.37, 0.0),
          new THREE.Vector2(0.36, 0.12),
          new THREE.Vector2(0.26, 0.22),
          new THREE.Vector2(0.20, 0.36),
          new THREE.Vector2(0.15, 0.78),
          new THREE.Vector2(0.26, 0.88),
          new THREE.Vector2(0.19, 0.96),
          new THREE.Vector2(0.26, 1.12),
          new THREE.Vector2(0.0, 1.12),
        ],
        seg,
      ),
    );
    this.kingCrossVGeo = this.track(new THREE.BoxGeometry(0.07, 0.24, 0.07));
    this.kingCrossHGeo = this.track(new THREE.BoxGeometry(0.19, 0.065, 0.07));
  }

  private track<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  public buildPieceMesh(
    type: PieceType,
    color: PieceColor,
    materials: ChessMaterialsBundle,
  ): THREE.Group {
    const group = new THREE.Group();
    const mainMat =
      color === 'w' ? materials.whitePieceMain : materials.blackPieceMain;
    const accentMat =
      color === 'w' ? materials.whitePieceAccent : materials.blackPieceAccent;

    // 1. Weighted base collar + brass inlay ring (shared structural base)
    const collar = new THREE.Mesh(this.collarGeo, mainMat);
    collar.position.y = 0.04;
    collar.castShadow = true;
    collar.receiveShadow = true;
    group.add(collar);

    const ring = new THREE.Mesh(this.brassRingGeo, accentMat);
    ring.position.y = 0.105;
    ring.castShadow = true;
    group.add(ring);

    switch (type) {
      case 'p': {
        const body = new THREE.Mesh(this.pawnBodyGeo, mainMat);
        body.position.y = 0.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const orb = new THREE.Mesh(this.pawnOrbGeo, mainMat);
        orb.position.y = 0.67;
        orb.castShadow = true;
        group.add(orb);
        break;
      }

      case 'r': {
        const body = new THREE.Mesh(this.rookBodyGeo, mainMat);
        body.position.y = 0.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // 4 crenellations around turret rim
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2 + Math.PI / 4;
          const merlon = new THREE.Mesh(this.rookMerlonGeo, mainMat);
          merlon.position.set(
            Math.cos(angle) * 0.21,
            0.87,
            Math.sin(angle) * 0.21,
          );
          merlon.rotation.y = -angle;
          merlon.castShadow = true;
          group.add(merlon);
        }

        const rimAccent = new THREE.Mesh(this.brassRingGeo, accentMat);
        rimAccent.scale.setScalar(0.84);
        rimAccent.position.y = 0.69;
        group.add(rimAccent);
        break;
      }

      case 'n': {
        const base = new THREE.Mesh(this.knightBaseGeo, mainMat);
        base.position.y = 0.05;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        const headGroup = new THREE.Group();
        // Face forward (+Z for White, -Z for Black via group rotation)
        headGroup.rotation.y = color === 'w' ? -Math.PI / 2 : Math.PI / 2;

        const head = new THREE.Mesh(this.knightHeadGeo, mainMat);
        head.position.y = 0.30;
        head.castShadow = true;
        head.receiveShadow = true;
        headGroup.add(head);

        const earL = new THREE.Mesh(this.knightEarGeo, accentMat);
        earL.position.set(-0.02, 1.03, 0.06);
        earL.rotation.z = 0.15;
        headGroup.add(earL);

        const earR = new THREE.Mesh(this.knightEarGeo, accentMat);
        earR.position.set(-0.02, 1.03, -0.06);
        earR.rotation.z = 0.15;
        headGroup.add(earR);

        group.add(headGroup);
        break;
      }

      case 'b': {
        const body = new THREE.Mesh(this.bishopBodyGeo, mainMat);
        body.position.y = 0.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const mitre = new THREE.Mesh(this.bishopHeadGeo, mainMat);
        mitre.position.y = 0.72;
        mitre.castShadow = true;
        group.add(mitre);

        const collarAccent = new THREE.Mesh(this.brassRingGeo, accentMat);
        collarAccent.scale.setScalar(0.65);
        collarAccent.position.y = 0.70;
        group.add(collarAccent);

        const finial = new THREE.Mesh(this.bishopOrbGeo, accentMat);
        finial.position.y = 1.09;
        finial.castShadow = true;
        group.add(finial);
        break;
      }

      case 'q': {
        const body = new THREE.Mesh(this.queenBodyGeo, mainMat);
        body.position.y = 0.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // 6 jewel tips on scalloped crown
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI * 2) / 6;
          const gem = new THREE.Mesh(this.queenCrownPointGeo, accentMat);
          gem.position.set(
            Math.cos(angle) * 0.22,
            1.10,
            Math.sin(angle) * 0.22,
          );
          gem.castShadow = true;
          group.add(gem);
        }

        const crownOrb = new THREE.Mesh(this.queenOrbGeo, accentMat);
        crownOrb.position.y = 1.13;
        crownOrb.castShadow = true;
        group.add(crownOrb);
        break;
      }

      case 'k': {
        const body = new THREE.Mesh(this.kingBodyGeo, mainMat);
        body.position.y = 0.05;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const crownBand = new THREE.Mesh(this.brassRingGeo, accentMat);
        crownBand.scale.setScalar(0.76);
        crownBand.position.y = 0.94;
        group.add(crownBand);

        const crossV = new THREE.Mesh(this.kingCrossVGeo, accentMat);
        crossV.position.y = 1.28;
        crossV.castShadow = true;
        group.add(crossV);

        const crossH = new THREE.Mesh(this.kingCrossHGeo, accentMat);
        crossH.position.y = 1.32;
        crossH.castShadow = true;
        group.add(crossH);
        break;
      }
    }

    return group;
  }

  public dispose(): void {
    for (const g of this.geometries) {
      g.dispose();
    }
  }
}
