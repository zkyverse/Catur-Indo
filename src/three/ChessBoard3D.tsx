import { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Chess } from 'chess.js';
import { createChessMaterials, createBoardCoordinateTexture } from './chessMaterials';
import { PieceGeometryCache } from './chessPieceGeometries';
import { FILES, RANKS, squareToCoords } from '../game/chessRules';
import type {
  ExecutedMoveVisual,
  GameShellState,
  LegalTargetInfo,
  PieceColor,
  PieceType,
} from '../game/types';

export interface ChessBoard3DProps {
  fen: string;
  selectedSquare: string | null;
  legalTargets: LegalTargetInfo[];
  lastMove: { from: string; to: string } | null;
  lastExecutedMove: ExecutedMoveVisual | null;
  hintMove: { from: string; to: string } | null;
  checkedKingSquare: string | null;
  playerColor: PieceColor;
  boardFlipped: boolean;
  shellState: GameShellState;
  cameraResetSignal: number;
  onSquareClick: (square: string) => void;
}

const SQUARE_SIZE = 1.0;
const BOARD_TOP_Y = 0.16;

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _e1 = new THREE.Euler();
const _s1 = new THREE.Vector3();
const _m1 = new THREE.Matrix4();
const _c1 = new THREE.Color();

function squareToWorld(square: string): { x: number; z: number } {
  const { file, rank } = squareToCoords(square);
  // a1 is (-3.5, +3.5), h8 is (+3.5, -3.5)
  return {
    x: (file - 3.5) * SQUARE_SIZE,
    z: (3.5 - rank) * SQUARE_SIZE,
  };
}

interface PieceEntity {
  id: string;
  type: PieceType;
  color: PieceColor;
  square: string;
  group: THREE.Group;
  targetX: number;
  targetZ: number;
  startX: number;
  startZ: number;
  animT: number;
  animDuration: number;
  hopHeight: number;
  isAnimating: boolean;
  isCaptureLunge: boolean;
  squashT: number;
}

interface DyingPiece {
  group: THREE.Group;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  t: number;
  duration: number;
  flashDone: boolean;
}

interface ShardParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

