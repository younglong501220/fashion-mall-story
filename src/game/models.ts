import * as THREE from 'three';
import {
  CELL_SIZE,
  CUSTOMER_TYPES,
  FLOOR2_Y,
  FLOOR_OFFSET,
  GRID_SIZE,
  type CustomerTypeKey,
  type ShopType,
} from './constants';
import { gridToWorld, isReservedEntrance } from './pathfinding';

export interface EscalatorStepRef {
  mesh: THREE.Mesh;
  dir: 1 | -1;
  phase: number;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  roughness = 0.65,
  metalness = 0.05,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildMallEnvironment(): {
  mallGroup: THREE.Group;
  slidingDoorL: THREE.Mesh;
  slidingDoorR: THREE.Mesh;
} {
  const mallGroup = new THREE.Group();
  const totalW = GRID_SIZE * CELL_SIZE;

  const outdoorGround = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + 48, 0.4, totalW + 48),
    new THREE.MeshStandardMaterial({ color: 0xa7f3d0, roughness: 0.92, metalness: 0.0 }),
  );
  outdoorGround.position.set(0, -1.45, 0);
  outdoorGround.receiveShadow = true;
  mallGroup.add(outdoorGround);

  const basePlinth = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + 4.4, 1.2, totalW + 4.4),
    new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.85, metalness: 0.02 }),
  );
  basePlinth.position.set(0, -0.65, 0);
  basePlinth.receiveShadow = true;
  mallGroup.add(basePlinth);

  const treePositions = [
    [-FLOOR_OFFSET - 1.6, -FLOOR_OFFSET - 1.4],
    [FLOOR_OFFSET + 1.6, -FLOOR_OFFSET - 1.4],
    [-FLOOR_OFFSET - 1.6, FLOOR_OFFSET + 1.2],
    [FLOOR_OFFSET + 1.6, FLOOR_OFFSET + 1.2],
    [-8, FLOOR_OFFSET + 1.6],
    [8, FLOOR_OFFSET + 1.6],
  ];
  treePositions.forEach(([tx, tz]) => {
    const tree = new THREE.Group();
    tree.add(makeBox(0.9, 0.35, 0.9, 0x78350f, 0, 0.175, 0, 0.85, 0.02));
    tree.add(makeBox(0.28, 1.0, 0.28, 0x92400e, 0, 0.85, 0, 0.88, 0.0));
    tree.add(makeBox(1.15, 0.8, 1.15, 0x22c55e, 0, 1.55, 0, 0.78, 0.0));
    tree.add(makeBox(0.75, 0.55, 0.75, 0x4ade80, 0, 2.15, 0, 0.75, 0.0));
    tree.position.set(tx, -0.05, tz);
    mallGroup.add(tree);
  });

  const tileMatA = new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.28, metalness: 0.06 });
  const tileMatB = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.32, metalness: 0.06 });
  const tileMatEntrance = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.42, metalness: 0.04 });
  const tileGeo = new THREE.BoxGeometry(CELL_SIZE - 0.04, 0.2, CELL_SIZE - 0.04);

  for (let gx = 0; gx < GRID_SIZE; gx++) {
    for (let gz = 0; gz < GRID_SIZE; gz++) {
      const isEnt = isReservedEntrance(gx, gz, 0);
      const mat = isEnt ? tileMatEntrance : (gx + gz) % 2 === 0 ? tileMatA : tileMatB;
      const tile = new THREE.Mesh(tileGeo, mat);
      const p = gridToWorld(gx, gz, 0);
      tile.position.set(p.x, -0.1, p.z);
      tile.receiveShadow = true;
      mallGroup.add(tile);
    }
  }

  const wallFrameMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.12,
    depthWrite: false,
  });
  const mullionMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.65 });

  const buildCurtainWall = (
    length: number,
    height: number,
    posX: number,
    posY: number,
    posZ: number,
    rotY: number,
  ) => {
    const grp = new THREE.Group();
    const baseCurb = new THREE.Mesh(new THREE.BoxGeometry(length, 0.5, 0.28), wallFrameMat);
    baseCurb.position.y = 0.25;
    grp.add(baseCurb);

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.35, 0.3), wallFrameMat);
    topBeam.position.y = height - 0.17;
    grp.add(topBeam);

    const pane = new THREE.Mesh(new THREE.BoxGeometry(length - 0.2, height - 0.8, 0.08), glassMat);
    pane.position.y = height / 2;
    pane.renderOrder = 2;
    grp.add(pane);

    const count = Math.floor(length / 4);
    for (let i = 0; i <= count; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.24), mullionMat);
      post.position.set(-length / 2 + i * (length / count), height / 2, 0);
      post.castShadow = true;
      grp.add(post);
    }

    grp.position.set(posX, posY, posZ);
    grp.rotation.y = rotY;
    return grp;
  };

  mallGroup.add(buildCurtainWall(totalW, 4.1, 0, 0, -FLOOR_OFFSET - 0.15, 0));
  mallGroup.add(buildCurtainWall(totalW, 4.1, -FLOOR_OFFSET - 0.15, 0, 0, Math.PI / 2));

  const doorGroup = new THREE.Group();
  const doorFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 0.25), wallFrameMat);
  doorFrameLeft.position.set(-9, 0.25, FLOOR_OFFSET + 0.12);
  doorGroup.add(doorFrameLeft);

  const doorFrameRight = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 0.25), wallFrameMat);
  doorFrameRight.position.set(9, 0.25, FLOOR_OFFSET + 0.12);
  doorGroup.add(doorFrameRight);

  const archMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.25 });
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), archMat);
  archLeft.position.set(-2.1, 1.8, FLOOR_OFFSET + 0.15);
  archLeft.castShadow = true;
  doorGroup.add(archLeft);

  const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 0.45), archMat);
  archRight.position.set(2.1, 1.8, FLOOR_OFFSET + 0.15);
  archRight.castShadow = true;
  doorGroup.add(archRight);

  const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 0.7), archMat);
  archTop.position.set(0, 3.6, FLOOR_OFFSET + 0.15);
  archTop.castShadow = true;
  doorGroup.add(archTop);

  const signBar = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.45, 0.76),
    new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.25, metalness: 0.45 }),
  );
  signBar.position.set(0, 3.6, FLOOR_OFFSET + 0.16);
  doorGroup.add(signBar);

  const slidingDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.1), glassMat);
  slidingDoorL.position.set(-0.65, 1.4, FLOOR_OFFSET + 0.15);
  slidingDoorL.renderOrder = 3;
  doorGroup.add(slidingDoorL);

  const slidingDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.1), glassMat);
  slidingDoorR.position.set(0.65, 1.4, FLOOR_OFFSET + 0.15);
  slidingDoorR.renderOrder = 3;
  doorGroup.add(slidingDoorR);

  const outdoorCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.08, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.85, metalness: 0.0 }),
  );
  outdoorCarpet.position.set(0, 0.04, FLOOR_OFFSET + 1.2);
  outdoorCarpet.receiveShadow = true;
  doorGroup.add(outdoorCarpet);

  mallGroup.add(doorGroup);

  return { mallGroup, slidingDoorL, slidingDoorR };
}

