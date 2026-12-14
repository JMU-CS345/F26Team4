let player;
let playerController;
let playerView;
let level;
let dungeonLayout;
let dungeonView;
let dungeonGeometry;
let seedInput;
let enemies = [];
let lastDetectedRoomId = null;
let activeCombatRoomId = null;
let enemyView;
let dungeonTileset;
let bossIcon;
let fountainTileset;
let usedFountainTileset;
let altarTileset;
let usedAltarTileset;
let shopTileset;
let shopkeeperTileset;
let mageSpriteSheets = {};
let gameContainer;
let combatController;
let lastPlayerRoomId = null;
let preparedEnemyRoomIds = new Set();

const GAME_ASPECT_RATIO = 16 / 9;

let combatActive = false;
let playerTurn = false;
let enemyActionPending = false;
let enemyTurnQueue = [];
let activeEnemyTurn = null;
let enemyTurnPhase = "";
let playerMagicProjectile = null;
let fireBlastAnimation = null;
let mindSpellAnimation = null;
let selectedCombatTarget = null;
let playerDeathStartedAt = null;

const COMBAT_START_RANGE = 300; // Unused while enemy aggro range is disabled.
const ENEMY_TURN_DELAY = 200;
// Travel switch: false lets the player walk through enemy rooms without a fight.
const COMBAT_ENCOUNTERS_ENABLED = false;

let arrows = [];
let enemyTurnHasLaunchedProjectiles = false;
let statChangeSnapshot = null;
let statChangePopups = [];
const STAT_CHANGE_POPUP_DURATION = 1200;

const ARROW_SPEED = 7;
const ARROW_RADIUS = 4;
const ARROW_DAMAGE = 3;
const SPECIAL_ROOM_SPAWNERS = Object.freeze({
  fountain: (centerX, centerY, size) => new Fountain(centerX, centerY, size),
  altar: (centerX, centerY, size) => new Altar(centerX, centerY, size)
});

function getCombatTargets() {
  if (!combatActive || activeCombatRoomId === null) return [];

  return enemies.filter(
    (enemy) => enemy.roomId === activeCombatRoomId && enemy.isAlive
  );
}

function getSelectedCombatTarget() {
  const targets = getCombatTargets();

  if (targets.length === 0) {
    selectedCombatTarget = null;
    return null;
  }

  if (!targets.includes(selectedCombatTarget)) {
    selectedCombatTarget = targets.reduce((closest, enemy) => {
      const enemyDistance = Math.hypot(
        player.xpos - enemy.xpos,
        player.ypos - enemy.ypos
      );
      const closestDistance = Math.hypot(
        player.xpos - closest.xpos,
        player.ypos - closest.ypos
      );

      return enemyDistance < closestDistance ? enemy : closest;
    });
  }

  return selectedCombatTarget;
}

function cycleCombatTarget(direction) {
  const targets = getCombatTargets();
  if (targets.length === 0) {
    selectedCombatTarget = null;
    return;
  }

  const currentIndex = targets.indexOf(selectedCombatTarget);
  const nextIndex = currentIndex < 0
    ? 0
    : (currentIndex + direction + targets.length) % targets.length;

  selectedCombatTarget = targets[nextIndex];
}

function getGameSize() {
  const viewportAspectRatio = windowWidth / windowHeight;
  if (viewportAspectRatio > GAME_ASPECT_RATIO) {
    return { width: Math.floor(windowHeight * GAME_ASPECT_RATIO), height: windowHeight };
  }
  return { width: windowWidth, height: Math.floor(windowWidth / GAME_ASPECT_RATIO) };
}

function windowResized() {
  const gameSize = getGameSize();
  resizeCanvas(gameSize.width, gameSize.height);
  drawingContext.imageSmoothingEnabled = false;
  if (typeof layoutGameUI === "function") {
    layoutGameUI();
  }
}

function preload() {
  dungeonTileset = loadImage("assets/Dungeon_Tileset.png");
  bossIcon = loadImage("assets/Boss_Icon.png");
  fountainTileset = loadImage("assets/Speciel_Room/fountain.png");
  usedFountainTileset = loadImage("assets/Speciel_Room/used_fountain.png");
  altarTileset = loadImage("assets/Speciel_Room/alter.png");
  usedAltarTileset = loadImage("assets/Speciel_Room/used_alter.png");
  shopTileset = loadImage("assets/shop.png");
  shopkeeperTileset = loadImage("assets/shopkeeper.png");

  mageSpriteSheets = {
    fire: loadMageSpriteSet("Fire_Mage_Sheets"),
    ice: loadMageSpriteSet("Ice_Mage_Sheets"),
    mind: loadMageSpriteSet("Mind_Mage_Sheets")
  };
  window.sfxBarrel = loadSound('assets/Sound_Files/woodHit.ogg');
  window.sfxChest = loadSound('assets/Sound_Files/chestOpen.mp3');
  window.sfxStep = loadSound('assets/Sound_Files/footStep.wav');
  window.sfxShrine = loadSound('assets/Sound_Files/shrineUse.wav');
  window.sfxPotion = loadSound('assets/Sound_Files/potionDrink.wav');

  //sfxBarrel = loadSound('assets/Sound_Files/woodHit.ogg');
  //console.log("after loadSound:", sfxBarrel);
  //sfxChest = loadSound('assets/Sound_Files/chestOpen.mp3');
  //sfxStep = loadSound('assets/Sound_Files/footStep.wav');
}

function loadMageSpriteSet(folder) {
  const basePath = `assets/${folder}`;
  return {
    idle: loadImage(`${basePath}/idle_with_staff.png`),
    walk: loadImage(`${basePath}/walk_with_staff.png`),
    attack: loadImage(`${basePath}/cast_spell_with_staff.png`),
    hurt: loadImage(`${basePath}/hurt_with_staff.png`),
    death: loadImage(`${basePath}/death_with_staff.png`),
    shadow: loadImage(`${basePath}/shadow_static.png`)
  };
}

function createPlayerView(mageClass) {
  const sheets = mageSpriteSheets[mageClass];
  if (!sheets) {
    throw new RangeError(`No sprite sheets are configured for mage type: ${mageClass}`);
  }
  return new PlayerView(
    sheets.idle,
    sheets.walk,
    sheets.attack,
    sheets.shadow,
    sheets.hurt,
    sheets.death
  );
}

