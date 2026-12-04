let player;
let playerController;
let playerView;
let level;
let dungeonLayout;
let dungeonView;
let dungeonGeometry;
let seedInput;
let enemies = [];
let enemyView;
let dungeonTileset;
let gameContainer;
let combatController;

const GAME_ASPECT_RATIO = 16 / 9;

let combatActive = false;
let playerTurn = false;
let enemyActionPending = false;

const COMBAT_START_RANGE = 300;
const ENEMY_TURN_DELAY = 200;

let arrows = [];
let enemyTurnHasLaunchedProjectiles = false;

const ARROW_SPEED = 7;
const ARROW_RADIUS = 4;
const ARROW_DAMAGE = 3;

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
    return [new Chest(
      position.x + room.chestSpawnPoint.x,
      position.y + room.chestSpawnPoint.y,
      size
    )];
  });
  dungeonGeometry = {
    positions,
    tunnels,
    visibleWalls,
    barrels,
    chests,
    cobwebs,
    torches: [...torches, ...sideTorches],
    width,
    height
  };
  level = new Level(width, height, [...worldWalls, ...barrels, ...chests]);

  const startRoom = dungeonLayout.rooms[0];
  const startPosition = positions[startRoom.id];

  player = new Player(
    mageType,
    "Mage",
    startPosition.x + startRoom.width / 2,
    startPosition.y + startRoom.height / 2
  );
  playerController = new PlayerController(player);
  playerView = new PlayerView();
  playerController = new PlayerController(player);
  playerView = new PlayerView();
  combatController = new CombatController();
  enemyView = new EnemyView();
  dungeonView = new DungeonView();

  // Create enemies at the spawn points defined in each dungeon room.
  const enemyTypes = [
    EnemiesClass.GOBLIN,
    EnemiesClass.SKELETON,
  ];
  let enemyIndex = 0;

  enemies = dungeonLayout.rooms.flatMap((room) => {
    const roomPosition = positions[room.id];

    return room.enemySpawnPoints.map((point) => {
      const enemyType = enemyTypes[enemyIndex % enemyTypes.length];
      enemyIndex += 1;

      return new Enemy(
        enemyType,
        roomPosition.x + point.x,
        roomPosition.y + point.y
      );
      enemy.spawnX = enemy.xpos;
      enemy.spawnY = enemy.ypos;
      enemy.speed = 0.5;
      return enemy;
    });
  });

  combatActive = false;
  playerTurn = false;
  enemyActionPending = false;
  
  arrows = [];
  enemyTurnHasLaunchedProjectiles = false;

  for (const enemy of enemies) {
    enemy.speed = 0.5;
  }

  seedInput.value(String(dungeonLayout.seed));
  seedInput.show();

}


function drawDungeon() {
  playerController.update(level, enemies);
  updateEnemies();
  updateArrows();
  background(37, 19, 26);
  dungeonView.draw(
    dungeonLayout,
    dungeonGeometry,
    player,
    playerView,
    dungeonGeometry.visibleWalls,
    enemies,
    enemyView,
    playerController.nearbyInteractable
  );
  dungeonView.draw(dungeonLayout, dungeonGeometry, player, playerView, dungeonGeometry.visibleWalls, enemies, enemyView, arrows);

  push();
  noStroke();
  fill(17, 23, 34, 220);
  rect(8, 8, 205, 32, 6);
  fill(255);
  textAlign(LEFT, CENTER);
  textSize(16);
  text("Seed:", 16, 24);
  pop();
  OptionsButton.show()

  fill(0, 0, 0);
  textSize(15)
  if (player.health >= 0) {
    drawHealthBar(25, height - 30, 220, 22, player.health, player.maxHealth);
    text("Health: " + player.health, 70, height - 20);
  }
  else {
    drawHealthBar(25, height - 30, 220, 22, 0, player.maxHealth);
    text("Health: 0", 70, height - 20);
  }

  if (player.mana >= 0) {
    drawManaBar(250, height - 30, 220, 22, player.mana, player.maxMana);
    text("Mana: " + player.mana, 290, height - 20);
  }
  else {
    drawManaBar(250, height - 30, 220, 22, 0, player.maxMana);
    text("Mana: 0", 290, height - 20);
  }
}

/*function setupMovement() {
  createCanvas(800, 600);

  const walls = [
    new Wall(200, 150, 300, 25),
    new Wall(500, 300, 25, 180),
    new Wall(150, 400, 200, 25)
  ];

  level = new Level(width, height, walls);
  
  wallView = new WallView();

}*/