export function buildFloor2Glass(): {
  floor2Group: THREE.Group;
  floor2GridHelper: THREE.GridHelper;
} {
  const totalW = GRID_SIZE * CELL_SIZE;
  const floor2Group = new THREE.Group();
  floor2Group.visible = false;

  const glassFloorMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.2,
    depthWrite: false,
  });

  const floor2Slab = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.14, totalW), glassFloorMat);
  floor2Slab.position.set(0, FLOOR2_Y - 0.07, 0);
  floor2Slab.receiveShadow = true;
  floor2Slab.renderOrder = 4;
  floor2Group.add(floor2Slab);

  const floor2GridHelper = new THREE.GridHelper(totalW, GRID_SIZE, 0x2563eb, 0x60a5fa);
  floor2GridHelper.position.set(0, FLOOR2_Y + 0.02, 0);
  const gridMat = floor2GridHelper.material as THREE.Material;
  gridMat.transparent = true;
  gridMat.opacity = 0.35;
  gridMat.polygonOffset = true;
  gridMat.polygonOffsetFactor = -1;
  gridMat.polygonOffsetUnits = -1;
  floor2Group.add(floor2GridHelper);

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.18,
  });

  const cornerCoords: Array<[number, number]> = [
    [-FLOOR_OFFSET, -FLOOR_OFFSET],
    [FLOOR_OFFSET, -FLOOR_OFFSET],
    [-FLOOR_OFFSET, FLOOR_OFFSET],
    [FLOOR_OFFSET, FLOOR_OFFSET],
  ];

  cornerCoords.forEach(([cx, cz]) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.4, FLOOR2_Y, 0.4), chromeMat);
    pillar.position.set(cx, FLOOR2_Y / 2, cz);
    pillar.castShadow = true;
    floor2Group.add(pillar);
  });

  const buildRailing = (len: number, px: number, pz: number, ry: number) => {
    const rGrp = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.9, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        depthWrite: false,
      }),
    );
    glass.position.y = 0.45;
    glass.renderOrder = 5;
    rGrp.add(glass);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.16), chromeMat);
    rail.position.y = 0.95;
    rGrp.add(rail);

    rGrp.position.set(px, FLOOR2_Y, pz);
    rGrp.rotation.y = ry;
    return rGrp;
  };

  floor2Group.add(buildRailing(totalW, 0, -FLOOR_OFFSET, 0));
  floor2Group.add(buildRailing(totalW, 0, FLOOR_OFFSET, 0));
  floor2Group.add(buildRailing(totalW, -FLOOR_OFFSET, 0, Math.PI / 2));
  floor2Group.add(buildRailing(totalW, FLOOR_OFFSET, 0, Math.PI / 2));

  return { floor2Group, floor2GridHelper };
}