function createSpecialRoomObjects(dungeonLayout, positions) {
  const availableSpawnerTypes = Object.keys(SPECIAL_ROOM_SPAWNERS);
  const specialRooms = dungeonLayout.rooms.filter((room) => room.type === "special");
  const objects = [];

  for (let index = specialRooms.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [specialRooms[index], specialRooms[swapIndex]] =
      [specialRooms[swapIndex], specialRooms[index]];
  }

  for (const room of specialRooms) {
    if (availableSpawnerTypes.length === 0) continue;

    const spawnerIndex = Math.floor(Math.random() * availableSpawnerTypes.length);
    const [spawnerType] = availableSpawnerTypes.splice(spawnerIndex, 1);
    const position = positions[room.id];
    objects.push(SPECIAL_ROOM_SPAWNERS[spawnerType](
      position.x + room.width / 2,
      position.y + room.height / 2,
      DungeonRooms.gridCellSize * 2
    ));
  }

  return objects;
}

function createShopObjects(dungeonLayout, positions) {
  return dungeonLayout.rooms
    .filter((room) => room.type === "shop")
    .map((room) => new Shop(room, positions[room.id]));
}

function createShopDoors(dungeonLayout, positions) {
  return dungeonLayout.rooms
    .filter((room) => room.type === "shop")
    .flatMap((room) => {
      const entranceSide = room.tunnelSides[0];
      const doorway = room.tunnels.find((tunnel) => tunnel.side === entranceSide);
      if (!doorway) return [];
      const position = positions[room.id];
      return [new LockedDoor(
        entranceSide,
        position.x + doorway.x,
        position.y + doorway.y,
        doorway.width,
        doorway.height
      )];
    });
}