/*function drawMainGame() {
  OptionsButton.show()

  fill(0, 0, 0);
  textSize(15)
  if (player.health >= 0) {
    drawHealthBar(25, height - 30, 220, 22, player.health, player.maxHealth);
    text("Health: " + player.health, 70, height - 20);
  }
  else {
    drawHealthBar(25, height - 30, 220, 22, 0, player.maxHealth);
    text("Health: 0", 70, height - 20);
  }

  if (player.mana >= 0) {
    drawManaBar(250, height - 30, 220, 22, player.mana, player.maxMana);
    text("Mana: " + player.mana, 290, height - 20);
  }
  else {
    drawManaBar(250, height - 30, 220, 22, 0, player.maxMana);
    text("Mana: 0", 290, height - 20);
  }

}*/

function updateEnemies() {
  if (player.health <= 0) return;

  const enemiesReadyToAttack = [];

  for (const enemy of enemies) {
    const dx = player.xpos - enemy.xpos;
    const dy = player.ypos - enemy.ypos;
    const distance = Math.hypot(dx, dy);
    const stopDistance = enemy.radius + player.radius + 2;
    const canSeePlayer = distance < detectionRange &&
      level.hasLineOfSight(enemy.xpos, enemy.ypos, player.xpos, player.ypos);

    if (canSeePlayer) {
      if (distance > stopDistance) {
        enemy.move(dx, dy, level);
      }
      continue;
    }

    const returnX = enemy.spawnX - enemy.xpos;
    const returnY = enemy.spawnY - enemy.ypos;
    const returnDistance = Math.hypot(returnX, returnY);
    if (returnDistance > 0.5) {
      const speed = enemy.speed;
      enemy.speed = Math.min(speed, returnDistance);
      enemy.move(returnX, returnY, level);
      enemy.speed = speed;
    if (!enemy.isAlive) continue;

    const attackRange = enemy.attackType === "ranged"
      ? enemy.attackRange
      : player.radius + enemy.radius + 8;

    let dx = player.xpos - enemy.xpos;
    let dy = player.ypos - enemy.ypos;
    let distance = Math.hypot(dx, dy);

    // Move toward the player until this enemy reaches its attack range.
    if (distance < COMBAT_START_RANGE && distance > attackRange) {
      const otherEntities = [
        player,
        ...enemies.filter((other) => other !== enemy)
      ];

      enemy.move(dx, dy, level, otherEntities);

      dx = player.xpos - enemy.xpos;
      dy = player.ypos - enemy.ypos;
      distance = Math.hypot(dx, dy);
    }

    if (distance <= attackRange) {
      enemiesReadyToAttack.push(enemy);
    }
  }

  // Nearby enemies can begin combat by attacking first.
  if (!combatActive && !enemyActionPending && enemiesReadyToAttack.length > 0) {
    combatActive = true;
    playerTurn = false;
    enemyActionPending = true;

    combatController.enemyAttack(player, enemiesReadyToAttack, arrows);

    if (arrows.length > 0) {
      enemyTurnHasLaunchedProjectiles = true;
    } else {
      finishEnemyTurn();
    }

    return;
  }

  // End combat after the last enemy is defeated.
  if (combatActive && enemies.every((enemy) => !enemy.isAlive)) {
    combatActive = false;
    playerTurn = false;
    enemyActionPending = false;
  }
}


/*for (const wall of level.walls) {
  wallView.draw(wall);
}*/
function updateArrows() {
  const remainingArrows = [];

  for (const arrow of arrows) {
    const nextX = arrow.x + arrow.vx;
    const nextY = arrow.y + arrow.vy;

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

  if (player.health <= 0) {
    playerTurn = false;
  } else if (enemies.every((enemy) => !enemy.isAlive)) {
    combatActive = false;
    playerTurn = false;
  } else {
    playerTurn = true;
  }
}

function keyPressed(event) {
  if (gameState !== "game") return true;

  const pressedKey = event ? event.key : key;
  if (pressedKey !== " " && keyCode !== 32) return true;

  // Ignore keyboard repeat so holding Space doesn't chain attacks.
  if (event && event.repeat) return false;

  // Only accept an attack during the player's turn.
  if (enemyActionPending || (combatActive && !playerTurn)) {
    return false;
  }

  const hit = combatController.playerAttack(player, enemies);
  const enemyIsNearby = enemies.some((enemy) =>
    enemy.isAlive &&
    Math.hypot(player.xpos - enemy.xpos, player.ypos - enemy.ypos)
      <= COMBAT_START_RANGE
  );

  // An out-of-range swing has no effect and won't start combat by itself.
  if (!combatActive && !hit && !enemyIsNearby) {
    return false;
  }

  combatActive = true;
  playerTurn = false;
  enemyActionPending = true;

  // Give one enemy a turn after a brief pause.
  setTimeout(() => {
    if (gameState !== "game") {
      enemyActionPending = false;
      return;
    }

    combatController.enemyAttack(player, enemies, arrows);

    if (arrows.length > 0) {
      enemyTurnHasLaunchedProjectiles = true;
    } else {
      finishEnemyTurn();
    }
  }, ENEMY_TURN_DELAY);

  return false;
}