export const ChessBoard3D = memo(function ChessBoard3D(props: ChessBoard3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Imperative bridge ref so React prop changes trigger scene sync without remounting WebGL
  const syncBridgeRef = useRef<{
    syncBoardFromProps: () => void;
    triggerCameraPreset: () => void;
    updateFlipTexture: (flipped: boolean) => void;
  } | null>(null);

  useEffect(() => {
    syncBridgeRef.current?.syncBoardFromProps();
  }, [
    props.fen,
    props.selectedSquare,
    props.legalTargets,
    props.lastMove,
    props.lastExecutedMove,
    props.hintMove,
    props.checkedKingSquare,
  ]);

  useEffect(() => {
    syncBridgeRef.current?.triggerCameraPreset();
  }, [props.boardFlipped, props.playerColor, props.shellState, props.cameraResetSignal]);

  useEffect(() => {
    syncBridgeRef.current?.updateFlipTexture(props.boardFlipped);
  }, [props.boardFlipped]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobileDevice =
      width < 768 ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1017);
    const sceneFog = new THREE.FogExp2(0x0d1017, 0.036);
    scene.fog = sceneFog;

    // Mandatory studio environment map via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initialAspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(
      initialAspect < 0.85 ? 50 : 42,
      initialAspect,
      0.1,
      120,
    );

    // Compute responsive camera preset based on horizontal FOV so entire board fits on portrait phones & laptops
    const getCameraTargetPos = (flipped: boolean, out: THREE.Vector3) => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      const aspect = w / h;
      const desiredFov = aspect < 0.85 ? 50 : 42;
      if (camera.fov !== desiredFov) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
      sceneFog.density = aspect < 0.85 ? 0.014 : 0.036;
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(desiredFov * 0.5));
      const tanHalfH = tanHalfV * aspect;
      const halfSpanNeeded = aspect < 0.85 ? 5.95 : 5.25;
      const requiredDist = Math.max(12.8, halfSpanNeeded / Math.max(0.15, tanHalfH));
      const distY = requiredDist * 0.72;
      const distZ = requiredDist * 0.69;
      out.set(0, distY, flipped ? -distZ : distZ);
    };

    getCameraTargetPos(propsRef.current.boardFlipped, camera.position);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.1, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 6.0;
    controls.maxDistance = 36.0;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI / 2 - 0.12;
    controls.rotateSpeed = isMobileDevice ? 0.68 : 0.75;
    controls.zoomSpeed = 0.85;

    // 2. Warm/Cool 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x8db9ea, 0x221710, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.28);
    keyLight.position.set(6.5, 11.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    const shadowSize = isSoftwareGl ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa5c9ff, 0.8);
    rimLight.position.set(-7, 6, -7);
    scene.add(rimLight);

    // 3. Materials & Shared Piece Geometries
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const materials = createChessMaterials(maxAniso);
    const pieceCache = new PieceGeometryCache(isSoftwareGl);

    // 4. Arena Table Plinth & Chess Board Construction
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Ground arena table disc so board is grounded in an atmospheric hall
    const arenaFloorGeo = new THREE.CylinderGeometry(18, 19, 0.4, 48);
    const arenaFloor = new THREE.Mesh(arenaFloorGeo, materials.pedestalStone);
    arenaFloor.position.y = -0.55;
    arenaFloor.receiveShadow = true;
    boardGroup.add(arenaFloor);

    // Pedestal under board
    const plinthGeo = new THREE.BoxGeometry(9.7, 0.36, 9.7);
    const plinthMesh = new THREE.Mesh(plinthGeo, materials.pedestalStone);
    plinthMesh.position.y = -0.18;
    plinthMesh.receiveShadow = true;
    boardGroup.add(plinthMesh);

    // Walnut & coordinate frame top
    const frameGeo = new THREE.BoxGeometry(9.2, 0.28, 9.2);
    const frameMesh = new THREE.Mesh(frameGeo, materials.boardFrame);
    frameMesh.position.y = 0.01;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    // Brass chamfer trim around outer rim
    const trimGeo = new THREE.BoxGeometry(9.28, 0.06, 9.28);
    const trimMesh = new THREE.Mesh(trimGeo, materials.brassTrim);
    trimMesh.position.y = 0.09;
    boardGroup.add(trimMesh);

    // 64 Squares (elevated >= 0.02 above frame to avoid Z-fighting)
    const squareGeo = new THREE.BoxGeometry(0.995, 0.05, 0.995);
    const hitboxGeo = new THREE.BoxGeometry(0.995, 0.14, 0.995);
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    const clickTargets: THREE.Object3D[] = [];

    // Highlight overlays
    const squareHighlightGeo = new THREE.PlaneGeometry(0.94, 0.94);
    squareHighlightGeo.rotateX(-Math.PI / 2);

    const legalDotGeo = new THREE.RingGeometry(0.11, 0.21, 20);
    legalDotGeo.rotateX(-Math.PI / 2);
    const captureRingGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    captureRingGeo.rotateX(-Math.PI / 2);

    const selectedMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const lastMoveMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const legalDotMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const captureRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const checkRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const hintMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const squareHighlightMeshes = new Map<string, THREE.Mesh>();
    const legalIndicatorMeshes: THREE.Mesh[] = [];

    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${RANKS[r]}`;
        const isLight = (f + r) % 2 === 1;
        const { x, z } = squareToWorld(sq);

        const sqMesh = new THREE.Mesh(
          squareGeo,
          isLight ? materials.lightSquare : materials.darkSquare,
        );
        sqMesh.position.set(x, BOARD_TOP_Y - 0.025, z);
        sqMesh.receiveShadow = true;
        boardGroup.add(sqMesh);

        const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
        hitbox.position.set(x, BOARD_TOP_Y + 0.05, z);
        hitbox.userData.square = sq;
        boardGroup.add(hitbox);
        clickTargets.push(hitbox);

        const hl = new THREE.Mesh(squareHighlightGeo, selectedMat);
        hl.position.set(x, BOARD_TOP_Y + 0.012, z);
        hl.visible = false;
        boardGroup.add(hl);
        squareHighlightMeshes.set(sq, hl);
      }
    }

    // Pool of 28 legal move indicators
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(legalDotGeo, legalDotMat);
      m.position.y = BOARD_TOP_Y + 0.018;
      m.visible = false;
      boardGroup.add(m);
      legalIndicatorMeshes.push(m);
    }

    // 5. Pooled Kill Animation Shockwave + 3D Shard Particles
    const shockwaveGeo = new THREE.RingGeometry(0.18, 0.34, 28);
    shockwaveGeo.rotateX(-Math.PI / 2);
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    shockwaveMesh.position.y = BOARD_TOP_Y + 0.025;
    shockwaveMesh.visible = false;
    boardGroup.add(shockwaveMesh);
    let shockwaveT = 1.0;

    const SHARD_COUNT = 28;
    const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.3,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
    });
    const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    shardInstanced.frustumCulled = false;
    shardInstanced.count = SHARD_COUNT;
    boardGroup.add(shardInstanced);

    const shards: ShardParticle[] = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
      shards.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        scale: 0,
        life: 0,
        maxLife: 0.6,
        colorHex: 0xfbbf24,
      });
      _m1.makeScale(0, 0, 0);
      shardInstanced.setMatrixAt(i, _m1);
      shardInstanced.setColorAt(i, _c1.setHex(0xffffff));
    }
    shardInstanced.instanceMatrix.needsUpdate = true;
    if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;

    const spawnKillBurst = (x: number, z: number, victimColor: PieceColor) => {
      shockwaveMesh.position.set(x, BOARD_TOP_Y + 0.025, z);
      shockwaveMesh.scale.setScalar(0.4);
      shockwaveMesh.visible = true;
      shockwaveT = 0;

      const primary = victimColor === 'w' ? 0xf5ebd8 : 0x2d3340;
      const accent = 0xf59e0b;

      for (let i = 0; i < SHARD_COUNT; i++) {
        const s = shards[i];
        const angle = (i / SHARD_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 1.8 + Math.random() * 3.4;
        s.active = true;
        s.x = x + (Math.random() - 0.5) * 0.25;
        s.y = BOARD_TOP_Y + 0.25 + Math.random() * 0.45;
        s.z = z + (Math.random() - 0.5) * 0.25;
        s.vx = Math.cos(angle) * speed;
        s.vy = 2.6 + Math.random() * 3.5;
        s.vz = Math.sin(angle) * speed;
        s.rx = Math.random() * Math.PI;
        s.ry = Math.random() * Math.PI;
        s.vrx = (Math.random() - 0.5) * 14;
        s.vry = (Math.random() - 0.5) * 14;
        s.scale = 0.75 + Math.random() * 0.75;
        s.life = 0;
        s.maxLife = 0.48 + Math.random() * 0.28;
        s.colorHex = i % 3 === 0 ? accent : primary;
        shardInstanced.setColorAt(i, _c1.setHex(s.colorHex));
      }
      if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
    };

    // 6. Active Chess Pieces State & Animation State
    const piecesGroup = new THREE.Group();
    boardGroup.add(piecesGroup);
    let activePieces: PieceEntity[] = [];
    const dyingPieces: DyingPiece[] = [];
    let lastSyncedFen = '';
    let lastHandledMoveKey = '';
    let pendingImpactFx: {
      triggered: boolean;
      x: number;
      z: number;
      victimColor: PieceColor;
      triggerAtT: number;
      attackerRef: PieceEntity;
    } | null = null;

    let hitstopTimer = 0;
    let cameraTrauma = 0;
    let cameraTransitionActive = false;
    const cameraDesiredPos = new THREE.Vector3();
    getCameraTargetPos(propsRef.current.boardFlipped, cameraDesiredPos);
    let turntableAngle = 0.35;

    controls.addEventListener('start', () => {
      cameraTransitionActive = false;
    });

    const rebuildAllPieces = (fen: string) => {
      for (const p of activePieces) {
        piecesGroup.remove(p.group);
      }
      for (const d of dyingPieces) {
        piecesGroup.remove(d.group);
      }
      dyingPieces.length = 0;
      pendingImpactFx = null;
      activePieces = [];

      const chess = new Chess(fen);
      const board = chess.board();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const cell = board[r][f];
          if (!cell) continue;
          const sq = cell.square;
          const { x, z } = squareToWorld(sq);
          const group = pieceCache.buildPieceMesh(
            cell.type as PieceType,
            cell.color as PieceColor,
            materials,
          );
          group.position.set(x, BOARD_TOP_Y, z);
          group.userData.square = sq;
          piecesGroup.add(group);
          activePieces.push({
            id: `${cell.color}_${cell.type}_${sq}`,
            type: cell.type as PieceType,
            color: cell.color as PieceColor,
            square: sq,
            group,
            targetX: x,
            targetZ: z,
            startX: x,
            startZ: z,
            animT: 1,
            animDuration: 0.28,
            hopHeight: 0.4,
            isAnimating: false,
            isCaptureLunge: false,
            squashT: 1,
          });
        }
      }
      lastSyncedFen = fen;
      renderer.shadowMap.needsUpdate = true;
    };

    const applyMoveVisual = (mv: ExecutedMoveVisual) => {
      const moveKey = `${mv.fen}|${mv.san}`;
      if (moveKey === lastHandledMoveKey) return;
      lastHandledMoveKey = moveKey;

      // Find mover at `mv.from`
      const mover = activePieces.find((p) => p.square === mv.from);
      if (!mover) {
        rebuildAllPieces(mv.fen);
        return;
      }

      // Handle capture ("ngekil") victim
      if (mv.captured && mv.capturedSquare) {
        const vIdx = activePieces.findIndex((p) => p.square === mv.capturedSquare);
        if (vIdx !== -1) {
          const victim = activePieces[vIdx];
          activePieces.splice(vIdx, 1);
          const { x: tx, z: tz } = squareToWorld(mv.to);
          const { x: fx, z: fz } = squareToWorld(mv.from);
          const dx = tx - fx;
          const dz = tz - fz;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          const nx = dx / len;
          const nz = dz / len;

          dyingPieces.push({
            group: victim.group,
            vx: nx * 3.8 + (Math.random() - 0.5) * 1.2,
            vy: 4.2,
            vz: nz * 3.8 + (Math.random() - 0.5) * 1.2,
            rx: (Math.random() > 0.5 ? 1 : -1) * 9.5,
            rz: (Math.random() > 0.5 ? 1 : -1) * 8.5,
            t: 0,
            duration: 0.48,
            flashDone: false,
          });

          pendingImpactFx = {
            triggered: false,
            x: tx,
            z: tz,
            victimColor: victim.color,
            triggerAtT: 0.55,
            attackerRef: mover,
          };
        }
      }

      // Handle Promotion visual mesh swap
      if (mv.promotion) {
        piecesGroup.remove(mover.group);
        const newGroup = pieceCache.buildPieceMesh(mv.promotion, mover.color, materials);
        newGroup.position.copy(mover.group.position);
        mover.group = newGroup;
        mover.type = mv.promotion;
        piecesGroup.add(newGroup);
      }

      const dest = squareToWorld(mv.to);
      mover.startX = mover.group.position.x;
      mover.startZ = mover.group.position.z;
      mover.targetX = dest.x;
      mover.targetZ = dest.z;
      mover.square = mv.to;
      mover.group.userData.square = mv.to;
      mover.animT = 0;
      mover.animDuration = mv.captured ? 0.34 : mover.type === 'n' ? 0.34 : 0.25;
      mover.hopHeight = mv.piece === 'n' ? 1.15 : mv.captured ? 0.65 : 0.28;
      mover.isAnimating = true;
      mover.isCaptureLunge = Boolean(mv.captured);
      mover.squashT = 1;

      // Handle Castling Rook simultaneous glide
      if (mv.isCastle) {
        const rankStr = mv.color === 'w' ? '1' : '8';
        const rookFrom = mv.isCastle === 'k' ? `h${rankStr}` : `a${rankStr}`;
        const rookTo = mv.isCastle === 'k' ? `f${rankStr}` : `d${rankStr}`;
        const rook = activePieces.find((p) => p.square === rookFrom);
        if (rook) {
          const rDest = squareToWorld(rookTo);
          rook.startX = rook.group.position.x;
          rook.startZ = rook.group.position.z;
          rook.targetX = rDest.x;
          rook.targetZ = rDest.z;
          rook.square = rookTo;
          rook.group.userData.square = rookTo;
          rook.animT = 0;
          rook.animDuration = 0.32;
          rook.hopHeight = 0.45;
          rook.isAnimating = true;
          rook.isCaptureLunge = false;
        }
      }

      lastSyncedFen = mv.fen;
    };

    const updateHighlights = () => {
      const {
        selectedSquare,
        legalTargets,
        lastMove,
        hintMove,
        checkedKingSquare,
      } = propsRef.current;

      // Reset all square highlights
      for (const [, hl] of squareHighlightMeshes) {
        hl.visible = false;
      }

      if (lastMove) {
        for (const sq of [lastMove.from, lastMove.to]) {
          const hl = squareHighlightMeshes.get(sq);
          if (hl) {
            hl.material = lastMoveMat;
            hl.visible = true;
          }
        }
      }

      if (hintMove) {
        for (const sq of [hintMove.from, hintMove.to]) {
          const hl = squareHighlightMeshes.get(sq);
          if (hl) {
            hl.material = hintMat;
            hl.visible = true;
          }
        }
      }

      if (checkedKingSquare) {
        const hl = squareHighlightMeshes.get(checkedKingSquare);
        if (hl) {
          hl.material = checkRingMat;
          hl.visible = true;
        }
      }

      if (selectedSquare) {
        const hl = squareHighlightMeshes.get(selectedSquare);
        if (hl) {
          hl.material = selectedMat;
          hl.visible = true;
        }
      }

      // Update legal dots / capture rings
      for (let i = 0; i < legalIndicatorMeshes.length; i++) {
        const ind = legalIndicatorMeshes[i];
        if (i < legalTargets.length) {
          const target = legalTargets[i];
          const { x, z } = squareToWorld(target.to);
          ind.position.set(x, BOARD_TOP_Y + 0.018, z);
          ind.geometry = target.isCapture ? captureRingGeo : legalDotGeo;
          ind.material = target.isCapture ? captureRingMat : legalDotMat;
          ind.visible = true;
        } else {
          ind.visible = false;
        }
      }
    };

    syncBridgeRef.current = {
      syncBoardFromProps: () => {
        const { fen, lastExecutedMove } = propsRef.current;
        if (lastExecutedMove && lastExecutedMove.fen === fen) {
          applyMoveVisual(lastExecutedMove);
        } else if (fen !== lastSyncedFen) {
          rebuildAllPieces(fen);
        }
        updateHighlights();
      },
      triggerCameraPreset: () => {
        if (propsRef.current.shellState !== 'title') {
          getCameraTargetPos(propsRef.current.boardFlipped, cameraDesiredPos);
          cameraTransitionActive = true;
        }
      },
      updateFlipTexture: (flipped: boolean) => {
        const oldMap = materials.boardFrame.map;
        const newMap = createBoardCoordinateTexture(flipped);
        newMap.anisotropy = maxAniso;
        materials.boardFrame.map = newMap;
        materials.boardFrame.needsUpdate = true;
        oldMap?.dispose();
      },
    };

    rebuildAllPieces(propsRef.current.fen);
    updateHighlights();
    if (propsRef.current.boardFlipped) {
      syncBridgeRef.current.updateFlipTexture(true);
    }

    // 7. Pointer Raycasting with Drag Threshold (prevents accidental move on camera orbit)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pointerDownTime = 0;
    let pointerIdDown: number | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pointerIdDown = e.pointerId;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownTime = performance.now();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pointerIdDown !== e.pointerId) return;
      pointerIdDown = null;
      if (propsRef.current.shellState !== 'playing') return;

      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      const elapsed = performance.now() - pointerDownTime;
      if (dist > 14 || elapsed > 1500) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);

      // 1. Check 3D piece meshes first so tapping upper body/crown selects that piece's square
      const pieceHits = raycaster.intersectObjects(piecesGroup.children, true);
      if (pieceHits.length > 0) {
        let obj: THREE.Object3D | null = pieceHits[0].object;
        while (obj && obj !== piecesGroup) {
          if (typeof obj.userData?.square === 'string') {
            propsRef.current.onSquareClick(obj.userData.square);
            return;
          }
          obj = obj.parent;
        }
      }

      // 2. Otherwise check board square hitboxes
      const hits = raycaster.intersectObjects(clickTargets, false);
      if (hits.length > 0) {
        const sq = hits[0].object.userData.square as string | undefined;
        if (sq) {
          propsRef.current.onSquareClick(sq);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 8. Responsive ResizeObserver
    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 0.85 ? 50 : 42;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      renderer.setSize(w, h);
      if (propsRef.current.shellState !== 'title') {
        getCameraTargetPos(propsRef.current.boardFlipped, cameraDesiredPos);
        camera.position.copy(cameraDesiredPos);
        controls.target.set(0, 0.25, 0);
        camera.lookAt(controls.target);
        cameraTransitionActive = false;
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Pre-compile shaders on GPU devices for zero first-move hitch
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 9. Game & Animation Loop (Clamped dt, hitstop, trauma shake, software-WebGL pacing)
    let frameId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const state = propsRef.current.shellState;

      // Title screen turntable flyover
      if (state === 'title') {
        turntableAngle += dt * 0.22;
        const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
        const radius = aspect < 0.85 ? 16.5 : 11.4;
        const camY = aspect < 0.85 ? 11.0 : 7.4;
        camera.position.set(
          Math.sin(turntableAngle) * radius,
          camY,
          Math.cos(turntableAngle) * radius,
        );
        controls.target.set(0, 0.2, 0);
        camera.lookAt(controls.target);
      } else {
        if (cameraTransitionActive) {
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            cameraDesiredPos.x,
            6.5,
            dt,
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            cameraDesiredPos.y,
            6.5,
            dt,
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            cameraDesiredPos.z,
            6.5,
            dt,
          );
          controls.target.x = THREE.MathUtils.damp(controls.target.x, 0, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, 0.25, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, 0, 7, dt);
          if (camera.position.distanceTo(cameraDesiredPos) < 0.03) {
            camera.position.copy(cameraDesiredPos);
            cameraTransitionActive = false;
          }
        }
        controls.update();
      }

      // Hitstop freeze for heavy kill impacts
      const simDt = hitstopTimer > 0 ? 0 : dt;
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
      }

      // Update moving pieces
      let anyShadowMoved = dyingPieces.length > 0;
      for (let i = 0; i < activePieces.length; i++) {
        const p = activePieces[i];
        if (p.isAnimating) anyShadowMoved = true;
        if (p.isAnimating && simDt > 0) {
          p.animT = Math.min(1, p.animT + simDt / p.animDuration);
          const ease =
            p.isCaptureLunge
              ? p.animT < 0.55
                ? 0.65 * Math.pow(p.animT / 0.55, 2)
                : 0.65 + 0.35 * (1 - Math.pow(1 - (p.animT - 0.55) / 0.45, 2))
              : 1 - Math.pow(1 - p.animT, 3);

          const curX = THREE.MathUtils.lerp(p.startX, p.targetX, ease);
          const curZ = THREE.MathUtils.lerp(p.startZ, p.targetZ, ease);
          const arcY = BOARD_TOP_Y + Math.sin(p.animT * Math.PI) * p.hopHeight;
          p.group.position.set(curX, arcY, curZ);

          // Trigger mid-lunge capture impact!
          if (
            pendingImpactFx &&
            !pendingImpactFx.triggered &&
            pendingImpactFx.attackerRef === p &&
            p.animT >= pendingImpactFx.triggerAtT
          ) {
            pendingImpactFx.triggered = true;
            hitstopTimer = 0.048;
            cameraTrauma = 0.42;
            spawnKillBurst(
              pendingImpactFx.x,
              pendingImpactFx.z,
              pendingImpactFx.victimColor,
            );
            pendingImpactFx = null;
          }

          if (p.animT >= 1) {
            p.isAnimating = false;
            p.group.position.set(p.targetX, BOARD_TOP_Y, p.targetZ);
            p.squashT = 0;
          }
        }

        // Squash-and-stretch landing spring
        if (p.squashT < 1 && simDt > 0) {
          p.squashT = Math.min(1, p.squashT + simDt * 5.2);
          const decay = Math.exp(-p.squashT * 6) * Math.sin(p.squashT * Math.PI * 2.5);
          const sy = 1 - decay * 0.16;
          const sxz = 1 + decay * 0.09;
          p.group.scale.set(sxz, sy, sxz);
        } else if (p.squashT >= 1) {
          p.group.scale.set(1, 1, 1);
        }
      }

      // Selected piece gentle hover elevation
      const selSq = propsRef.current.selectedSquare;
      for (let i = 0; i < activePieces.length; i++) {
        const p = activePieces[i];
        if (!p.isAnimating) {
          const targetY =
            selSq === p.square ? BOARD_TOP_Y + 0.16 : BOARD_TOP_Y;
          p.group.position.y = THREE.MathUtils.damp(
            p.group.position.y,
            targetY,
            14,
            dt,
          );
        }
      }

      // Dying captured pieces topple & dissolve
      for (let i = dyingPieces.length - 1; i >= 0; i--) {
        const d = dyingPieces[i];
        if (simDt > 0) {
          d.t += simDt;
          d.vy -= 14.5 * simDt;
          d.group.position.x += d.vx * simDt;
          d.group.position.y += d.vy * simDt;
          d.group.position.z += d.vz * simDt;
          d.group.rotation.x += d.rx * simDt;
          d.group.rotation.z += d.rz * simDt;
          const progress = Math.min(1, d.t / d.duration);
          const sc = Math.max(0.001, 1 - progress * progress);
          d.group.scale.setScalar(sc);
          if (progress >= 1) {
            piecesGroup.remove(d.group);
            dyingPieces.splice(i, 1);
          }
        }
      }

      // Shockwave ring expansion
      if (shockwaveT < 1) {
        shockwaveT = Math.min(1, shockwaveT + dt * 2.4);
        const s = 0.5 + shockwaveT * 2.1;
        shockwaveMesh.scale.setScalar(s);
        shockwaveMat.opacity = (1 - shockwaveT) * 0.85;
        if (shockwaveT >= 1) {
          shockwaveMesh.visible = false;
        }
      }

      // Pooled 3D shatter shards (zero allocations)
      let anyShardDirty = false;
      for (let i = 0; i < SHARD_COUNT; i++) {
        const s = shards[i];
        if (!s.active) continue;
        anyShardDirty = true;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          _m1.makeScale(0, 0, 0);
          shardInstanced.setMatrixAt(i, _m1);
          continue;
        }
        s.vy -= 13.5 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < BOARD_TOP_Y + 0.04) {
          s.y = BOARD_TOP_Y + 0.04;
          s.vy = Math.abs(s.vy) * 0.35;
          s.vx *= 0.72;
          s.vz *= 0.72;
        }
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        const lifeNorm = 1 - s.life / s.maxLife;
        const sc = s.scale * lifeNorm;
        _v1.set(s.x, s.y, s.z);
        _e1.set(s.rx, s.ry, 0);
        _q1.setFromEuler(_e1);
        _s1.set(sc, sc, sc);
        _m1.compose(_v1, _q1, _s1);
        shardInstanced.setMatrixAt(i, _m1);
      }
      if (anyShardDirty) {
        shardInstanced.instanceMatrix.needsUpdate = true;
      }

      // Camera Trauma Shake (saved & restored cleanly around render)
      let shakeX = 0;
      let shakeY = 0;
      if (cameraTrauma > 0) {
        const shake = cameraTrauma * cameraTrauma * 0.22;
        shakeX = (Math.random() - 0.5) * 2 * shake;
        shakeY = (Math.random() - 0.5) * 2 * shake;
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        cameraTrauma = Math.max(0, cameraTrauma - dt * 1.9);
      }

      if (anyShadowMoved) {
        renderer.shadowMap.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (shakeX !== 0 || shakeY !== 0) {
        camera.position.x -= shakeX;
        camera.position.y -= shakeY;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      // Dispose geometries & materials
      arenaFloorGeo.dispose();
      plinthGeo.dispose();
      frameGeo.dispose();
      trimGeo.dispose();
      squareGeo.dispose();
      hitboxGeo.dispose();
      hitboxMat.dispose();
      squareHighlightGeo.dispose();
      legalDotGeo.dispose();
      captureRingGeo.dispose();
      shockwaveGeo.dispose();
      shockwaveMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      selectedMat.dispose();
      lastMoveMat.dispose();
      legalDotMat.dispose();
      captureRingMat.dispose();
      checkRingMat.dispose();
      hintMat.dispose();
      pieceCache.dispose();
      materials.dispose();
      envTex.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="chess-canvas-container"
      className="fixed inset-0 w-full h-full touch-none"
    />
  );
});