function setupDungeon(seed = Date.now(), options = {}) {
  dungeonLayout = DungeonGenorator.generate({
    seed,
    ...options,
    roomCount: 10
  });

  const positions = Object.fromEntries(dungeonLayout.rooms.map((room) => [
    room.id,
    {
      x: room.gridPosition.x * DungeonRooms.placementGridCellSize,
      y: room.gridPosition.y * DungeonRooms.placementGridCellSize
    }
  ]));
  const specialRoomObjects = createSpecialRoomObjects(dungeonLayout, positions);
  const shops = createShopObjects(dungeonLayout, positions);
  const shopDoors = createShopDoors(dungeonLayout, positions);
  const tunnels = [];

  for (const connection of dungeonLayout.connections) {
    const fromRoom = dungeonLayout.rooms.find((room) => room.id === connection.fromRoomId);
    const toRoom = dungeonLayout.rooms.find((room) => room.id === connection.toRoomId);
    if (!fromRoom || !toRoom) {
      throw new RangeError("Generated connections must reference existing rooms");
    }
    const fromTunnel = fromRoom.tunnels.find((tunnel) => tunnel.side === connection.fromSide);
    const toTunnel = toRoom.tunnels.find((tunnel) => tunnel.side === connection.toSide);
    if (!fromTunnel || !toTunnel) {
      throw new RangeError("Connected rooms must contain the selected tunnel sides");
    }

    const fromPosition = positions[fromRoom.id];
    const toPosition = positions[toRoom.id];
    const horizontal = connection.fromSide === "east" || connection.fromSide === "west";
    if (horizontal && fromTunnel.height !== toTunnel.height ||
      !horizontal && fromTunnel.width !== toTunnel.width) {
      throw new RangeError("Connected room tunnel openings must have matching widths");
    }

    if (connection.fromSide === "east") {
      tunnels.push({
        x: fromPosition.x + fromRoom.width,
        y: fromPosition.y + fromTunnel.y,
        width: fromTunnel.length + toTunnel.length,
        height: fromTunnel.height
      });
    } else if (connection.fromSide === "west") {
      tunnels.push({
        x: toPosition.x + toRoom.width,
        y: fromPosition.y + fromTunnel.y,
        width: fromTunnel.length + toTunnel.length,
        height: fromTunnel.height
      });
    } else if (connection.fromSide === "south") {
      tunnels.push({
        x: fromPosition.x + fromTunnel.x,
        y: fromPosition.y + fromRoom.height,
        width: fromTunnel.width,
        height: fromTunnel.length + toTunnel.length
      });
    } else {
      tunnels.push({
        x: fromPosition.x + fromTunnel.x,
        y: toPosition.y + toRoom.height,
        width: fromTunnel.width,
        height: fromTunnel.length + toTunnel.length
      });
    }
  }

  const worldWalls = dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    return room.walls.map((wall) => Object.assign(new Wall(
      position.x + wall.xpos,
      position.y + wall.ypos,
      wall.width,
      wall.height
    ), {
      spriteSide: wall.spriteSide || "interior",
      wallShape: wall.wallShape,
      background: wall.background,
      touchingWalls: wall.touchingWalls
    }));
  });
  const roomWalls = [...worldWalls];
  const visibleWalls = [...worldWalls];
  for (const [index, tunnel] of tunnels.entries()) {
    const connection = dungeonLayout.connections[index];
    const fromRoom = dungeonLayout.rooms.find((room) => room.id === connection.fromRoomId);
    const toRoom = dungeonLayout.rooms.find((room) => room.id === connection.toRoomId);
    const tunnelWallThickness = Math.min(fromRoom.gridCellSize, toRoom.gridCellSize);
    const horizontal = tunnel.width > tunnel.height;
    const tunnelWalls = [];
    const wallSegmentSize = DungeonRooms.gridCellSize;
    if (horizontal) {
      for (let offset = 0; offset < tunnel.width; offset += wallSegmentSize) {
        const segmentWidth = Math.min(wallSegmentSize, tunnel.width - offset);
        tunnelWalls.push(
          Object.assign(new Wall(
            tunnel.x + offset,
            tunnel.y - tunnelWallThickness,
            segmentWidth,
            tunnelWallThickness
          ), { spriteSide: "tunnel-top" }),
          Object.assign(new Wall(
            tunnel.x + offset,
            tunnel.y + tunnel.height,
            segmentWidth,
            tunnelWallThickness
          ), { spriteSide: "tunnel-bottom" })
        );
      }
    } else {
      for (let offset = 0; offset < tunnel.height; offset += wallSegmentSize) {
        const segmentHeight = Math.min(wallSegmentSize, tunnel.height - offset);
        tunnelWalls.push(
          Object.assign(new Wall(
            tunnel.x - tunnelWallThickness,
            tunnel.y + offset,
            tunnelWallThickness,
            segmentHeight
          ), { spriteSide: "tunnel-left" }),
          Object.assign(new Wall(
            tunnel.x + tunnel.width,
            tunnel.y + offset,
            tunnelWallThickness,
            segmentHeight
          ), { spriteSide: "tunnel-right" })
        );
      }
    }
    worldWalls.push(...tunnelWalls);
    visibleWalls.push(...tunnelWalls);
  }

  const width = Math.max(...dungeonLayout.rooms.map((room) =>
    positions[room.id].x + room.width
  ));
  const height = Math.max(...dungeonLayout.rooms.map((room) =>
    positions[room.id].y + room.height
  ));
  const cobwebSize = DungeonRooms.gridCellSize;
  const decorationTileKey = (x, y) => `${x},${y}`;
  const barrelTileKeys = new Set(dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    return room.barrelSpawnPoints.map((point) => decorationTileKey(
      position.x + point.x - cobwebSize / 2,
      position.y + point.y - cobwebSize / 2
    ));
  }));
  const placedDecorations = [];
  const roomAtDecorationTile = (x, y) => {
    const centerX = x + cobwebSize / 2;
    const centerY = y + cobwebSize / 2;
    return dungeonLayout.rooms.find((room) => {
      const position = positions[room.id];
      return centerX >= position.x && centerX < position.x + room.width &&
        centerY >= position.y && centerY < position.y + room.height;
    });
  };
  const canPlaceDecoration = (x, y) => {
    if (barrelTileKeys.has(decorationTileKey(x, y))) {
      return false;
    }
    const centerX = x + cobwebSize / 2;
    const centerY = y + cobwebSize / 2;
    const minSpacing = cobwebSize * 3;
    return placedDecorations.every((decoration) =>
      Math.hypot(centerX - decoration.x, centerY - decoration.y) >= minSpacing
    );
  };
  const registerDecoration = (x, y) => {
    const room = roomAtDecorationTile(x, y);
    placedDecorations.push({
      x: x + cobwebSize / 2,
      y: y + cobwebSize / 2,
      roomId: room?.id ?? null
    });
  };
  const isFloorTile = (x, y) => {
    const insideArea = (areaX, areaY, areaWidth, areaHeight) =>
      x >= areaX && y >= areaY &&
      x + cobwebSize <= areaX + areaWidth &&
      y + cobwebSize <= areaY + areaHeight;
    const inRoom = dungeonLayout.rooms.some((room) => {
      const position = positions[room.id];
      return insideArea(position.x, position.y, room.width, room.height);
    });
    const inTunnel = tunnels.some((tunnel) =>
      insideArea(tunnel.x, tunnel.y, tunnel.width, tunnel.height)
    );
    if (!inRoom && !inTunnel) {
      return false;
    }
    const overlapsWall = worldWalls.some((otherWall) =>
      x < otherWall.xpos + otherWall.width &&
      x + cobwebSize > otherWall.xpos &&
      y < otherWall.ypos + otherWall.height &&
      y + cobwebSize > otherWall.ypos
    );
    return !overlapsWall;
  };
  const cobwebs = worldWalls.flatMap((wall) => {
    const candidates = [
      { x: wall.xpos - cobwebSize, flipX: true },
      { x: wall.xpos + wall.width, flipX: false }
    ].filter((candidate) =>
      isFloorTile(candidate.x, wall.ypos) &&
      canPlaceDecoration(candidate.x, wall.ypos)
    );
    if (candidates.length === 0 || Math.random() >= 0.02) {
      return [];
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    registerDecoration(candidate.x, wall.ypos);
    return [{
      x: candidate.x,
      y: wall.ypos,
      size: cobwebSize,
      sx: Math.random() < 0.5 ? 64 : 80,
      sy: 96,
      flipX: candidate.flipX
    }];
  });
  const torches = roomWalls.flatMap((wall) => {
    const hasFloorUnderneath = isFloorTile(
      wall.xpos,
      wall.ypos + wall.height
    );
    if (!hasFloorUnderneath || !canPlaceDecoration(wall.xpos, wall.ypos) ||
      Math.random() >= 0.06) {
      return [];
    }
    registerDecoration(wall.xpos, wall.ypos);
    const unlit = Math.random() < 0.3;
    return [{
      x: wall.xpos + wall.width / 2,
      y: wall.ypos + wall.height / 2,
      size: DungeonRooms.gridCellSize,
      unlit,
      animationOffset: Math.random() * 640
    }];
  });
  const sideTorches = worldWalls.flatMap((wall) => {
    const candidates = [
      { x: wall.xpos - cobwebSize, flipX: true },
      { x: wall.xpos + wall.width, flipX: false }
    ].filter((candidate) =>
      isFloorTile(candidate.x, wall.ypos) &&
      canPlaceDecoration(candidate.x, wall.ypos)
    );
    if (candidates.length === 0 || Math.random() >= 0.06) {
      return [];
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    registerDecoration(candidate.x, wall.ypos);
    const unlit = Math.random() < 0.3;
    return [{
      x: candidate.x + cobwebSize / 2,
      y: wall.ypos + cobwebSize / 2,
      size: cobwebSize,
      unlit,
      side: true,
      flipX: candidate.flipX,
      animationOffset: Math.random() * 640
    }];
  });
  for (const room of dungeonLayout.rooms) {
    if (placedDecorations.some((decoration) => decoration.roomId === room.id)) {
      continue;
    }
    const roomWallsForDecor = roomWalls.filter((wall) =>
      roomAtDecorationTile(wall.xpos, wall.ypos)?.id === room.id
    );
    const candidates = [];
    for (const wall of roomWallsForDecor) {
      if (isFloorTile(wall.xpos, wall.ypos + wall.height) &&
        canPlaceDecoration(wall.xpos, wall.ypos)) {
        candidates.push({ type: "torch", x: wall.xpos, y: wall.ypos });
      }
      for (const candidate of [
        { x: wall.xpos - cobwebSize, flipX: true },
        { x: wall.xpos + wall.width, flipX: false }
      ]) {
        if (isFloorTile(candidate.x, wall.ypos) &&
          canPlaceDecoration(candidate.x, wall.ypos) &&
          roomAtDecorationTile(candidate.x, wall.ypos)?.id === room.id) {
          candidates.push({ type: "cobweb", ...candidate, y: wall.ypos });
        }
      }
    }
    if (candidates.length === 0) {
      continue;
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    if (candidate.type === "torch") {
      torches.push({
        x: candidate.x + cobwebSize / 2,
        y: candidate.y + cobwebSize / 2,
        size: cobwebSize,
        unlit: Math.random() < 0.3,
        animationOffset: Math.random() * 640
      });
    } else {
      cobwebs.push({
        x: candidate.x,
        y: candidate.y,
        size: cobwebSize,
        sx: Math.random() < 0.5 ? 64 : 80,
        sy: 96,
        flipX: candidate.flipX
      });
    }
    registerDecoration(candidate.x, candidate.y);
  }
  const barrels = dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    const appearances = [
      { spriteX: 16, spriteFlipX: false },
      { spriteX: 16, spriteFlipX: true },
      { spriteX: 32, spriteFlipX: false },
      { spriteX: 32, spriteFlipX: true }
    ];
    for (let index = appearances.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [appearances[index], appearances[swapIndex]] =
        [appearances[swapIndex], appearances[index]];
    }
    return room.barrelSpawnPoints.map((point, index) => {
      const size = DungeonRooms.gridCellSize;
      return new Barrel(
        position.x + point.x - size / 2,
        position.y + point.y - size / 2,
        size,
        appearances[index % appearances.length]
      );
    });
  });
  const chests = dungeonLayout.rooms.flatMap((room) => {
    if (!room.chestSpawnPoint) {
      return [];
    }
    const position = positions[room.id];
    const size = DungeonRooms.gridCellSize;
    const ChestType = room.type === "lockedChest" ? LockedChest : Chest;
    return [new ChestType(
      position.x + room.width / 2,
      position.y + room.height / 2,
      size
    )];
  });
  dungeonGeometry = {
    positions,
    tunnels,
    specialRoomObjects,
    shops,
    shopDoors,
    visibleWalls,
    barrels,
    chests,
    cobwebs,
    torches: [...torches, ...sideTorches],
    width,
    height
  };
  level = new Level(width, height, [
    ...worldWalls,
    ...barrels,
    ...chests,
    ...specialRoomObjects,
    ...shops,
    ...shopDoors
  ]);

  const startRoom = dungeonLayout.rooms[0];
  const startPosition = positions[startRoom.id];

  player = new Player(
    mageType,
    "Mage",
    startPosition.x + startRoom.width / 2,
    startPosition.y + startRoom.height / 2
  );
  lastPlayerRoomId = startRoom.id;
  player.keys = 1;

  statChangeSnapshot = null;
  statChangePopups = [];
  player.speed = 3.2;
  playerController = new PlayerController(player);
  playerView = createPlayerView(mageType);
  combatController = new CombatController();
  enemyView = new EnemyView();
  dungeonView = new DungeonView();
  playerDeathStartedAt = null;

  // Roll an enemy type for every spawn point in every enemy room.
  const batOffsets = [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: -20, y: 0 },
    { x: 0, y: 20 },
    { x: 0, y: -20 },
    { x: 20, y: 20 },
    { x: -20, y: -20 }
  ];

  enemies = [];

  for (const room of dungeonLayout.rooms) {
    if (room.type !== "enemy") continue;

    const roomPosition = dungeonGeometry.positions[room.id];

    for (const point of room.enemySpawnPoints) {
      const roll = Math.floor(Math.random() * 3);
      const spawnX = roomPosition.x + point.x;
      const spawnY = roomPosition.y + point.y;

      if (roll === 0 || roll === 1) {
        const enemyType = roll === 0
          ? EnemiesClass.GOBLIN
          : EnemiesClass.SKELETON;
        const enemy = new Enemy(enemyType, spawnX, spawnY);

        enemy.roomId = room.id;
        enemy.spawnX = enemy.xpos;
        enemy.spawnY = enemy.ypos;
        enemy.speed = 0.5;
        enemies.push(enemy);
        continue;
      }

      const batCount = Math.floor(Math.random() * 4) + 1;
      let batsSpawned = 0;
      let attempts = 0;
      const maxAttempts = batCount * 30;

      while (batsSpawned < batCount && attempts < maxAttempts) {
        attempts += 1;

        // Spread bats around the spawn point at varied angles and distances.
        const angle = Math.random() * Math.PI * 2;
        const distance = 18 + Math.random() * 58;
        const x = spawnX + Math.cos(angle) * distance;
        const verticalJitter = Math.random() * 24 - 12;
        const y = spawnY + Math.sin(angle) * distance + verticalJitter;

        const insideRoom =
          x - 8 >= roomPosition.x &&
          x + 8 <= roomPosition.x + room.width &&
          y - 8 >= roomPosition.y &&
          y + 8 <= roomPosition.y + room.height;

        const clearOfOtherEnemies = enemies.every((other) =>
          !other.isAlive ||
          Math.hypot(x - other.xpos, y - other.ypos) >= 18
        );

        if (
          !insideRoom ||
          !clearOfOtherEnemies ||
          !level.canOccupyCircle(x, y, 8)
        ) {
          continue;
        }

        const bat = new Enemy(EnemiesClass.BAT, x, y);
        bat.radius = 8;
        bat.roomId = room.id;
        bat.spawnX = x;
        bat.spawnY = y;
        bat.speed = 0.5;
        enemies.push(bat);
        batsSpawned += 1;
      }
    }
  }

  
  

  preparedEnemyRoomIds = new Set();

  combatActive = false;
  playerTurn = false;
  enemyActionPending = false;
  lastDetectedRoomId = null;
  activeCombatRoomId = null;
  
  arrows = [];
  playerMagicProjectile = null;
  fireBlastAnimation = null;
  mindSpellAnimation = null;
  selectedCombatTarget = null;
  enemyTurnHasLaunchedProjectiles = false;
  

  for (const enemy of enemies) {
    enemy.speed = 0.5;
  }

  seedInput.value(String(dungeonLayout.seed));
  seedInput.show();
  seedInput.hide();

}

