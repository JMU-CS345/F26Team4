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
    ), { spriteSide: wall.spriteSide || "interior" }));
  });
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
  dungeonGeometry = { positions, tunnels, visibleWalls, width, height };
  level = new Level(width, height, worldWalls);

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
    EnemiesClass.EVILMAGE,
    EnemiesClass.GHOST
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
    });
  });

  for (const enemy of enemies) {
    enemy.speed = 0.5;
  }

  seedInput.value(String(dungeonLayout.seed));
  seedInput.show();

}


function drawDungeon() {
  playerController.update(level);
  updateEnemies();
  background(37, 19, 26);
  dungeonView.draw(dungeonLayout, dungeonGeometry, player, playerView, dungeonGeometry.visibleWalls, enemies, enemyView);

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
  const detectionRange = 100;

  for (const enemy of enemies) {
    const dx = player.xpos - enemy.xpos;
    const dy = player.ypos - enemy.ypos;
    const distance = Math.hypot(dx, dy);
    const stopDistance = enemy.radius + player.radius + 2;

    if (distance < detectionRange && distance > stopDistance) {
      enemy.move(dx, dy, level);
    }
  }
}


/*for (const wall of level.walls) {
  wallView.draw(wall);
}*/

function keyPressed(event) {
  if (gameState !== "game") {
    return true;
  }

  const pressedKey = event ? event.key : key;
  if (pressedKey !== " " && keyCode !== 32) {
    return true;
  }

  // Ignore keyboard repeat so holding Space doesn't trigger repeated attacks.
  if (event && event.repeat) {
    return false;
  }

  combatController.playerAttack(player, enemies);
  setTimeout(() => {
    if (gameState === "game") {
      combatController.enemiesAttack(player, enemies);
    }
  }, 200);
  // Prevent Space from scrolling the page.
  return false;
}