export function createShopMesh(type: ShopType, escalatorSteps: EscalatorStepRef[]): THREE.Group {
  const grp = new THREE.Group();

  if (type === 'escalator') {
    const sideMat = 0x64748b;
    grp.add(makeBox(0.12, 0.4, 1.9, sideMat, -0.82, 0.2, 0, 0.35, 0.6));
    grp.add(makeBox(0.12, 0.4, 1.9, sideMat, 0, 0.2, 0, 0.35, 0.6));
    grp.add(makeBox(0.12, 0.4, 1.9, sideMat, 0.82, 0.2, 0, 0.35, 0.6));

    const slopeLen = Math.sqrt(1.8 * 1.8 + FLOOR2_Y * FLOOR2_Y);
    const angle = Math.atan2(FLOOR2_Y, 1.8);

    [-0.82, 0, 0.82].forEach((lx) => {
      const beam = makeBox(0.1, 0.35, slopeLen, 0x94a3b8, lx, FLOOR2_Y / 2, 0, 0.25, 0.75);
      beam.rotation.x = angle;
      grp.add(beam);

      const handrail = makeBox(0.12, 0.12, slopeLen, 0x1e293b, lx, FLOOR2_Y / 2 + 0.55, 0, 0.4, 0.2);
      handrail.rotation.x = angle;
      grp.add(handrail);

      const glassSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.5, slopeLen),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.42,
          roughness: 0.1,
          depthWrite: false,
        }),
      );
      glassSide.position.set(lx, FLOOR2_Y / 2 + 0.28, 0);
      glassSide.rotation.x = angle;
      glassSide.renderOrder = 6;
      grp.add(glassSide);
    });

    const numSteps = 9;
    for (let i = 0; i < numSteps; i++) {
      const stepUp = makeBox(0.68, 0.14, 0.28, 0xcbd5e1, -0.41, 0, 0, 0.35, 0.55);
      const trimUp = makeBox(0.68, 0.04, 0.06, 0xfacc15, 0, 0.08, 0.11, 0.4, 0.2);
      stepUp.add(trimUp);
      grp.add(stepUp);
      escalatorSteps.push({ mesh: stepUp, dir: 1, phase: i / numSteps });

      const stepDn = makeBox(0.68, 0.14, 0.28, 0xcbd5e1, 0.41, 0, 0, 0.35, 0.55);
      const trimDn = makeBox(0.68, 0.04, 0.06, 0xfacc15, 0, 0.08, 0.11, 0.4, 0.2);
      stepDn.add(trimDn);
      grp.add(stepDn);
      escalatorSteps.push({ mesh: stepDn, dir: -1, phase: i / numSteps });
    }
    return grp;
  }

  // Shared grounded plinth
  grp.add(makeBox(1.82, 0.1, 1.82, 0xf8fafc, 0, 0.05, 0, 0.35, 0.05));

  if (type === 'tee') {
    grp.add(makeBox(1.72, 0.1, 1.72, 0xdbeafe, 0, 0.12, 0, 0.4, 0.05));
    grp.add(makeBox(1.7, 1.55, 0.22, 0xf1f5f9, 0, 0.9, -0.75, 0.6, 0.05));
    grp.add(makeBox(1.78, 0.46, 0.3, 0x2563eb, 0, 1.75, -0.72, 0.3, 0.2));
    grp.add(makeBox(0.32, 0.28, 0.08, 0xffffff, 0, 1.75, -0.55, 0.5, 0.0));
    grp.add(makeBox(0.54, 0.12, 0.08, 0xffffff, 0, 1.82, -0.55, 0.5, 0.0));

    [-0.48, 0.1].forEach((rx, idx) => {
      grp.add(makeBox(0.1, 0.85, 0.7, 0x64748b, rx, 0.55, -0.05, 0.25, 0.75));
      const colors = idx === 0 ? [0xef4444, 0xfacc15, 0x3b82f6] : [0x10b981, 0xf97316, 0xec4899];
      colors.forEach((c, ci) => {
        grp.add(makeBox(0.28, 0.42, 0.16, c, rx, 0.68, -0.26 + ci * 0.22, 0.8, 0.0));
      });
    });

    grp.add(makeBox(0.55, 0.65, 0.5, 0x93c5fd, 0.56, 0.42, 0.35, 0.55, 0.05));
    grp.add(makeBox(0.24, 0.22, 0.2, 0x1e293b, 0.56, 0.85, 0.35, 0.25, 0.4));
  } else if (type === 'tea') {
    grp.add(makeBox(1.72, 0.1, 1.72, 0xdcfce7, 0, 0.12, 0, 0.4, 0.05));
    grp.add(makeBox(1.6, 0.78, 0.5, 0x10b981, 0, 0.5, 0.25, 0.55, 0.05));
    grp.add(makeBox(1.66, 0.1, 0.58, 0xffffff, 0, 0.92, 0.25, 0.2, 0.1));
    grp.add(makeBox(1.6, 1.4, 0.25, 0xecfdf5, 0, 0.8, -0.68, 0.6, 0.02));
    grp.add(makeBox(0.45, 0.55, 0.25, 0x34d399, -0.4, 0.95, -0.45, 0.3, 0.4));
    grp.add(makeBox(0.45, 0.55, 0.25, 0xfbbf24, 0.35, 0.95, -0.45, 0.3, 0.4));

    for (let i = 0; i < 5; i++) {
      grp.add(makeBox(0.34, 0.14, 0.9, i % 2 === 0 ? 0x22c55e : 0xffffff, -0.68 + i * 0.34, 1.55, -0.25, 0.7, 0.0));
    }

    grp.add(makeBox(0.46, 0.55, 0.46, 0xfde68a, 0.45, 1.9, -0.4, 0.35, 0.05));
    grp.add(makeBox(0.48, 0.15, 0.48, 0x451a03, 0.45, 1.7, -0.4, 0.6, 0.0));
    grp.add(makeBox(0.52, 0.1, 0.52, 0xffffff, 0.45, 2.2, -0.4, 0.45, 0.0));
    grp.add(makeBox(0.08, 0.42, 0.08, 0xf43f5e, 0.45, 2.42, -0.4, 0.3, 0.1));
  } else if (type === 'dress') {
    grp.add(makeBox(1.74, 0.12, 1.74, 0xfce7f3, 0, 0.12, 0, 0.3, 0.08));
    grp.add(makeBox(1.66, 1.65, 0.22, 0xf472b6, 0, 0.95, -0.74, 0.55, 0.05));
    grp.add(makeBox(1.74, 0.2, 0.28, 0xfacc15, 0, 1.82, -0.72, 0.2, 0.8));
    grp.add(makeBox(0.55, 1.1, 0.08, 0xe0f2fe, -0.48, 0.85, -0.58, 0.08, 0.85));
    grp.add(makeBox(0.9, 0.24, 0.9, 0xfbcfe8, 0.1, 0.26, 0.08, 0.4, 0.1));
    grp.add(makeBox(0.65, 0.28, 0.65, 0xf43f5e, 0.1, 0.52, 0.08, 0.78, 0.0));
    grp.add(makeBox(0.42, 0.28, 0.42, 0xfb7185, 0.1, 0.78, 0.08, 0.75, 0.0));
    grp.add(makeBox(0.24, 0.3, 0.22, 0xffe4e6, 0.1, 1.05, 0.08, 0.6, 0.0));
    grp.add(makeBox(0.18, 0.18, 0.18, 0xfacc15, 0.1, 1.32, 0.08, 0.18, 0.88));
    grp.add(makeBox(0.1, 0.5, 0.1, 0xfacc15, -0.58, 0.38, 0.58, 0.2, 0.85));
    grp.add(makeBox(0.1, 0.5, 0.1, 0xfacc15, 0.62, 0.38, 0.58, 0.2, 0.85));
  } else if (type === 'bag') {
    grp.add(makeBox(1.74, 0.12, 1.74, 0x1e293b, 0, 0.12, 0, 0.25, 0.2));
    grp.add(makeBox(0.7, 0.14, 1.5, 0xb91c1c, 0, 0.13, 0.1, 0.85, 0.0));
    grp.add(makeBox(1.7, 1.7, 0.22, 0x0f172a, 0, 0.95, -0.74, 0.35, 0.25));
    grp.add(makeBox(1.2, 0.32, 0.28, 0xfacc15, 0, 1.75, -0.7, 0.18, 0.88));

    const bagData = [
      { x: -0.52, z: 0.15, c: 0xef4444 },
      { x: 0.52, z: 0.15, c: 0xd97706 },
      { x: 0, z: -0.35, c: 0xfacc15 },
    ];
    bagData.forEach((b) => {
      grp.add(makeBox(0.46, 0.65, 0.46, 0xf59e0b, b.x, 0.45, b.z, 0.22, 0.8));
      grp.add(makeBox(0.28, 0.24, 0.16, b.c, b.x, 0.92, b.z, 0.35, 0.15));
      grp.add(makeBox(0.16, 0.1, 0.08, 0xfef08a, b.x, 1.08, b.z, 0.2, 0.85));
      const glassCube = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.38,
          roughness: 0.08,
          depthWrite: false,
        }),
      );
      glassCube.position.set(b.x, 0.98, b.z);
      glassCube.renderOrder = 6;
      grp.add(glassCube);
    });
  } else if (type === 'plant') {
    grp.add(makeBox(1.74, 0.1, 1.74, 0xecfccb, 0, 0.12, 0, 0.75, 0.0));
    grp.add(makeBox(0.8, 0.35, 0.8, 0x92400e, -0.32, 0.28, -0.32, 0.85, 0.02));
    grp.add(makeBox(0.24, 0.8, 0.24, 0x78350f, -0.32, 0.78, -0.32, 0.88, 0.0));
    grp.add(makeBox(0.88, 0.55, 0.88, 0x22c55e, -0.32, 1.25, -0.32, 0.75, 0.0));
    grp.add(makeBox(0.58, 0.35, 0.58, 0x4ade80, -0.32, 1.65, -0.32, 0.72, 0.0));
    grp.add(makeBox(0.16, 0.16, 0.16, 0xf43f5e, -0.5, 0.52, -0.05, 0.6, 0.0));
    grp.add(makeBox(0.16, 0.16, 0.16, 0xfacc15, -0.1, 0.52, -0.5, 0.6, 0.0));
    grp.add(makeBox(0.95, 0.12, 0.4, 0xd97706, 0.25, 0.36, 0.4, 0.7, 0.05));
    grp.add(makeBox(0.12, 0.26, 0.36, 0x334155, -0.1, 0.2, 0.4, 0.35, 0.65));
    grp.add(makeBox(0.12, 0.26, 0.36, 0x334155, 0.6, 0.2, 0.4, 0.35, 0.65));
    grp.add(makeBox(0.12, 1.4, 0.12, 0x1e293b, 0.58, 0.8, -0.48, 0.3, 0.7));
    const lampGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      }),
    );
    lampGlow.position.set(0.58, 1.55, -0.48);
    grp.add(lampGlow);
  } else if (type === 'restroom') {
    // 男女用廁所：左藍男廁 (♂) + 右粉紅女廁 (♀) + 中央隔間牆、雙洗手台與雙色指示牌
    grp.add(makeBox(0.84, 0.1, 1.72, 0xdbeafe, -0.43, 0.12, 0, 0.25, 0.05)); // 男廁藍瓷磚
    grp.add(makeBox(0.84, 0.1, 1.72, 0xfce7f3, 0.43, 0.12, 0, 0.25, 0.05)); // 女廁粉瓷磚
    // 背牆與中央分隔牆
    grp.add(makeBox(1.74, 1.6, 0.18, 0xf8fafc, 0, 0.9, -0.76, 0.35, 0.05));
    grp.add(makeBox(0.12, 1.55, 1.55, 0xe2e8f0, 0, 0.88, -0.05, 0.4, 0.08));
    // 左右外隔板
    grp.add(makeBox(0.1, 1.4, 1.55, 0xcbd5e1, -0.82, 0.8, -0.05, 0.4, 0.08));
    grp.add(makeBox(0.1, 1.4, 1.55, 0xcbd5e1, 0.82, 0.8, -0.05, 0.4, 0.08));
    // 頂部雙色男女標誌門楣 (左藍 / 右粉)
    grp.add(makeBox(0.86, 0.42, 0.24, 0x2563eb, -0.43, 1.82, -0.72, 0.3, 0.2));
    grp.add(makeBox(0.86, 0.42, 0.24, 0xec4899, 0.43, 1.82, -0.72, 0.3, 0.2));
    // 藍方塊人形(男) & 粉方塊裙形(女)
    grp.add(makeBox(0.16, 0.26, 0.06, 0xffffff, -0.43, 1.82, -0.58, 0.4, 0.0));
    grp.add(makeBox(0.22, 0.22, 0.06, 0xffffff, 0.43, 1.8, -0.58, 0.4, 0.0));
    // 男廁隔間門與小便斗/洗手台
    grp.add(makeBox(0.56, 1.15, 0.1, 0x60a5fa, -0.42, 0.72, -0.42, 0.45, 0.1));
    grp.add(makeBox(0.45, 0.52, 0.32, 0xffffff, -0.42, 0.42, 0.22, 0.2, 0.15)); // 洗手台
    grp.add(makeBox(0.08, 0.18, 0.08, 0x94a3b8, -0.42, 0.76, 0.14, 0.18, 0.85)); // 鍍鉻水龍頭
    grp.add(makeBox(0.38, 0.45, 0.05, 0xbae6fd, -0.42, 1.1, 0.08, 0.08, 0.9)); // 鏡子
    // 女廁隔間門與梳妝洗手台
    grp.add(makeBox(0.56, 1.15, 0.1, 0xf472b6, 0.42, 0.72, -0.42, 0.45, 0.1));
    grp.add(makeBox(0.45, 0.52, 0.32, 0xffffff, 0.42, 0.42, 0.22, 0.2, 0.15));
    grp.add(makeBox(0.08, 0.18, 0.08, 0x94a3b8, 0.42, 0.76, 0.14, 0.18, 0.85));
    grp.add(makeBox(0.38, 0.45, 0.05, 0xbae6fd, 0.42, 1.1, 0.08, 0.08, 0.9));
  } else if (type === 'snack') {
    // 小吃部：暖紅橘和風木攤位 + 紅白燈籠 + 熱食蒸籠關東煮吧台 + 圓凳
    grp.add(makeBox(1.74, 0.1, 1.74, 0xffedd5, 0, 0.12, 0, 0.65, 0.02));
    grp.add(makeBox(1.68, 1.48, 0.22, 0x7c2d12, 0, 0.86, -0.74, 0.75, 0.05));
    // 橘紅招牌與條紋屋簷
    grp.add(makeBox(1.76, 0.4, 0.28, 0xea580c, 0, 1.72, -0.7, 0.4, 0.1));
    for (let i = 0; i < 5; i++) {
      grp.add(makeBox(0.34, 0.15, 0.82, i % 2 === 0 ? 0xf97316 : 0xfef3c7, -0.68 + i * 0.34, 1.48, -0.25, 0.65, 0.0));
    }
    // 兩盞發光紅燈籠
    [-0.64, 0.64].forEach((lx) => {
      const lantern = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.32, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        }),
      );
      lantern.position.set(lx, 1.25, 0.14);
      grp.add(lantern);
    });
    // 木紋料理檯與關東煮/拉麵碗
    grp.add(makeBox(1.52, 0.72, 0.48, 0xb45309, 0, 0.48, 0.15, 0.72, 0.05));
    grp.add(makeBox(1.58, 0.08, 0.54, 0xfef3c7, 0, 0.86, 0.15, 0.35, 0.05));
    grp.add(makeBox(0.42, 0.22, 0.32, 0x94a3b8, -0.38, 1.0, 0.12, 0.25, 0.75)); // 鐵鍋
    grp.add(makeBox(0.24, 0.14, 0.24, 0xfef08a, 0.28, 0.97, 0.15, 0.4, 0.0)); // 美食碗
    // 前方兩張小吃圓凳
    grp.add(makeBox(0.26, 0.34, 0.26, 0xdc2626, -0.38, 0.29, 0.58, 0.5, 0.1));
    grp.add(makeBox(0.26, 0.34, 0.26, 0xdc2626, 0.38, 0.29, 0.58, 0.5, 0.1));
  } else if (type === 'icecream') {
    // 冰淇淋店：粉藍夢幻吧台 + 冰櫃展示 + 屋頂巨型雙球甜筒像素雕像
    grp.add(makeBox(1.74, 0.1, 1.74, 0xe0f2fe, 0, 0.12, 0, 0.35, 0.05));
    grp.add(makeBox(1.66, 1.45, 0.22, 0xfdf2f8, 0, 0.85, -0.74, 0.5, 0.05));
    // 藍白條紋遮陽棚
    for (let i = 0; i < 5; i++) {
      grp.add(makeBox(0.34, 0.14, 0.86, i % 2 === 0 ? 0x38bdf8 : 0xffffff, -0.68 + i * 0.34, 1.54, -0.25, 0.55, 0.05));
    }
    // 玻璃冰淇淋冷櫃
    grp.add(makeBox(1.45, 0.65, 0.52, 0xf472b6, 0, 0.44, 0.22, 0.45, 0.08));
    [0xfca5a5, 0x6ee7b7, 0xfde047, 0xc4b5fd].forEach((c, idx) => {
      grp.add(makeBox(0.24, 0.14, 0.28, c, -0.45 + idx * 0.3, 0.82, 0.22, 0.4, 0.0));
    });
    const freezerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.3, 0.48),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        depthWrite: false,
      }),
    );
    freezerGlass.position.set(0, 0.92, 0.22);
    freezerGlass.renderOrder = 6;
    grp.add(freezerGlass);
    // 屋頂巨型甜筒招牌
    grp.add(makeBox(0.26, 0.42, 0.26, 0xd97706, 0.42, 1.82, -0.45, 0.75, 0.0)); // 脆皮甜筒
    grp.add(makeBox(0.38, 0.26, 0.38, 0xf472b6, 0.42, 2.12, -0.45, 0.55, 0.0)); // 草莓球
    grp.add(makeBox(0.32, 0.24, 0.32, 0x67e8f9, 0.42, 2.34, -0.45, 0.55, 0.0)); // 薄荷球
  } else if (type === 'choco') {
    // 巧克力店：可可深棕金邊精品櫃 + 透明禮盒展台 + 屋頂大塊像素巧克力
    grp.add(makeBox(1.74, 0.12, 1.74, 0x451a03, 0, 0.12, 0, 0.32, 0.15));
    grp.add(makeBox(1.68, 1.62, 0.22, 0x271308, 0, 0.93, -0.74, 0.45, 0.12));
    grp.add(makeBox(1.74, 0.24, 0.28, 0xfacc15, 0, 1.78, -0.72, 0.2, 0.85));
    // 金框松露巧克力展示台
    grp.add(makeBox(1.36, 0.62, 0.54, 0x78350f, 0, 0.44, 0.2, 0.4, 0.15));
    grp.add(makeBox(1.42, 0.08, 0.58, 0xfacc15, 0, 0.76, 0.2, 0.22, 0.82));
    [-0.4, 0, 0.4].forEach((cx, idx) => {
      const boxCol = idx === 1 ? 0xef4444 : 0xfde047;
      grp.add(makeBox(0.28, 0.18, 0.28, boxCol, cx, 0.88, 0.2, 0.35, 0.2));
    });
    // 招牌立體方格巧克力
    grp.add(makeBox(0.76, 0.46, 0.14, 0x5c2d16, 0, 1.24, -0.58, 0.45, 0.1));
    grp.add(makeBox(0.26, 0.48, 0.16, 0xd97706, -0.22, 1.24, -0.57, 0.25, 0.75)); // 金箔包裝紙
  } else if (type === 'bakery') {
    // 麵包蛋糕店：暖麥原木色調 + 雙層麵包架 + 蛋糕玻璃櫃 + 屋頂大草莓奶油蛋糕
    grp.add(makeBox(1.74, 0.1, 1.74, 0xfef3c7, 0, 0.12, 0, 0.55, 0.05));
    grp.add(makeBox(1.66, 1.5, 0.22, 0xfffbeb, 0, 0.87, -0.74, 0.6, 0.02));
    // 暖橘條紋歐風棚
    for (let i = 0; i < 5; i++) {
      grp.add(makeBox(0.34, 0.14, 0.85, i % 2 === 0 ? 0xd97706 : 0xfef3c7, -0.68 + i * 0.34, 1.56, -0.25, 0.65, 0.0));
    }
    // 烘焙麵包架
    grp.add(makeBox(0.56, 0.9, 0.38, 0x92400e, -0.45, 0.56, -0.28, 0.78, 0.02));
    grp.add(makeBox(0.42, 0.16, 0.22, 0xf59e0b, -0.45, 0.76, -0.22, 0.7, 0.0));
    grp.add(makeBox(0.42, 0.16, 0.22, 0xfbbf24, -0.45, 1.06, -0.22, 0.7, 0.0));
    // 蛋糕展示櫃
    grp.add(makeBox(0.82, 0.66, 0.5, 0xfde68a, 0.3, 0.44, 0.22, 0.45, 0.05));
    grp.add(makeBox(0.28, 0.22, 0.28, 0xffffff, 0.14, 0.88, 0.22, 0.45, 0.0));
    grp.add(makeBox(0.1, 0.1, 0.1, 0xef4444, 0.14, 1.04, 0.22, 0.4, 0.0));
    grp.add(makeBox(0.28, 0.18, 0.28, 0x78350f, 0.48, 0.86, 0.22, 0.45, 0.0));
    // 屋頂大草莓奶油蛋糕雕像
    grp.add(makeBox(0.54, 0.26, 0.54, 0xffffff, -0.38, 1.8, -0.42, 0.5, 0.0));
    grp.add(makeBox(0.36, 0.2, 0.36, 0xfca5a5, -0.38, 2.02, -0.42, 0.5, 0.0));
    grp.add(makeBox(0.14, 0.16, 0.14, 0xdc2626, -0.38, 2.2, -0.42, 0.4, 0.0));
  } else if (type === 'cafe') {
    // 咖啡廳：深胡桃木吧台 + 義式咖啡機 + 雙人座小圓桌 + 屋頂熱氣騰騰大咖啡杯
    grp.add(makeBox(1.74, 0.12, 1.74, 0x451a03, 0, 0.12, 0, 0.55, 0.05));
    grp.add(makeBox(1.68, 1.56, 0.22, 0x78350f, 0, 0.9, -0.74, 0.65, 0.05));
    grp.add(makeBox(1.74, 0.3, 0.26, 0x1e293b, 0, 1.72, -0.72, 0.35, 0.25));
    // 吧台與銀色義式咖啡機
    grp.add(makeBox(1.48, 0.7, 0.42, 0x92400e, 0, 0.46, -0.22, 0.6, 0.05));
    grp.add(makeBox(0.46, 0.44, 0.32, 0xcbd5e1, -0.35, 1.02, -0.22, 0.2, 0.85));
    grp.add(makeBox(0.2, 0.24, 0.2, 0x1e293b, 0.32, 0.92, -0.22, 0.3, 0.4));
    // 咖啡座桌椅
    grp.add(makeBox(0.46, 0.08, 0.46, 0xd97706, 0.34, 0.56, 0.44, 0.55, 0.05));
    grp.add(makeBox(0.12, 0.42, 0.12, 0x1e293b, 0.34, 0.33, 0.44, 0.35, 0.6));
    grp.add(makeBox(0.24, 0.34, 0.24, 0xb45309, -0.14, 0.29, 0.46, 0.65, 0.02));
    grp.add(makeBox(0.24, 0.34, 0.24, 0xb45309, 0.68, 0.29, 0.46, 0.65, 0.02));
    // 屋頂像素咖啡杯招牌
    grp.add(makeBox(0.54, 0.08, 0.54, 0xffffff, 0.42, 1.76, -0.45, 0.3, 0.05)); // 杯碟
    grp.add(makeBox(0.42, 0.36, 0.42, 0xffffff, 0.42, 1.98, -0.45, 0.3, 0.05)); // 杯身
    grp.add(makeBox(0.14, 0.22, 0.1, 0xffffff, 0.68, 1.98, -0.45, 0.3, 0.05)); // 杯耳
    grp.add(makeBox(0.32, 0.06, 0.32, 0x451a03, 0.42, 2.18, -0.45, 0.2, 0.1)); // 濃縮咖啡面
  } else if (type === 'sports') {
    // 運動用品店：草綠跑道地板 + 球鞋展示架 + 籃球架框 + 屋頂大籃球雕像
    grp.add(makeBox(1.74, 0.1, 1.74, 0x16a34a, 0, 0.12, 0, 0.72, 0.02));
    grp.add(makeBox(1.5, 0.12, 0.14, 0xffffff, 0, 0.13, 0.35, 0.6, 0.0)); // 白色球場線
    grp.add(makeBox(1.68, 1.52, 0.22, 0x0f172a, 0, 0.88, -0.74, 0.5, 0.1));
    grp.add(makeBox(1.76, 0.36, 0.26, 0xf97316, 0, 1.72, -0.72, 0.4, 0.1));
    // 潮流運動鞋展示牆
    grp.add(makeBox(0.9, 0.86, 0.34, 0xf1f5f9, -0.34, 0.55, -0.35, 0.45, 0.05));
    [
      { x: -0.58, y: 0.56, c: 0xef4444 },
      { x: -0.14, y: 0.56, c: 0x3b82f6 },
      { x: -0.58, y: 0.9, c: 0xfacc15 },
      { x: -0.14, y: 0.9, c: 0x22c55e },
    ].forEach((shoe) => {
      grp.add(makeBox(0.24, 0.14, 0.16, shoe.c, shoe.x, shoe.y, -0.16, 0.55, 0.05));
    });
    // 迷你室內投籃架與橘色籃球
    grp.add(makeBox(0.12, 1.28, 0.12, 0x94a3b8, 0.52, 0.75, -0.35, 0.3, 0.7));
    grp.add(makeBox(0.54, 0.38, 0.06, 0xffffff, 0.52, 1.32, -0.26, 0.2, 0.1)); // 籃板
    grp.add(makeBox(0.26, 0.06, 0.24, 0xea580c, 0.52, 1.2, -0.12, 0.4, 0.2)); // 籃框
    grp.add(makeBox(0.28, 0.28, 0.28, 0xf97316, 0.45, 0.3, 0.38, 0.65, 0.0)); // 地面籃球
    // 屋頂大像素籃球標誌
    grp.add(makeBox(0.46, 0.46, 0.46, 0xf97316, -0.35, 1.92, -0.45, 0.6, 0.0));
    grp.add(makeBox(0.48, 0.06, 0.48, 0x1e293b, -0.35, 1.92, -0.45, 0.5, 0.0));
  } else if (type === 'watch') {
    // 手錶店：深墨綠大理石奢華展示廳 + 玻璃鐘錶展櫃 + 經典立體時鐘招牌
    grp.add(makeBox(1.74, 0.12, 1.74, 0x134e4a, 0, 0.12, 0, 0.25, 0.25));
    grp.add(makeBox(1.68, 1.64, 0.22, 0x0f172a, 0, 0.94, -0.74, 0.35, 0.3));
    grp.add(makeBox(1.74, 0.24, 0.28, 0xe2e8f0, 0, 1.8, -0.72, 0.18, 0.88)); // 拉絲銀門楣
    // 兩座高雅鐘錶玻璃展示柱
    [-0.45, 0.45].forEach((wx, idx) => {
      grp.add(makeBox(0.48, 0.72, 0.48, 0x1e293b, wx, 0.48, 0.18, 0.3, 0.35));
      grp.add(makeBox(0.52, 0.06, 0.52, 0xfacc15, wx, 0.86, 0.18, 0.18, 0.85));
      // 手錶錶盤與錶帶
      grp.add(makeBox(0.14, 0.16, 0.26, idx === 0 ? 0xfacc15 : 0xe2e8f0, wx, 0.98, 0.18, 0.15, 0.9));
      const watchGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.38, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.4,
          roughness: 0.06,
          depthWrite: false,
        }),
      );
      watchGlass.position.set(wx, 1.06, 0.18);
      watchGlass.renderOrder = 6;
      grp.add(watchGlass);
    });
    // 背牆巨大經典圓/方像素時鐘
    grp.add(makeBox(0.76, 0.76, 0.14, 0xfacc15, 0, 1.18, -0.58, 0.2, 0.85)); // 金錶框
    grp.add(makeBox(0.6, 0.6, 0.16, 0xffffff, 0, 1.18, -0.56, 0.3, 0.05)); // 白錶面
    grp.add(makeBox(0.06, 0.24, 0.06, 0x0f172a, 0, 1.26, -0.47, 0.4, 0.1)); // 時針
    grp.add(makeBox(0.22, 0.06, 0.06, 0x0f172a, 0.09, 1.18, -0.47, 0.4, 0.1)); // 分針
  } else if (type === 'tech') {
    // 3C用品店：純白極簡科技體驗台 + 筆電/手機陳列 + 發光巨型螢幕牆
    grp.add(makeBox(1.74, 0.1, 1.74, 0xf8fafc, 0, 0.12, 0, 0.22, 0.12));
    grp.add(makeBox(1.68, 1.58, 0.22, 0x1e293b, 0, 0.9, -0.74, 0.3, 0.35));
    // 發光科技藍看板螢幕
    const ledScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.82, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.15,
      }),
    );
    ledScreen.position.set(0, 1.12, -0.6);
    grp.add(ledScreen);
    // 中央長形純白體驗桌
    grp.add(makeBox(1.42, 0.56, 0.58, 0xe2e8f0, 0, 0.4, 0.18, 0.25, 0.35));
    grp.add(makeBox(1.48, 0.08, 0.64, 0xffffff, 0, 0.72, 0.18, 0.2, 0.15));
    // 桌上迷你筆電與智慧手機
    grp.add(makeBox(0.32, 0.04, 0.22, 0x94a3b8, -0.42, 0.78, 0.18, 0.2, 0.8)); // 筆電底座
    grp.add(makeBox(0.32, 0.22, 0.04, 0x0f172a, -0.42, 0.88, 0.08, 0.15, 0.5)); // 筆電螢幕
    grp.add(makeBox(0.14, 0.04, 0.24, 0x0f172a, 0.04, 0.78, 0.22, 0.15, 0.6)); // 智慧手機
    grp.add(makeBox(0.24, 0.26, 0.18, 0x38bdf8, 0.45, 0.88, 0.18, 0.3, 0.4)); // 耳罩耳機展示座
    // 屋頂發光像素手機圖示
    grp.add(makeBox(0.36, 0.56, 0.12, 0x0f172a, 0.45, 1.88, -0.58, 0.2, 0.7));
    grp.add(makeBox(0.26, 0.42, 0.14, 0x38bdf8, 0.45, 1.88, -0.57, 0.1, 0.2));
  } else if (type === 'cosmetics') {
    // 化妝品專櫃：珍珠白粉金大理石台 + 發光好萊塢梳妝鏡 + 彩妝唇膏香水陳列 + 屋頂像素口紅
    grp.add(makeBox(1.74, 0.12, 1.74, 0xfdf2f8, 0, 0.12, 0, 0.25, 0.1));
    grp.add(makeBox(1.68, 1.56, 0.22, 0xfce7f3, 0, 0.9, -0.74, 0.4, 0.08));
    grp.add(makeBox(1.74, 0.24, 0.26, 0xec4899, 0, 1.74, -0.72, 0.3, 0.25));
    // 發光化妝試妝鏡
    grp.add(makeBox(0.92, 0.76, 0.08, 0xe0f2fe, 0, 1.06, -0.59, 0.08, 0.9));
    [-0.48, 0.48].forEach((bx) => {
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.56, 0.1),
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          emissive: 0xfde047,
          emissiveIntensity: 0.5,
          roughness: 0.2,
        }),
      );
      bulb.position.set(bx, 1.06, -0.58);
      grp.add(bulb);
    });
    // 中央珍珠白口紅與香水展示櫃
    grp.add(makeBox(1.42, 0.62, 0.52, 0xf9a8d4, 0, 0.43, 0.22, 0.35, 0.12));
    grp.add(makeBox(1.48, 0.08, 0.58, 0xffffff, 0, 0.76, 0.22, 0.2, 0.1));
    // 繽紛唇膏列與香水瓶
    [0xe11d48, 0xf43f5e, 0xd946ef].forEach((lc, idx) => {
      grp.add(makeBox(0.12, 0.14, 0.12, 0xfacc15, -0.45 + idx * 0.22, 0.86, 0.22, 0.2, 0.85));
      grp.add(makeBox(0.08, 0.14, 0.08, lc, -0.45 + idx * 0.22, 0.98, 0.22, 0.4, 0.1));
    });
    grp.add(makeBox(0.24, 0.24, 0.18, 0xfef08a, 0.38, 0.92, 0.22, 0.12, 0.3)); // 香水瓶身
    grp.add(makeBox(0.12, 0.1, 0.12, 0xfacc15, 0.38, 1.08, 0.22, 0.18, 0.85)); // 金瓶蓋
    // 屋頂巨型像素口紅看板
    grp.add(makeBox(0.26, 0.36, 0.26, 0xfacc15, -0.42, 1.84, -0.46, 0.2, 0.85));
    grp.add(makeBox(0.18, 0.28, 0.18, 0xe11d48, -0.42, 2.14, -0.46, 0.35, 0.1));
  } else if (type === 'jewelry') {
    // 金飾用品店：皇家酒紅絨毯地板 + 黃金鑲邊珠寶櫃 + 閃耀金條項鍊台 + 屋頂巨型像素鑽戒
    grp.add(makeBox(1.74, 0.12, 1.74, 0x450a0a, 0, 0.12, 0, 0.78, 0.05));
    grp.add(makeBox(1.68, 1.66, 0.22, 0x1e293b, 0, 0.95, -0.74, 0.3, 0.3));
    grp.add(makeBox(1.76, 0.28, 0.3, 0xfacc15, 0, 1.82, -0.72, 0.16, 0.92)); // 純金門楣
    // 兩座奢華金飾玻璃展示櫃
    [-0.45, 0.45].forEach((jx, idx) => {
      grp.add(makeBox(0.54, 0.7, 0.54, 0x7f1d1d, jx, 0.47, 0.18, 0.65, 0.1));
      grp.add(makeBox(0.58, 0.06, 0.58, 0xfacc15, jx, 0.84, 0.18, 0.16, 0.92));
      if (idx === 0) {
        // 黃金頸鍊架
        grp.add(makeBox(0.24, 0.28, 0.16, 0x1e293b, jx, 1.0, 0.18, 0.7, 0.05));
        grp.add(makeBox(0.2, 0.12, 0.18, 0xfacc15, jx, 1.02, 0.2, 0.15, 0.95));
      } else {
        // 閃亮金條與鑽戒台
        grp.add(makeBox(0.28, 0.12, 0.14, 0xfacc15, jx, 0.94, 0.18, 0.15, 0.95));
        grp.add(makeBox(0.14, 0.14, 0.14, 0xbae6fd, jx, 1.06, 0.18, 0.08, 0.2));
      }
      const jewelGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.4, 0.46),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.38,
          roughness: 0.06,
          depthWrite: false,
        }),
      );
      jewelGlass.position.set(jx, 1.06, 0.18);
      jewelGlass.renderOrder = 6;
      grp.add(jewelGlass);
    });
    // 屋頂發光像素黃金鑽戒
    grp.add(makeBox(0.44, 0.12, 0.16, 0xfacc15, 0, 1.98, -0.58, 0.15, 0.92));
    grp.add(makeBox(0.12, 0.32, 0.16, 0xfacc15, -0.18, 2.14, -0.58, 0.15, 0.92));
    grp.add(makeBox(0.12, 0.32, 0.16, 0xfacc15, 0.18, 2.14, -0.58, 0.15, 0.92));
    const diamond = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        metalness: 0.25,
      }),
    );
    diamond.position.set(0, 2.34, -0.58);
    diamond.rotation.z = Math.PI / 4;
    grp.add(diamond);
  }

  return grp;
}