function reportEnemyRoomEntry() {
  const room = dungeonLayout.rooms.find((candidate) => {
    const position = dungeonGeometry.positions[candidate.id];

    return player.xpos >= position.x &&
      player.xpos < position.x + candidate.width &&
      player.ypos >= position.y &&
      player.ypos < position.y + candidate.height;
  });

  const roomId = room?.id ?? null;
  if (roomId === lastDetectedRoomId) return;

  lastDetectedRoomId = roomId;

  if (!COMBAT_ENCOUNTERS_ENABLED) return;
  if (room?.type !== "enemy") return;

  const roomEnemies = enemies.filter(
    (enemy) => enemy.roomId === room.id && enemy.isAlive
  );
  if (roomEnemies.length === 0) return;

  activeCombatRoomId = room.id;
  combatActive = true;
  playerTurn = true;
  enemyActionPending = false;

  console.log(
    `[Combat started] Room ${room.id}:`,
    roomEnemies.map((enemy) => enemy.name)
  );
}

function handleEnemyRoomEntry(previousX, previousY) {
  const room = dungeonLayout.rooms.find((candidate) => {
    const position = dungeonGeometry.positions[candidate.id];

    return player.xpos >= position.x &&
      player.xpos < position.x + candidate.width &&
      player.ypos >= position.y &&
      player.ypos < position.y + candidate.height;
  });

  // Keep the last room while the player travels through a tunnel.
  if (!room || room.id === lastPlayerRoomId) return;

  lastPlayerRoomId = room.id;
  player.combatCameraOffsetY = 0;
  if (room.type !== "enemy" || !COMBAT_ENCOUNTERS_ENABLED) return;

  const dx = player.xpos - previousX;
  const dy = player.ypos - previousY;

  // If the player entered vertically, move them farther into the room.
  if (Math.abs(dy) > Math.abs(dx)) {
    const inwardY = player.ypos + Math.sign(dy) * 45;
    if (level.canOccupyCircle(player.xpos, inwardY, player.radius, player)) {
      player.ypos = inwardY;
    }
    if (dy > 0) {
      player.combatCameraOffsetY = -24;
    }
  }
}

function prepareEnemiesAtUpcomingRoomEntrance() {
  if (!COMBAT_ENCOUNTERS_ENABLED) return;

  const currentRoomId = lastPlayerRoomId;
  if (!currentRoomId) return;

  for (let index = 0; index < dungeonGeometry.tunnels.length; index += 1) {
    const tunnel = dungeonGeometry.tunnels[index];
    const playerInTunnel =
      player.xpos >= tunnel.x &&
      player.xpos <= tunnel.x + tunnel.width &&
      player.ypos >= tunnel.y &&
      player.ypos <= tunnel.y + tunnel.height;

    if (!playerInTunnel) continue;

    const connection = dungeonLayout.connections[index];
    if (!connection) continue;

    const movingFromSource = connection.fromRoomId === currentRoomId;
    const targetRoomId = movingFromSource
      ? connection.toRoomId
      : connection.fromRoomId;
    const entranceSide = movingFromSource
      ? connection.toSide
      : connection.fromSide;

    const entranceKey = `${targetRoomId}:${index}`;
    if (preparedEnemyRoomIds.has(entranceKey)) return;

    const room = dungeonLayout.rooms.find(
      (candidate) => candidate.id === targetRoomId
    );
    if (!room || room.type !== "enemy") return;

    const roomPosition = dungeonGeometry.positions[room.id];
    const roomEnemies = enemies.filter(
      (enemy) => enemy.roomId === room.id && enemy.isAlive
    );
    const placedEnemies = [];
    const laneOffsets = [0, -60, 60, -120, 120];

    for (const [enemyIndex, enemy] of roomEnemies.entries()) {
      const isSkeleton = enemy.enemyClass === EnemiesClass.SKELETON;
      const preferredDepth = isSkeleton ? 150 : 90;
      let placed = false;

      for (let depthStep = 0; depthStep < 4 && !placed; depthStep += 1) {
        const depth = preferredDepth + depthStep * 35;

        for (let laneIndex = 0; laneIndex < laneOffsets.length; laneIndex += 1) {
          const lane = laneOffsets[(laneIndex + enemyIndex) % laneOffsets.length];
          let x;
          let y;

          if (entranceSide === "north") {
            x = roomPosition.x + room.width / 2 + lane;
            y = roomPosition.y + depth;
          } else if (entranceSide === "south") {
            x = roomPosition.x + room.width / 2 + lane;
            y = roomPosition.y + room.height - depth;
          } else if (entranceSide === "west") {
            x = roomPosition.x + depth;
            y = roomPosition.y + room.height / 2 + lane;
          } else {
            x = roomPosition.x + room.width - depth;
            y = roomPosition.y + room.height / 2 + lane;
          }

          const insideRoom =
            x - enemy.radius >= roomPosition.x &&
            x + enemy.radius <= roomPosition.x + room.width &&
            y - enemy.radius >= roomPosition.y &&
            y + enemy.radius <= roomPosition.y + room.height;
          const clearOfPlayer =
            Math.hypot(x - player.xpos, y - player.ypos) >
            player.radius + enemy.radius + 20;
          const clearOfEnemies = placedEnemies.every((other) =>
              Math.hypot(x - other.xpos, y - other.ypos) >
              enemy.radius + other.radius + 12
            );

          if (
            insideRoom &&
            clearOfPlayer &&
            clearOfEnemies &&
            level.canOccupyCircle(x, y, enemy.radius, enemy)
          ) {
            enemy.xpos = x;
            enemy.ypos = y;
            enemy.spawnX = x;
            enemy.spawnY = y;
            placedEnemies.push(enemy);
            placed = true;
            break;
          }
        }
      }
    }

    preparedEnemyRoomIds.add(entranceKey);
    return;
  }
}


function drawDungeon() {
  const previousPlayerX = player.xpos;
  const previousPlayerY = player.ypos;

  playerController.update(level, enemies, combatActive || gameState === "dying");
  prepareEnemiesAtUpcomingRoomEntrance();
  handleEnemyRoomEntry(previousPlayerX, previousPlayerY);

  reportEnemyRoomEntry();
  updateEnemies();
  updateArrows();
  updateEnemyTurnAnimation();
  updatePlayerMagicProjectile();
  updateFireBlastAnimation();
  updateMindSpellAnimation();
  updateEnemyTurnAnimation();
  updateStatChangePopups();
  background(37, 19, 26);
  dungeonView.draw(
    dungeonLayout,
    dungeonGeometry,
    player,
    playerView,
    dungeonGeometry.visibleWalls,
    enemies,
    enemyView,
    arrows,
    playerController.nearbyInteractable,
    playerController.specialRoomChoice,
    statChangePopups,
    playerController.shopMenu
  );
  drawCombatStatus();

  /*push();
  noStroke();
  fill(17, 23, 34, 220);
  rect(8, 8, 205, 32, 6);
  fill(255);
  textAlign(LEFT, CENTER);
  textSize(16);
  text("Seed:", 16, 24);
  pop();
  */
  if (inventoryToggle) {
    OptionsButton.hide();
  } else {
    OptionsButton.show();
  }

  const barWidth = Math.min(400, width - 50);
  const healthBarX = 25;
  const manaBarX = healthBarX;
  const manaBarWidth = barWidth * 0.75;
  const manaBarY = height - 30;
  const barHeight = 30;
  const healthBarY = manaBarY - barHeight - 5;
  const currentHealth = Math.max(0, Math.round(player.health));
  const currentMana = Math.max(0, Math.round(player.mana));
  drawResourceCounters(healthBarY);
  drawHealthBar(healthBarX, healthBarY, barWidth, barHeight, currentHealth, player.maxHealth);
  drawManaBar(manaBarX, manaBarY, manaBarWidth, barHeight, currentMana, player.maxMana);

  push();
  textAlign(LEFT, CENTER);
  textSize(16);
  stroke(0);
  strokeWeight(2);
  fill(255);
  text(`${currentHealth}/${Math.round(player.maxHealth)}`, healthBarX + 8, healthBarY + barHeight / 2);
  text(`${currentMana}/${Math.round(player.maxMana)}`, manaBarX + 8, manaBarY + barHeight / 2);
  pop();
}