export function createCustomerMesh(typeKey: CustomerTypeKey): THREE.Group {
  const cfg = CUSTOMER_TYPES[typeKey];
  const grp = new THREE.Group();

  grp.add(makeBox(0.18, 0.22, 0.22, 0x1e293b, -0.11, 0.11, 0, 0.65, 0.05));
  grp.add(makeBox(0.18, 0.22, 0.22, 0x1e293b, 0.11, 0.11, 0, 0.65, 0.05));
  grp.add(makeBox(0.42, 0.26, 0.3, cfg.bottom, 0, 0.34, 0, 0.75, 0.0));
  grp.add(makeBox(0.46, 0.38, 0.32, cfg.top, 0, 0.65, 0, 0.75, 0.0));
  grp.add(makeBox(0.16, 0.22, 0.34, cfg.accent, 0, 0.68, 0.01, 0.45, 0.1));
  grp.add(makeBox(0.12, 0.34, 0.16, cfg.top, -0.3, 0.65, 0, 0.75, 0.0));
  grp.add(makeBox(0.12, 0.34, 0.16, cfg.top, 0.3, 0.65, 0, 0.75, 0.0));
  grp.add(makeBox(0.42, 0.4, 0.4, cfg.skin, 0, 1.05, 0, 0.6, 0.0));
  grp.add(makeBox(0.46, 0.18, 0.44, cfg.hair, 0, 1.24, -0.02, 0.7, 0.0));
  grp.add(makeBox(0.46, 0.28, 0.12, cfg.hair, 0, 1.06, -0.18, 0.7, 0.0));

  if (typeKey === 'student') {
    grp.add(makeBox(0.12, 0.28, 0.12, cfg.hair, -0.26, 1.05, -0.05, 0.7, 0.0));
    grp.add(makeBox(0.12, 0.28, 0.12, cfg.hair, 0.26, 1.05, -0.05, 0.7, 0.0));
  } else if (typeKey === 'lady') {
    grp.add(makeBox(0.64, 0.08, 0.64, 0xfce7f3, 0, 1.32, 0, 0.65, 0.0));
    grp.add(makeBox(0.44, 0.16, 0.44, 0xf472b6, 0, 1.4, 0, 0.65, 0.0));
  } else if (typeKey === 'hipster') {
    grp.add(makeBox(0.48, 0.12, 0.48, 0x0284c7, 0, 1.32, 0, 0.7, 0.0));
    grp.add(makeBox(0.44, 0.06, 0.22, 0x0284c7, 0, 1.28, 0.26, 0.7, 0.0));
  } else if (typeKey === 'vip') {
    grp.add(makeBox(0.16, 0.11, 0.06, 0x050505, -0.11, 1.07, 0.22, 0.1, 0.8));
    grp.add(makeBox(0.16, 0.11, 0.06, 0x050505, 0.11, 1.07, 0.22, 0.1, 0.8));
    grp.add(makeBox(0.46, 0.04, 0.05, 0x050505, 0, 1.09, 0.22, 0.15, 0.7));
    grp.add(makeBox(0.18, 0.26, 0.08, 0xfacc15, 0.34, 0.6, 0.18, 0.25, 0.65));

    const vipBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 0.4,
        metalness: 0.85,
        roughness: 0.15,
      }),
    );
    vipBadge.position.set(0, 1.56, 0);
    vipBadge.rotation.y = Math.PI / 4;
    vipBadge.rotation.z = Math.PI / 4;
    grp.add(vipBadge);
  }

  if (typeKey !== 'vip') {
    grp.add(makeBox(0.06, 0.07, 0.04, 0x111827, -0.1, 1.04, 0.21, 0.2, 0.1));
    grp.add(makeBox(0.06, 0.07, 0.04, 0x111827, 0.1, 1.04, 0.21, 0.2, 0.1));
  }

  return grp;
}