function drawCombatStatus() {
  if (!combatActive || activeCombatRoomId === null) return;

  const roomEnemies = enemies.filter(
    (enemy) => enemy.roomId === activeCombatRoomId && enemy.isAlive
  );

  const lineHeight = 18;
  const enemyLineCount = roomEnemies.reduce((total, enemy) => {
    const hasStatus = enemy.burnTurns > 0 ||
      enemy.skipMoves > 0 ||
      enemy.skipNextTurn;
    return total + 1 + (hasStatus ? 1 : 0);
  }, 0);

  const panelWidth = Math.min(290, width - 16);
  const x = width - panelWidth - 8;
  const panelHeight =
    116 +
    enemyLineCount * lineHeight +
    (player.frostWard ? lineHeight : 0);
  const y = Math.max(8, height - panelHeight - 12);

  push();
  noStroke();
  fill(17, 23, 34, 225);
  rect(x, y, panelWidth, panelHeight, 6);

  fill(255);
  textAlign(LEFT, TOP);
  textSize(13);
  text(playerTurn ? "Your turn" : "Enemy turn", x + 10, y + 8);

  textSize(10);
  text("Left/Right: choose target", x + 10, y + 29);
  text("Space: attack   1: spell", x + 10, y + 47);
  text("2: blast   H: heal   M: mana", x + 10, y + 65);
  text("R: try to escape", x + 10, y + 83);

  let rowY = y + 105;

  for (const enemy of roomEnemies) {
    text(
      `${enemy.name}: ${Math.ceil(enemy.health)}/${enemy.maxHealth}`,
      x + 10,
      rowY
    );
    rowY += lineHeight;

    const effects = [];
    if (enemy.burnTurns > 0) effects.push(`Burn ${enemy.burnTurns}`);
    if (enemy.skipMoves > 0) {
      effects.push(`Mind lock ${enemy.skipMoves}`);
    } else if (enemy.skipNextTurn) {
      effects.push("Mind locked");
    }

    if (effects.length > 0) {
      text(effects.join("  "), x + 10, rowY);
      rowY += lineHeight;
    }
  }

  if (player.frostWard) {
    text("Frost Ward ready", x + 10, rowY);
  }

  pop();
}



function drawResourceCounters(healthBarY) {
  const iconSize = 64;
  const potionRowY = healthBarY - iconSize - 8;
  const firstRowY = potionRowY - iconSize - 8;

  push();
  imageMode(CORNER);
  textAlign(LEFT, CENTER);
  textSize(20);
  stroke(0);
  strokeWeight(3);
  fill(255);

  const drawIconAndCount = (spriteX, spriteY, count, x, y) => {
    image(
      dungeonTileset,
      x,
      y,
      iconSize,
      iconSize,
      spriteX,
      spriteY,
      16,
      16
    );
    text(String(count), x + iconSize + 5, y + iconSize / 2 + 5);
  };

  drawIconAndCount(96, 128, player.gold || 0, 25, firstRowY);
  drawIconAndCount(128, 128, player.keys || 0, 165, firstRowY);

  drawIconAndCount(128, 144, player.healthPotion || 0, 25, potionRowY);
  drawIconAndCount(112, 128, player.manaPotion || 0, 165, potionRowY);

  pop();
}

function readPlayerStatSnapshot() {
  return {
    health: player.health || 0,
    mana: player.mana || 0,
    gold: player.gold || 0,
    keys: player.keys || 0,
    healthPotions: player.healthPotion || 0,
    manaPotions: player.manaPotion || 0
  };
}

function updateStatChangePopups() {
  const currentStats = readPlayerStatSnapshot();
  const now = millis();
  if (statChangeSnapshot) {
    const iconByStat = {
      gold: { spriteX: 96, spriteY: 128 },
      keys: { spriteX: 128, spriteY: 128 },
      healthPotions: { spriteX: 128, spriteY: 144 },
      manaPotions: { spriteX: 112, spriteY: 128 }
    };
    const changes = Object.keys(currentStats)
      .map((stat) => ({
        stat,
        amount: Math.round(currentStats[stat] - statChangeSnapshot[stat]),
        icon: iconByStat[stat] || null
      }))
      .filter((change) => change.amount !== 0);
    if (changes.length > 0) {
      statChangePopups.push({ createdAt: now, changes });
    }
  }
  statChangeSnapshot = currentStats;
  statChangePopups = statChangePopups.filter((popup) =>
    now - popup.createdAt < STAT_CHANGE_POPUP_DURATION
  );
}



function updateEnemies() {
  if (!combatActive || activeCombatRoomId === null) return;

  const roomEnemies = enemies.filter(
    (enemy) => enemy.roomId === activeCombatRoomId
  );

  if (roomEnemies.every((enemy) => !enemy.isAlive)) {
    combatActive = false;
    playerTurn = false;
    enemyActionPending = false;
    activeCombatRoomId = null;
  }
}

function updateArrows() {
  const remainingArrows = [];

  for (const arrow of arrows) {
    const nextX = arrow.x + arrow.vx;
    const nextY = arrow.y + arrow.vy;

    const hitBarrel = level.walls.find((object) =>
      object instanceof Barrel &&
      !object.broken &&
      object.collidesWithCircle(nextX, nextY, arrow.radius)
    );

    if (hitBarrel) {
      hitBarrel.breakBarrel();
      continue;
    }

    // Arrows stop when they hit a wall or leave the level.
    if (!level.canOccupyCircle(nextX, nextY, arrow.radius)) {
      continue;
    }

    arrow.x = nextX;
    arrow.y = nextY;

    const distanceToPlayer = Math.hypot(
      player.xpos - arrow.x,
      player.ypos - arrow.y
    );

    if (distanceToPlayer <= player.radius + arrow.radius) {
      player.takeDamage(arrow.damage);
      continue;
    }

    remainingArrows.push(arrow);
  }

  arrows = remainingArrows;

  if (enemyTurnHasLaunchedProjectiles && arrows.length === 0) {
    finishEnemyTurn();
  }
}

function finishEnemyTurn() {
  enemyActionPending = false;
  enemyTurnHasLaunchedProjectiles = false;
  enemyTurnQueue = [];
  activeEnemyTurn = null;
  enemyTurnPhase = "";

  if (player.health <= 0) {
    playerTurn = false;
    return;
  }

  const roomEnemies = enemies.filter(
    (enemy) => enemy.roomId === activeCombatRoomId
  );

  if (roomEnemies.every((enemy) => !enemy.isAlive)) {
    combatActive = false;
    playerTurn = false;
    activeCombatRoomId = null;
  } else {
    playerTurn = true;
  }
}

function useCombatPotion(type) {
  if (type === "health") {
    if (player.healthPotion <= 0 || player.health >= player.maxHealth) {
      return false;
    }

    player.health = Math.min(player.maxHealth, player.health + 10);
    player.healthPotion -= 1;
    window.sfxPotion.play();
    return true;
  }

  if (type === "mana") {
    if (player.manaPotion <= 0 || player.mana >= player.maxMana) {
      return false;
    }

    player.mana = Math.min(player.maxMana, player.mana + 5);
    window.sfxPotion.play();
    player.manaPotion -= 1;
    return true;
  }

  return false;
}

function castCombatSpell() {
  const target = getSelectedCombatTarget();
  if (!target) return false;
  const manaCost = player.mageClass === MageClass.MINDMAGE ? 18 : 20;
  if (player.mana < manaCost) {
    console.log("Not enough mana to cast your spell.");
    return false;
  }

  player.mana -= manaCost;

  if (player.mageClass === MageClass.FIREMAGE) {
    target.takeDamage(player.spellPower);
    target.burnTurns = 2;
    console.log(`${target.name} is burning.`);
  } else if (player.mageClass === MageClass.MINDMAGE) {
    const dx = target.xpos - player.xpos;
    const dy = target.ypos - player.ypos;
    const distance = Math.hypot(dx, dy) || 1;

    playerController.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? "left" : "right"
        : dy < 0 ? "up" : "down";

    playerController.attack(level);
    playerTurn = false;

    mindSpellAnimation = {
      phase: "projectile",
      x: player.xpos + (dx / distance) * 24,
      y: player.ypos + (dy / distance) * 24,
      vx: dx / distance,
      vy: dy / distance,
      speed: 9,
      target,
      damage: Math.ceil(player.spellPower / 2),
      duration: 520
    };
  } else if (player.mageClass === MageClass.ICEMAGE) {
    player.frostWard = true;
    console.log("Frost Ward will block the next hit.");
  }

  return true;
  }

  function castFireBlast() {
    if (
      player.mageClass !== MageClass.FIREMAGE ||
      fireBlastAnimation ||
      playerMagicProjectile
    ) {
      return false;
    }
    const roomEnemies = getCombatTargets();
    const target = getSelectedCombatTarget();
    if (!target) return false;

    const dx = target.xpos - player.xpos;
    const dy = target.ypos - player.ypos;

    const manaCost = 35;
    if (player.mana < manaCost) {
      console.log("Not enough mana for Fire Blast.");
      return false;
    }

    player.mana -= manaCost;
    playerTurn = false;

    playerController.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? "left" : "right"
        : dy < 0 ? "up" : "down";

    playerController.attack(level);

    const distance = Math.hypot(dx, dy);
    const directionX = dx / distance;
    const directionY = dy / distance;

    fireBlastAnimation = {
      phase: "projectile",
      x: player.xpos + directionX * 24,
      y: player.ypos + directionY * 24,
      vx: directionX,
      vy: directionY,
      speed: 9,
      target: target,
      roomEnemies,
      duration: 600,
      splashRadius: 110,
      damage: player.spellPower
    };

    return true;
  }

  function updateFireBlastAnimation() {
    if (!fireBlastAnimation) return;

    const animation = fireBlastAnimation;

    if (animation.phase === "projectile") {
      const dx = animation.target.xpos - animation.x;
      const dy = animation.target.ypos - animation.y;
      const distance = Math.hypot(dx, dy);

      if (
        !animation.target.isAlive ||
        distance <= animation.speed + animation.target.radius
      ) {
        animation.x = animation.target.xpos;
        animation.y = animation.target.ypos;
        animation.phase = "ring";
        animation.startedAt = millis();
        return;
      }

      animation.vx = dx / distance;
      animation.vy = dy / distance;
      animation.x += animation.vx * animation.speed;
      animation.y += animation.vy * animation.speed;
      return;
    }

    const progress = (millis() - animation.startedAt) / animation.duration;
    if (progress < 1) return;

    if (animation.target.isAlive) {
      animation.target.takeDamage(animation.damage * 2);
    }

    for (const enemy of animation.roomEnemies) {
      if (!enemy.isAlive || enemy === animation.target) continue;

      const distance = Math.hypot(
        enemy.xpos - animation.x,
        enemy.ypos - animation.y
      );

      if (distance <= animation.splashRadius) {
        enemy.takeDamage(animation.damage);
      }
    }

    fireBlastAnimation = null;
    beginEnemyTurn();
  }

  function beginEnemyTurn() {
    const roomEnemies = enemies.filter(
      (enemy) => enemy.roomId === activeCombatRoomId && enemy.isAlive
    );

    if (roomEnemies.length === 0) {
      finishEnemyTurn();
      return;
    }

    for (const enemy of roomEnemies) {
      if (!(enemy.burnTurns > 0)) continue;

      const burnDamage = Math.ceil(player.spellPower / 3);
      enemy.takeDamage(burnDamage);
      enemy.burnTurns -= 1;

      console.log(
        enemy.burnTurns > 0
          ? `${enemy.name} is still burning and takes ${burnDamage} damage.`
          : `${enemy.name} takes ${burnDamage} burn damage. The flames go out.`
      );
    }

    if (roomEnemies.every((enemy) => !enemy.isAlive)) {
      finishEnemyTurn();
      return;
    }

    playerTurn = false;
    enemyActionPending = true;
    enemyTurnQueue = roomEnemies.filter((enemy) => enemy.isAlive);
    activeEnemyTurn = null;
    enemyTurnPhase = "";
  }


  function updateEnemyTurnAnimation() {
  if (!enemyActionPending) return;

  const now = millis();

  if (enemyTurnPhase === "attack") {
    if (now < activeEnemyTurn.attackAnimationUntil) return;

    activeEnemyTurn = null;
    enemyTurnPhase = "";
  }

  // Let each ranged projectile finish before the next enemy acts.
  if (arrows.length > 0) return;

  while (!activeEnemyTurn && enemyTurnQueue.length > 0) {
    const enemy = enemyTurnQueue.shift();
    if (!enemy.isAlive) continue;

    if (enemy.skipMoves > 0) {
      enemy.skipMoves -= 1;
      continue;
    }

    if (enemy.skipNextTurn) {
      enemy.skipNextTurn = false;
      continue;
    }

    if (enemy.attackType === "ranged") {
      combatController.enemyAttack(player, [enemy], arrows, level);
      return;
    }

    activeEnemyTurn = enemy;
    enemy.turnMoveFrames = 0;
    enemyTurnPhase = "move";
  }

  if (!activeEnemyTurn) {
    finishEnemyTurn();
    return;
  }

  const enemy = activeEnemyTurn;
  const dx = player.xpos - enemy.xpos;
  const dy = player.ypos - enemy.ypos;
  const distance = Math.hypot(dx, dy);
    const meleeRange = player.radius + enemy.radius + 8;
  const crowdedAttackRange = meleeRange + 24;

  // If the enemy is physically close, attack normally.
  if (distance <= meleeRange) {
    enemy.attackDirection = Math.atan2(dy, dx);
    enemy.attack(player);
    enemy.attackAnimationUntil = now + 260;
    enemyTurnPhase = "attack";
    return;
  }

  // Stop trying after a short time if a wall or another enemy blocks the path.
  if (enemy.turnMoveFrames >= 90) {
    activeEnemyTurn = null;
    enemyTurnPhase = "";
    return;
  }

  const previousX = enemy.xpos;
  const previousY = enemy.ypos;
  const originalSpeed = enemy.speed;

  enemy.speed = 2.2;
  enemy.move(dx, dy, level, [
    player,
    ...enemies.filter((other) => other !== enemy && other.isAlive)
  ]);
  enemy.speed = originalSpeed;
  enemy.turnMoveFrames += 1;

  const movedDistance = Math.hypot(
    enemy.xpos - previousX,
    enemy.ypos - previousY
  );

  const remainingDistance = Math.hypot(
    player.xpos - enemy.xpos,
    player.ypos - enemy.ypos
  );

  // If another enemy prevents movement, allow an attack from nearby.
  // Line-of-sight prevents this fallback from hitting through walls.
  if (
    movedDistance < 0.1 &&
    remainingDistance <= crowdedAttackRange &&
    level.hasLineOfSight(
      enemy.xpos,
      enemy.ypos,
      player.xpos,
      player.ypos
    )
  ) {
    enemy.attackDirection = Math.atan2(
      player.ypos - enemy.ypos,
      player.xpos - enemy.xpos
    );
    enemy.attack(player);
    enemy.attackAnimationUntil = now + 260;
    enemyTurnPhase = "attack";
  }
  }

function updatePlayerMagicProjectile() {
  const projectile = playerMagicProjectile;
  if (!projectile) return;

  if (!projectile.target.isAlive) {
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  const dx = projectile.target.xpos - projectile.x;
  const dy = projectile.target.ypos - projectile.y;
  const distance = Math.hypot(dx, dy);

  if (distance === 0) {
    projectile.target.takeDamage(projectile.damage);
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  const nextX = projectile.x + (dx / distance) * projectile.speed;
  const nextY = projectile.y + (dy / distance) * projectile.speed;

  const hitBarrel = level.walls.find((object) =>
    object instanceof Barrel &&
    !object.broken &&
    object.collidesWithCircle(nextX, nextY, 4)
  );

  if (hitBarrel) {
    hitBarrel.breakBarrel();
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  if (
    Math.hypot(projectile.target.xpos - nextX, projectile.target.ypos - nextY) <=
    projectile.speed + projectile.target.radius
  ) {
    projectile.target.takeDamage(projectile.damage);
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  projectile.x = nextX;
  projectile.y = nextY;
  projectile.vx = dx / distance;
  projectile.vy = dy / distance;
}


function updateMindSpellAnimation() {
  const animation = mindSpellAnimation;
  if (!animation) return;

  if (animation.phase === "projectile") {
    if (!animation.target.isAlive) {
      mindSpellAnimation = null;
      beginEnemyTurn();
      return;
    }

    const dx = animation.target.xpos - animation.x;
    const dy = animation.target.ypos - animation.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= animation.speed + animation.target.radius) {
      animation.x = animation.target.xpos;
      animation.y = animation.target.ypos;
      animation.phase = "impact";
      animation.startedAt = millis();
      return;
    }

    animation.vx = dx / distance;
    animation.vy = dy / distance;
    animation.x += animation.vx * animation.speed;
    animation.y += animation.vy * animation.speed;
    return;
  }

  if (millis() - animation.startedAt < animation.duration) return;

  if (animation.target.isAlive) {
    animation.target.takeDamage(animation.damage);
    animation.target.skipMoves = 2;
    console.log(`${animation.target.name} forgot its next 2 moves!`);
  }

  mindSpellAnimation = null;
  beginEnemyTurn();
}


function keyPressed(event) {
  if (gameState !== "game") return true;

  const pressedKey = (event ? event.key : key).toLowerCase();
  if (event && event.repeat) return false;

  if (!combatActive) {
    if (pressedKey === " ") {
      playerController.attack(level);
      return false;
    }
    return true;
  }

  if (!playerTurn || enemyActionPending || activeCombatRoomId === null) {
    return false;
  }

  if (pressedKey === "arrowleft" || pressedKey === "arrowright") {
    cycleCombatTarget(pressedKey === "arrowleft" ? -1 : 1);
    return false;
  }

  if (pressedKey === " ") {
    if (playerMagicProjectile || mindSpellAnimation || fireBlastAnimation) {
      return false;
    }

    const target = getSelectedCombatTarget();
    if (!target) return false;

    const dx = target.xpos - player.xpos;
    const dy = target.ypos - player.ypos;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return false;

    playerController.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? "left" : "right"
        : dy < 0 ? "up" : "down";

    playerController.attack(level);

    const directionX = dx / distance;
    const directionY = dy / distance;

    playerMagicProjectile = {
      x: player.xpos + directionX * 24,
      y: player.ypos + directionY * 24,
      vx: directionX,
      vy: directionY,
      speed: 9,
      damage: combatController.playerDamage,
      target
    };

    return false;
  }

  if (pressedKey === "r") {
    if (Math.random() < 0.75) {
      combatActive = false;
      playerTurn = false;
      enemyActionPending = false;
      activeCombatRoomId = null;
      enemyTurnQueue = [];
      activeEnemyTurn = null;
      enemyTurnPhase = "";
      arrows = [];
      enemyTurnHasLaunchedProjectiles = false;
      console.log("You escaped the battle.");
    } else {
      console.log("Escape failed!");
      beginEnemyTurn();
    }

    return false;
  }

  let actionUsed = false;

  if (pressedKey === "h") {
    actionUsed = useCombatPotion("health");
  } else if (pressedKey === "m") {
    actionUsed = useCombatPotion("mana");
  } else if (pressedKey === "1") {
    actionUsed = castCombatSpell();
  } else if (pressedKey === "2") {
    castFireBlast();
    return false;
  }

  if (actionUsed && !mindSpellAnimation) {
    beginEnemyTurn();
  }

  return false;
}
