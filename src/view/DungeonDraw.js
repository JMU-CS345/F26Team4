const TILE_SIZE = 16;
const WALL_OVERDRAW = 1;
const FLOOR_TILES = [
    { sx: 96, sy: 0 },
    { sx: 112, sy: 0 },
    { sx: 128, sy: 0 },
    { sx: 144, sy: 0 },
    { sx: 96, sy: 16 },
    { sx: 112, sy: 16 },
    { sx: 128, sy: 16 },
    { sx: 144, sy: 16 },
    { sx: 96, sy: 32 },
    { sx: 112, sy: 32 },
    { sx: 128, sy: 32 },
    { sx: 144, sy: 32 }
];
const WALL_TILES = {
    "top-left":     { sx: 0, sy: 0 },
    "top-right":    { sx: 80, sy: 0 },
    "bottom-left":  { sx: 0, sy: 64 },
    "bottom-right": { sx: 80, sy: 64 },
    top:            [
        { sx: 16, sy: 0 }, { sx: 32, sy: 0 },
        { sx: 48, sy: 0 }
    ],
    bottom:         [
        { sx: 16, sy: 64 }, { sx: 32, sy: 64 },
        { sx: 48, sy: 64 }
    ],
    left:           [
        { sx: 0, sy: 16 }, { sx: 0, sy: 32 }, { sx: 0, sy: 48 }
    ],
    right:          [
        { sx: 80, sy: 16 }, { sx: 80, sy: 32 }, { sx: 80, sy: 48 }
    ],

    "tunnel-join": [
        { sx: 0, sy: 80 },
        { sx: 16, sy: 80 },
        { sx: 32, sy: 80 }
    ],
    interior: [{ sx: 48, sy: 80 }]
};

const WALL_CASE_TILES = {
    none:                 { sx: 128, sy: 112 },
    top:                  { sx: 16, sy: 64 },
    right:                { sx: 0, sy: 0 },
    bottom:               { sx: 16, sy: 0 },
    left:                 { sx: 80, sy: 0 },
    "top-right":          { sx: 160, sy: 16, flipX: true },
    "top-left":           { sx: 160, sy: 16 },
    "right-bottom":       { sx: 16, sy: 0 },
    "right-left":         { sx: 160, sy: 0 },
    "bottom-left":        { sx: 16, sy: 0, flipX: true },
    "top-right-left":     { sx: 192, sy: 0 },
    "right-bottom-left":  { sx: 16, sy: 0, },
    "diagonal-top-left":     { sx: 0, sy: 64, flipX: true },
    "diagonal-top-right":    { sx: 0, sy: 64 },
    "diagonal-bottom-right": { sx: 0, sy: 0 },
    "diagonal-bottom-left":  { sx: 0, sy: 0, flipX: true },
    "diagonal-both-top": { sx: 160, sy: 80 },
    "diagonal-both-bottom": { sx: 176, sy: 0 },
    "diagonal-tl-br": { sx: 160, sy: 96 },
    "diagonal-tr-bl": { sx: 160, sy: 96, flipX: true },
    "diagonal-all": { sx: 128, sy: 112 },
};
const tileSelectionCache = new WeakMap();

function drawEnemyAggroAreas(areas, dungeon, geometry, level) {
    push();
    rectMode(CORNER);
    for (const area of areas) {
        const firstCellX = Math.floor((area.x - area.radius) / area.gridSize);
        const lastCellX = Math.floor((area.x + area.radius) / area.gridSize);
        const firstCellY = Math.floor((area.y - area.radius) / area.gridSize);
        const lastCellY = Math.floor((area.y + area.radius) / area.gridSize);
        const cells = [];
        const inside = new Set();

        for (let cellY = firstCellY; cellY <= lastCellY; cellY += 1) {
            for (let cellX = firstCellX; cellX <= lastCellX; cellX += 1) {
                const centerX = (cellX + 0.5) * area.gridSize;
                const centerY = (cellY + 0.5) * area.gridSize;
                if (Math.hypot(centerX - area.x, centerY - area.y) > area.radius) {
                    continue;
                }
                const inRoom = dungeon.rooms.some((room) => {
                    const position = geometry.positions[room.id];
                    return centerX >= position.x &&
                        centerX < position.x + room.width &&
                        centerY >= position.y &&
                        centerY < position.y + room.height;
                });
                const inTunnel = geometry.tunnels.some((tunnel) =>
                    centerX >= tunnel.x &&
                    centerX < tunnel.x + tunnel.width &&
                    centerY >= tunnel.y &&
                    centerY < tunnel.y + tunnel.height
                );
                if (!inRoom && !inTunnel) continue;
                if (level && !level.hasLineOfSight(
                    area.x,
                    area.y,
                    centerX,
                    centerY
                )) {
                    continue;
                }

                cells.push({ x: cellX, y: cellY });
                inside.add(`${cellX},${cellY}`);
            }
        }

        noStroke();
        fill(255, 65, 75, 52);
        for (const cell of cells) {
            rect(
                cell.x * area.gridSize,
                cell.y * area.gridSize,
                area.gridSize,
                area.gridSize
            );
        }

        stroke(255, 100, 110, 145);
        strokeWeight(2);
        drawingContext.setLineDash([10, 3]);
        drawingContext.lineDashOffset = -millis() / 300;
        drawingContext.lineCap = "butt";
        drawingContext.lineJoin = "miter";
        const cellSize = area.gridSize;
        for (const cell of cells) {
            const x = cell.x * cellSize;
            const y = cell.y * cellSize;
            if (!inside.has(`${cell.x - 1},${cell.y}`)) {
                line(x, y + cellSize, x, y);
            }
            if (!inside.has(`${cell.x + 1},${cell.y}`)) {
                line(x + cellSize, y, x + cellSize, y + cellSize);
            }
            if (!inside.has(`${cell.x},${cell.y - 1}`)) {
                line(x, y, x + cellSize, y);
            }
            if (!inside.has(`${cell.x},${cell.y + 1}`)) {
                line(x + cellSize, y + cellSize, x, y + cellSize);
            }
        }
    }
    pop();
}

function tileCoordinateHash(tileX, tileY) {
    let hash = Math.imul(tileX ^ 0x9e3779b9, 0x45d9f3b);
    hash = Math.imul((hash ^ (hash >>> 16)) ^ tileY, 0x45d9f3b);
    return (hash ^ (hash >>> 16)) >>> 0;
}

function chooseTile(tiles, x, y) {
    if (!Array.isArray(tiles) || tiles.length < 2) {
        return Array.isArray(tiles) ? tiles[0] : tiles;
    }
    const tileX = Math.floor(x / DungeonRooms.gridCellSize);
    const tileY = Math.floor(y / DungeonRooms.gridCellSize);
    let selections = tileSelectionCache.get(tiles);
    if (!selections) {
        selections = new Map();
        tileSelectionCache.set(tiles, selections);
    }
    const key = `${tileX},${tileY}`;
    if (selections.has(key)) {
        return tiles[selections.get(key)];
    }

    const hash = tileCoordinateHash(tileX, tileY);
    const leftVariant = selections.get(`${tileX - 1},${tileY}`);
    const upperVariant = selections.get(`${tileX},${tileY - 1}`);
    for (let offset = 0; offset < tiles.length; offset += 1) {
        const variant = (hash + offset) % tiles.length;
        if (variant !== leftVariant && variant !== upperVariant) {
            selections.set(key, variant);
            return tiles[variant];
        }
    }
    const fallbackVariant = hash % tiles.length;
    selections.set(key, fallbackVariant);
    return tiles[fallbackVariant];
}

class DungeonView {
    constructor() {
        this.currentRoomId = null;
        this.cameraX = null;
        this.cameraY = null;
        this.exploredRoomIds = new Set();
        this.traversedConnections = new Set();
        this.wallShapeWalls = null;
        this.wallShapeGeometry = null;
    }

    draw(dungeon, geometry, player, playerView, walls, enemies, enemyView, nearbyInteractable = null, specialRoomChoice = null, statChangePopups = [], shopMenu = null, aggroAreas = [], level = null, scrollMenu = null) {
        if (!dungeon || !Array.isArray(dungeon.rooms) || dungeon.rooms.length < 2 ||
            !Array.isArray(enemies) || !enemyView || !Array.isArray(dungeon.connections) ||
            !geometry || !geometry.positions || !Array.isArray(geometry.tunnels) ||
            geometry.tunnels.length !== dungeon.connections.length ||
            !Number.isFinite(geometry.width) || geometry.width <= 0 ||
            !Number.isFinite(geometry.height) || geometry.height <= 0 ||
            !player || !playerView || !Array.isArray(enemies) || !enemyView ||
            !Array.isArray(walls)) {
            throw new RangeError("The dungeon view requires rooms, connections, positioned tunnels, valid dimensions, a player, and walls");
        }

        if (this.wallShapeWalls !== walls || this.wallShapeGeometry !== geometry) {
            this.assignWallShapes(walls, dungeon, geometry);
            this.wallShapeWalls = walls;
            this.wallShapeGeometry = geometry;
        }

        for (const room of dungeon.rooms) {
            if (!geometry.positions[room.id]) {
                throw new RangeError(`Dungeon room ${room.id} has no world position`);
            }
        }

        const enteredRoom = this.findPlayerRoom(dungeon, geometry, player);
        if (enteredRoom) {
            if (this.currentRoomId && this.currentRoomId !== enteredRoom.id) {
                const traversedConnection = dungeon.connections.find((connection) =>
                    connection.fromRoomId === this.currentRoomId &&
                        connection.toRoomId === enteredRoom.id ||
                    connection.fromRoomId === enteredRoom.id &&
                        connection.toRoomId === this.currentRoomId
                );
                if (traversedConnection) {
                    this.traversedConnections.add(traversedConnection);
                }
            }
            this.currentRoomId = enteredRoom.id;
            this.exploredRoomIds.add(enteredRoom.id);
        }
        const cameraRoom = dungeon.rooms.find((room) => room.id === this.currentRoomId) ||
            dungeon.rooms[0];
        const roomPosition = geometry.positions[cameraRoom.id];
        const roomCenterX = roomPosition.x + cameraRoom.width / 2;
        const roomCenterY = roomPosition.y + cameraRoom.height / 2;
        const zoom = 1.25 * width / UI_REFERENCE_WIDTH;
        const aspectRatio = width / height;
        const verticalFollowScale = 2.5;
        const combatEnemies = combatActive
            ? activeCombatEnemies.filter((enemy) => enemy.isAlive)
            : [];
        let targetX;
        let targetY;
        if (combatEnemies.length > 0) {
            const combatants = [player, ...combatEnemies];
            const minX = Math.min(...combatants.map((combatant) => combatant.xpos));
            const maxX = Math.max(...combatants.map((combatant) => combatant.xpos));
            const minY = Math.min(...combatants.map((combatant) => combatant.ypos));
            const maxY = Math.max(...combatants.map((combatant) => combatant.ypos));
            targetX = (minX + maxX) / 2;
            targetY = (minY + maxY) / 2;
        } else {
            targetX = roomCenterX + (player.xpos - roomCenterX) * 0.1;
            targetY = roomCenterY +
                (player.ypos - roomCenterY) * 0.1 * verticalFollowScale +
                (player.combatCameraOffsetY || 0);
        }
        if (this.cameraX === null || this.cameraY === null) {
            this.cameraX = targetX;
            this.cameraY = targetY;
        } else {
            this.cameraX += (targetX - this.cameraX) * 0.08;
            this.cameraY += (targetY - this.cameraY) * 0.08;
        }

        push();
        translate(width / 2, height / 2);
        scale(zoom);
        translate(-this.cameraX, -this.cameraY);
        for (const tunnel of geometry.tunnels) {
            this.drawTunnel(tunnel);
        }
        for (const room of dungeon.rooms) {
            this.drawRoom(room, geometry.positions[room.id], zoom);
        }
        drawEnemyAggroAreas(aggroAreas, dungeon, geometry, level);
        playerView.drawShadow(player);
        for (const enemy of enemies) {
            enemyView.drawShadow(enemy);
        }
        for (const barrel of geometry.barrels || []) {
            this.drawBarrel(barrel, "lower");
        }
        for (const enemy of enemies) {
            enemyView.draw(
                enemy,
                enemy === selectedCombatTarget || enemy === hoveredCombatTarget
            );
        }
        if (playerMagicProjectile) {
            enemyView.drawPlayerMagicProjectile(
                playerMagicProjectile,
                player.mageClass
            );
        }
        if (fireBlastAnimation) {
            if (fireBlastAnimation.phase === "projectile") {
                enemyView.drawPlayerMagicProjectile(
                    fireBlastAnimation,
                    player.mageClass,
                    1.5
                );
            } else {
                enemyView.drawFireBlast(fireBlastAnimation);
            }
        }
        if (mindSpellAnimation) {
            enemyView.drawMindSpell(mindSpellAnimation);
        }
        this.drawWalls(walls, true);
        playerView.draw(
            player,
            playerController.isMoving,
            playerController.facing,
            playerController.isAttacking,
            playerController.attackStartTime,
            "lower"
        );
        this.drawWalls(walls);
        for (const door of geometry.shopDoors || []) {
            this.drawDoor(door);
        }
        for (const shop of geometry.shops || []) {
            this.drawShop(shop);
        }
        for (const barrel of geometry.barrels || []) {
            this.drawBarrel(barrel, "upper");
        }
        for (const barrel of geometry.barrels || []) {
            if (barrel.drop) {
                this.drawDroppedItem(barrel.drop);
            }
        }
        for (const chest of geometry.chests || []) {
            this.drawChest(chest);
        }
        for (const object of geometry.specialRoomObjects || []) {
            if (object instanceof Fountain) {
                this.drawFountain(object, "lower");
            } else if (object instanceof Altar) {
                this.drawAltar(object, "lower");
            }
        }
        playerView.draw(
            player,
            playerController.isMoving,
            playerController.facing,
            playerController.isAttacking,
            playerController.attackStartTime,
            "upper"
        );
        for (const drop of geometry.drops || []) {
            this.drawDroppedItem(
                drop,
                this.isWithinInteractionRange(drop, player)
            );
        }
        for (const object of geometry.specialRoomObjects || []) {
            if (object instanceof Fountain) {
                this.drawFountain(object, "upper");
            } else if (object instanceof Altar) {
                this.drawAltar(object, "upper");
            }
        }
        this.drawSideWalls(walls);
        if (combatActive) {
            for (const enemy of enemies) {
                enemyView.drawHealthBar(enemy);
            }
        }
        for (const cobweb of geometry.cobwebs || []) {
            this.drawCobweb(cobweb);
        }
        for (const torch of geometry.torches || []) {
            this.drawTorch(torch);
        }
        if (nearbyInteractable) {
            if (specialRoomChoice) {
                this.drawSpecialRoomChoices(specialRoomChoice);
            } else if (!scrollMenu) {
                this.drawInteractionPrompt(nearbyInteractable, player);
            }
        }
        this.drawStatChangePopups(player, playerView, statChangePopups);

        pop();

        this.drawMinimap(dungeon, geometry, cameraRoom);
        if (shopMenu) {
            this.drawShopMenu(shopMenu, player);
        }
        if (scrollMenu) {
            this.drawScrollLearnMenu(scrollMenu, player);
        }
    }

    drawMinimap(dungeon, geometry, cameraRoom) {
        const uiScale = getUIScale();
        const margin = 4 * uiScale;
        const panelWidth = Math.max(1, Math.min(240 * uiScale, width - margin * 2));
        const panelHeight = Math.max(1, Math.min(180 * uiScale, height - margin * 2));
        const padding = 8 * uiScale;
        const mapScale = Math.min(
            (panelWidth - padding * 2) / geometry.width,
            (panelHeight - padding * 2) / geometry.height
        );
        const mapWidth = geometry.width * mapScale;
        const mapHeight = geometry.height * mapScale;
        const panelX = width - panelWidth - margin;
        const panelY = margin;
        const mapX = panelX + (panelWidth - mapWidth) / 2;
        const mapY = panelY + (panelHeight - mapHeight) / 2;

        push();
        strokeWeight(2 * uiScale);
        stroke(120, 96, 148);
        fill(22, 15, 28, 238);
        rect(panelX, panelY, panelWidth, panelHeight);
        noFill();
        stroke(167, 181, 202, 70);
        strokeWeight(uiScale);
        rect(
            panelX + 3 * uiScale,
            panelY + 3 * uiScale,
            panelWidth - 6 * uiScale,
            panelHeight - 6 * uiScale
        );

        noStroke();
        fill(167, 181, 202);
        for (let index = 0; index < dungeon.connections.length; index += 1) {
            const connection = dungeon.connections[index];
            const fromExplored = this.exploredRoomIds.has(connection.fromRoomId);
            const toExplored = this.exploredRoomIds.has(connection.toRoomId);
            const traversed = this.traversedConnections.has(connection);
            if (!fromExplored && !toExplored && !traversed) {
                continue;
            }
            const tunnel = geometry.tunnels[index];
            const fromRoom = dungeon.rooms.find((room) => room.id === connection.fromRoomId);
            const toRoom = dungeon.rooms.find((room) => room.id === connection.toRoomId);

            const horizontal = tunnel.width >= tunnel.height;
            const fromPosition = geometry.positions[fromRoom.id];
            const toPosition = geometry.positions[toRoom.id];
            const fromCoordinate = horizontal
                ? fromPosition.x + fromRoom.width / 2
                : fromPosition.y + fromRoom.height / 2;
            const toCoordinate = horizontal
                ? toPosition.x + toRoom.width / 2
                : toPosition.y + toRoom.height / 2;
            const fullyRevealed = traversed || fromExplored && toExplored;
            const revealStart = fromExplored
                ? fromCoordinate <= toCoordinate
                : toCoordinate <= fromCoordinate;
            const tunnelX = tunnel.x + (
                !fullyRevealed && horizontal && !revealStart ? tunnel.width / 2 : 0
            );
            const tunnelY = tunnel.y + (
                !fullyRevealed && !horizontal && !revealStart ? tunnel.height / 2 : 0
            );
            const tunnelWidth = fullyRevealed
                ? tunnel.width
                : horizontal ? tunnel.width / 2 : tunnel.width;
            const tunnelHeight = fullyRevealed
                ? tunnel.height
                : horizontal ? tunnel.height : tunnel.height / 2;
            rect(
                mapX + tunnelX * mapScale,
                mapY + tunnelY * mapScale,
                Math.max(2, tunnelWidth * mapScale),
                Math.max(2, tunnelHeight * mapScale)
            );
        }

        fill(167, 181, 202);
        for (const room of dungeon.rooms) {
            if (!this.exploredRoomIds.has(room.id)) {
                continue;
            }
            const position = geometry.positions[room.id];
            rect(
                mapX + position.x * mapScale,
                mapY + position.y * mapScale,
                Math.max(1, room.width * mapScale),
                Math.max(1, room.height * mapScale)
            );
        }

        const roomIconSize = 14 * uiScale;
        for (const room of dungeon.rooms) {
            if (!this.exploredRoomIds.has(room.id)) {
                continue;
            }
            const position = geometry.positions[room.id];
            const iconX = mapX + (position.x + room.width / 2) * mapScale;
            const iconY = mapY + (position.y + room.height / 2) * mapScale;
            if (room.type === "miniboss" || room.minibossSpawnPoint) {
                imageMode(CENTER);
                image(bossIcon, iconX, iconY, roomIconSize, roomIconSize);
            } else if (room.type === "special") {
                textAlign(CENTER, CENTER);
                textSize(10 * uiScale);
                stroke(17, 23, 34);
                strokeWeight(2 * uiScale);
                fill(255);
                text("?", iconX, iconY);
            } else if (room.type === "shop") {
                imageMode(CENTER);
                image(
                    dungeonTileset,
                    iconX,
                    iconY,
                    roomIconSize,
                    roomIconSize,
                    96,
                    128,
                    TILE_SIZE,
                    TILE_SIZE
                );
            } else if (room.type === "chest" || room.chestSpawnPoint) {
                imageMode(CENTER);
                const chestSpriteX = room.type === "lockedChest" ? 32 : 0;
                image(
                    dungeonTileset,
                    iconX,
                    iconY,
                    roomIconSize,
                    roomIconSize,
                    chestSpriteX,
                    208,
                    TILE_SIZE,
                    TILE_SIZE
                );
            }
        }

        noStroke();
        const playerRoomPosition = geometry.positions[cameraRoom.id];
        fill(0, 100, 255);
        circle(
            mapX + (playerRoomPosition.x + cameraRoom.width / 2) * mapScale,
            mapY + (playerRoomPosition.y + cameraRoom.height / 2) * mapScale,
            7 * uiScale
        );
        pop();
    }

    findPlayerRoom(dungeon, geometry, player) {
        const room = dungeon.rooms.find((candidate) => {
            const position = geometry.positions[candidate.id];
            return player.xpos >= position.x &&
                player.xpos <= position.x + candidate.width &&
                player.ypos >= position.y &&
                player.ypos <= position.y + candidate.height;
        });
        if (room) {
            return room;
        }

        for (let index = 0; index < dungeon.connections.length; index += 1) {
            const tunnel = geometry.tunnels[index];
            if (player.xpos < tunnel.x || player.xpos > tunnel.x + tunnel.width ||
                player.ypos < tunnel.y || player.ypos > tunnel.y + tunnel.height) {
                continue;
            }

            const connection = dungeon.connections[index];
            const fromRoom = dungeon.rooms.find((candidate) =>
                candidate.id === connection.fromRoomId
            );
            const toRoom = dungeon.rooms.find((candidate) =>
                candidate.id === connection.toRoomId
            );
            if (!fromRoom || !toRoom) {
                throw new RangeError("Dungeon connections must reference existing rooms");
            }

            const distanceToRoom = (candidate) => {
                const position = geometry.positions[candidate.id];
                const dx = Math.max(position.x - player.xpos, 0,
                    player.xpos - position.x - candidate.width);
                const dy = Math.max(position.y - player.ypos, 0,
                    player.ypos - position.y - candidate.height);
                return dx * dx + dy * dy;
            };
            return distanceToRoom(fromRoom) <= distanceToRoom(toRoom)
                ? fromRoom
                : toRoom;
        }

        return null;
    }

    drawFloorArea(x, y, areaWidth, areaHeight) {
    const cellSize = DungeonRooms.gridCellSize;
    imageMode(CORNER);
    for (let tileY = 0; tileY < areaHeight; tileY += cellSize) {
        for (let tileX = 0; tileX < areaWidth; tileX += cellSize) {
            const drawWidth = Math.min(cellSize, areaWidth - tileX);
            const drawHeight = Math.min(cellSize, areaHeight - tileY);
            const floorTile = chooseTile(FLOOR_TILES, x + tileX, y + tileY);
            image(
                dungeonTileset,
                x + tileX, y + tileY,
                drawWidth,
                drawHeight,
                floorTile.sx, floorTile.sy, TILE_SIZE, TILE_SIZE
            );
        }
    }
}

    drawTunnel(tunnel) {
        this.drawFloorArea(tunnel.x, tunnel.y, tunnel.width, tunnel.height);
    }

    drawRoom(room, position, zoom) {
        this.drawFloorArea(position.x, position.y, room.width, room.height);

        if (room.type === "miniboss") {
            const size = room.gridCellSize / 1.5;
            const centerX = position.x + room.width / 2;
            const centerY = position.y + room.height / 2;
            const interiorTile = chooseTile(
                WALL_TILES.interior,
                centerX,
                centerY
            );
            image(
                dungeonTileset,
                centerX - size / 2,
                centerY - size / 2,
                size, size,
                interiorTile.sx, interiorTile.sy, TILE_SIZE, TILE_SIZE
            );
        }
    }

    drawWalls(walls, background = false) {
        walls = walls.filter((wall) => Boolean(wall.background) === background);
        const orderedWalls = [...walls].sort((first, second) => {
            const firstIsTunnelWall = /^tunnel-(top|bottom|left|right)$/.test(first.spriteSide);
            const secondIsTunnelWall = /^tunnel-(top|bottom|left|right)$/.test(second.spriteSide);
            const firstIsJoint = /^tunnel-join-/.test(first.spriteSide);
            const secondIsJoint = /^tunnel-join-/.test(second.spriteSide);
            const firstLayer = firstIsTunnelWall ? 0 : firstIsJoint ? 2 : 1;
            const secondLayer = secondIsTunnelWall ? 0 : secondIsJoint ? 2 : 1;
            return firstLayer - secondLayer;
        });

        for (const wall of orderedWalls) {
            const tile = chooseTile(
                [WALL_CASE_TILES[wall.wallShape] || WALL_CASE_TILES.none],
                wall.xpos,
                wall.ypos
            );
            push();
            translate(wall.xpos + wall.width / 2, wall.ypos + wall.height / 2);
            // The sketch uses angleMode(DEGREES), so sprite metadata is in degrees.
            rotate(tile.rotation || 0);
            scale(
                tile.flipX ? -1 : 1,
                1
            );
            imageMode(CENTER);
            image(
                dungeonTileset,
                0,
                0,
                wall.width + WALL_OVERDRAW * 2,
                wall.height + WALL_OVERDRAW * 2,
                tile.sx,
                tile.sy,
                TILE_SIZE,
                TILE_SIZE
            );
            pop();
        }
    }

    drawSideWalls(walls) {
        // Corner joins stay in the regular wall pass, behind the player's upper half.
        const sideWall = (wall) => /^(left|right|east|west|tunnel-left|tunnel-right)$/.test(wall.spriteSide);
        const selectedWalls = walls.filter(sideWall);
        this.drawWalls(selectedWalls, true);
        this.drawWalls(selectedWalls, false);
    }

    assignWallShapes(walls, dungeon, geometry) {
        const cellSize = DungeonRooms.gridCellSize;
        const wallAt = (x, y) => walls.some((wall) =>
            x >= wall.xpos && x < wall.xpos + wall.width &&
            y >= wall.ypos && y < wall.ypos + wall.height
        );
        const floorAt = (x, y) => {
            if (geometry.tunnels.some((tunnel) =>
                x >= tunnel.x && x < tunnel.x + tunnel.width &&
                y >= tunnel.y && y < tunnel.y + tunnel.height
            )) {
                return true;
            }

            return dungeon.rooms.some((room) => {
                const position = geometry.positions[room.id];
                return x >= position.x && x < position.x + room.width &&
                    y >= position.y && y < position.y + room.height &&
                    !wallAt(x, y);
            });
        };
        const neighbors = [
            [0, -1, "top"], [1, 0, "right"], [0, 1, "bottom"], [-1, 0, "left"]
        ];
        const diagonalNeighbors = [
            [-1, -1, "top-left"], [1, -1, "top-right"],
            [1, 1, "bottom-right"], [-1, 1, "bottom-left"]
        ];

        for (const wall of walls) {
            const centerX = wall.xpos + wall.width / 2;
            const centerY = wall.ypos + wall.height / 2;
            const openSides = neighbors
                .filter(([dx, dy]) => floorAt(
                    centerX + dx * cellSize,
                    centerY + dy * cellSize
                ))
                .map(([, , side]) => side);
            const openDiagonals = openSides.length === 0
                ? diagonalNeighbors.filter(([dx, dy]) =>
                    floorAt(centerX + dx * cellSize, centerY + dy * cellSize)
                )
                : [];
            const diagonalShape = openDiagonals.length === 4
                ? "diagonal-all"
                : openDiagonals.length === 2 &&
                openDiagonals[0][2] === "top-left" &&
                openDiagonals[1][2] === "bottom-right"
                ? "diagonal-tl-br"
                : openDiagonals.length === 2 &&
                    openDiagonals[0][2] === "top-right" &&
                    openDiagonals[1][2] === "bottom-left"
                    ? "diagonal-tr-bl"
                    : openDiagonals.length === 2 &&
                openDiagonals[0][2] === "top-left" &&
                openDiagonals[1][2] === "top-right"
                ? "diagonal-both-top"
                : openDiagonals.length === 2 &&
                    openDiagonals[0][2] === "bottom-right" &&
                    openDiagonals[1][2] === "bottom-left"
                    ? "diagonal-both-bottom"
                    : openDiagonals.length > 0
                        ? `diagonal-${openDiagonals.map(([, , side]) => side).join("-")}`
                        : "none";
            wall.wallShape = openSides.length > 0
                ? openSides.join("-")
                : diagonalShape;
        }
    }

    drawBarrel(barrel, part = "full") {
        const drawSize = barrel.spriteSize * 0.9;
        const sourceHeight = part === "full" ? TILE_SIZE : TILE_SIZE / 2;
        const sourceY = barrel.spriteY + (part === "lower" ? TILE_SIZE / 2 : 0);
        const destinationHeight = part === "full"
            ? drawSize
            : drawSize / 2;
        const destinationY = part === "upper"
            ? -drawSize / 4
            : part === "lower" ? drawSize / 4 : 0;
        push();
        translate(
            barrel.spriteXpos + barrel.spriteSize / 2,
            barrel.spriteYpos + barrel.spriteSize / 2
        );
        scale(barrel.spriteFlipX ? -1 : 1, 1);
        imageMode(CENTER);
        image(
            dungeonTileset,
            0,
            destinationY,
            drawSize,
            destinationHeight,
            barrel.spriteX,
            sourceY,
            TILE_SIZE,
            sourceHeight
        );
        pop();
    }

    drawDroppedItem(drop, showName = false) {
        const bobOffset = drop.getBobOffset
            ? drop.getBobOffset()
            : drop.bobbing
                ? Math.sin(millis() / 250 + drop.bobPhase) * 2.5
                : 0;
        let sourceSheet = dungeonTileset;
        if (drop.spriteSheet === "weapons" &&
            typeof weaponsTileset !== "undefined" && weaponsTileset) {
            sourceSheet = weaponsTileset;
        } else if (drop.spriteSheet === "armor" &&
            typeof armorTileset !== "undefined" && armorTileset) {
            sourceSheet = armorTileset;
        } else if (drop.spriteSheet === "scroll" &&
            typeof scrollTileset !== "undefined" && scrollTileset) {
            sourceSheet = scrollTileset;
        }
        const sourceSize = drop.sourceSize || TILE_SIZE;
        push();
        imageMode(CENTER);
        image(
            sourceSheet,
            drop.xpos + drop.width / 2,
            drop.ypos + drop.height / 2 + bobOffset,
            drop.width,
            drop.height,
            drop.spriteX,
            drop.spriteY,
            sourceSize,
            sourceSize
        );
        if (showName && drop.item && typeof drop.item.getName === "function") {
            const label = drop.item.getName();
            rectMode(CORNER);
            textFont("Press Start 2P");
            textAlign(CENTER, TOP);
            textSize(6);
            const labelWidth = textWidth(label) + 6;
            const labelX = drop.xpos + drop.width / 2;
            const labelY = drop.ypos + drop.height + 2 + bobOffset;
            noStroke();
            fill(22, 15, 28, 210);
            rect(labelX - labelWidth / 2, labelY, labelWidth, 10, 2);
            fill(255);
            text(label, labelX, labelY + 1);
        }
        pop();
    }

    isWithinInteractionRange(object, player) {
        if (!object || !player) {
            return false;
        }
        const range = object.interactionRange || 0;
        const halfWidth = (player.collisionWidth || player.radius * 2) / 2;
        const halfHeight = (player.collisionHeight || player.radius * 2) / 2;
        return player.xpos - halfWidth - range < object.xpos + object.width &&
            player.xpos + halfWidth + range > object.xpos &&
            player.ypos - halfHeight - range < object.ypos + object.height &&
            player.ypos + halfHeight + range > object.ypos;
    }

    drawFountain(fountain, part = "full") {
        const frame = fountain.used
            ? 0
            : Math.floor(millis() / fountain.frameDuration) % fountain.frameCount;
        const sheet = fountain.used ? usedFountainTileset : fountainTileset;
        const sourceY = part === "lower" ? fountain.frameHeight / 2 : 0;
        const destinationY = fountain.spriteYpos + fountain.spriteSize *
            (part === "lower" ? 0.75 : part === "upper" ? 0.25 : 0.5);
        const drawHeight = part === "full" ? fountain.spriteSize : fountain.spriteSize / 2;
        push();
        imageMode(CENTER);
        image(
            sheet,
            fountain.spriteXpos + fountain.spriteSize / 2,
            destinationY,
            fountain.spriteSize,
            drawHeight,
            frame * fountain.frameWidth,
            sourceY,
            fountain.frameWidth,
            part === "full" ? fountain.frameHeight : fountain.frameHeight / 2
        );
        pop();
    }

    drawAltar(altar, part = "full") {
        const frameCount = altar.used ? altar.usedFrameCount : altar.frameCount;
        const frameDuration = altar.used
            ? altar.frameDuration
            : altar.unusedFrameDuration;
        const frame = Math.floor(millis() / frameDuration) % frameCount;
        const sheet = altar.used ? usedAltarTileset : altarTileset;
        const sourceY = part === "lower" ? altar.frameHeight / 2 : 0;
        const destinationY = altar.spriteYpos + altar.spriteSize *
            (part === "lower" ? 0.75 : part === "upper" ? 0.25 : 0.5);
        const drawHeight = part === "full" ? altar.spriteSize : altar.spriteSize / 2;
        push();
        imageMode(CENTER);
        image(
            sheet,
            altar.spriteXpos + altar.spriteSize / 2,
            destinationY,
            altar.spriteSize,
            drawHeight,
            frame * altar.frameWidth,
            sourceY,
            altar.frameWidth,
            part === "full" ? altar.frameHeight : altar.frameHeight / 2
        );
        pop();
    }

    drawChest(chest) {
        push();
        imageMode(CORNER);
        image(
            dungeonTileset,
            chest.spriteXpos,
            chest.spriteYpos,
            chest.spriteSize,
            chest.spriteSize,
            chest.spriteX,
            chest.spriteY,
            TILE_SIZE,
            TILE_SIZE
        );
        pop();
    }

    drawInteractionPrompt(object, player) {
        const position = object.getInteractionPromptPosition
            ? object.getInteractionPromptPosition()
            : { x: object.xpos + object.width / 2, y: object.ypos - 10 };
        push();
        const requiresKey = object instanceof LockedChest ||
            object instanceof LockedDoor;
        const promptWidth = 16;
        const keySize = 28;
        const promptGap = 3;
        const groupWidth = promptWidth + (requiresKey ? promptGap + keySize : 0);
        const promptCenterOffset = requiresKey ? 2 : 0;
        const promptX = position.x - groupWidth / 2 + promptCenterOffset;
        rectMode(CORNER);
        stroke(255);
        strokeWeight(1);
        fill(22, 15, 28, 235);
        rect(promptX, position.y - 8, promptWidth, 16);
        noStroke();
        fill(255);
        textAlign(CENTER, CENTER);
        textSize(6);
        text("E", promptX + promptWidth / 2, position.y + 0.5);
        if (requiresKey) {
            imageMode(CORNER);
            const keyX = promptX + promptWidth + promptGap;
            const keyY = position.y - 14;
            image(dungeonTileset, keyX, keyY, keySize, keySize, 128, 128, 16, 16);
            if ((player?.keys || 0) < 1) {
                noStroke();
                fill(220, 50, 50);
                textAlign(CENTER, CENTER);
                textSize(15);
                text("X", keyX + keySize / 2, keyY + keySize / 2 + 1);
            }
        }
        pop();
    }

    drawSpecialRoomChoices(object) {
        const position = object.getInteractionPromptPosition();
        const choices = object instanceof Altar
            ? ["1  Sacrifice Health", "E  Leave"]
            : ["1  Restore Health", "2  Restore Mana", "E  Leave"];
        const textPadding = 5;
        push();
        textSize(7);
        const panelWidth = Math.max(
            112,
            ...choices.map((choice) => textWidth(choice) + textPadding * 2)
        );
        const panelHeight = choices.length === 3 ? 48 : 34;
        const rowGap = 15;
        const panelX = position.x - panelWidth / 2;
        const panelY = position.y - panelHeight - 2;
        rectMode(CORNER);
        stroke(255);
        strokeWeight(1);
        fill(22, 15, 28, 240);
        rect(panelX, panelY, panelWidth, panelHeight);
        noStroke();
        fill(255);
        textAlign(LEFT, CENTER);
        textSize(7);
        choices.forEach((choice, index) => {
            text(choice, panelX + textPadding, panelY + 9 + index * rowGap);
        });
        pop();
    }

    drawScrollLearnMenu(scrollMenu, player) {
        const moves = scrollMenu?.moves || scrollMenu?.drop?.item?.moves || [];
        if (moves.length === 0) return;
        const uiScale = getUIScale();
        const panelWidth = Math.min(660 * uiScale, width - 32 * uiScale);
        const padding = 16 * uiScale;
        const panelHeight = (82 + moves.length * 64) * uiScale;
        const panelX = (width - panelWidth) / 2;
        const panelY = Math.max(8 * uiScale, (height - panelHeight) / 2);

        push();
        textFont("Press Start 2P");
        rectMode(CORNER);
        stroke(120, 96, 148);
        strokeWeight(2 * uiScale);
        fill(22, 15, 28, 246);
        rect(panelX, panelY, panelWidth, panelHeight);
        noFill();
        stroke(167, 181, 202, 70);
        strokeWeight(uiScale);
        rect(
            panelX + 3 * uiScale,
            panelY + 3 * uiScale,
            panelWidth - 6 * uiScale,
            panelHeight - 6 * uiScale
        );

        noStroke();
        fill(255);
        textAlign(LEFT, TOP);
        textSize(11 * uiScale);
        text("SCROLL OF KNOWLEDGE", panelX + padding, panelY + 12 * uiScale);
        textSize(7 * uiScale);
        fill(167, 181, 202);
        text(
            "Choose one move to learn:",
            panelX + padding,
            panelY + 34 * uiScale
        );

        let rowY = panelY + 54 * uiScale;
        moves.forEach((move, index) => {
            const rowX = panelX + padding;
            const rowWidth = panelWidth - padding * 2;
            noStroke();
            fill(39, 29, 49);
            rect(rowX, rowY, rowWidth, 56 * uiScale);
            stroke(120, 96, 148);
            strokeWeight(uiScale);
            noFill();
            rect(rowX, rowY, rowWidth, 56 * uiScale);
            noStroke();

            const cost = move.category === "spell"
                ? `${typeof combatSpellManaCost === "function"
                    ? combatSpellManaCost(move)
                    : (move.manaCost ?? 0)} Mana`
                : "None";
            const damageParts = typeof combatMoveDamageParts === "function"
                ? combatMoveDamageParts(move)
                : { base: move.damage || 0, extra: 0 };
            const kind = move.category === "spell" ? "SPELL" : "ATTACK";
            const nameColor = typeof getCombatMoveColor === "function"
                ? getCombatMoveColor(move, player.mageClass)
                : [255, 255, 255];

            textAlign(LEFT, TOP);
            textSize(8 * uiScale);
            const title = `${index + 1}  ${move.name}`;
            fill(nameColor[0], nameColor[1], nameColor[2]);
            text(title, rowX + 8 * uiScale, rowY + 7 * uiScale);
            fill(167, 181, 202);
            text(
                `  [${kind}]`,
                rowX + 8 * uiScale + textWidth(title),
                rowY + 7 * uiScale
            );
            fill(255, 226, 130);
            textSize(6.5 * uiScale);
            const damageText = `Cost: ${cost}   Damage: ${damageParts.base}`;
            text(damageText, rowX + 8 * uiScale, rowY + 22 * uiScale);
            if (damageParts.extra > 0) {
                fill(90, 240, 120);
                text(
                    ` +${damageParts.extra}`,
                    rowX + 8 * uiScale + textWidth(damageText),
                    rowY + 22 * uiScale
                );
            }
            if (move.effect) {
                fill(200, 200, 210);
                textSize(6 * uiScale);
                text(
                    move.effect,
                    rowX + 8 * uiScale,
                    rowY + 35 * uiScale,
                    rowWidth - 16 * uiScale,
                    18 * uiScale
                );
            }
            rowY += 64 * uiScale;
        });

        fill(167, 181, 202);
        textAlign(LEFT, TOP);
        textSize(6 * uiScale);
        const optionRange = moves.length === 1 ? "1" : `1-${moves.length}`;
        text(
            `${optionRange}  Learn Move      E / ESC  Leave Scroll`,
            panelX + padding,
            panelY + panelHeight - 22 * uiScale
        );
        pop();
    }

    drawStatChangePopups(player, playerView, popups) {
        const now = millis();
        const activePopups = popups.filter((popup) =>
            now - popup.createdAt < STAT_CHANGE_POPUP_DURATION
        );
        let stackedLineCount = 0;
        const lineHeight = 22;
        const iconSize = 20;

        for (let popupIndex = activePopups.length - 1; popupIndex >= 0; popupIndex -= 1) {
            const popup = activePopups[popupIndex];
            const age = now - popup.createdAt;
            const progress = age / STAT_CHANGE_POPUP_DURATION;
            const alpha = 255 * (1 - progress);
            const rise = progress * 18;

            popup.changes.forEach((change, changeIndex) => {
                const amount = Math.abs(change.amount);
                const sign = change.amount > 0 ? "+" : "-";
                const lineY = player.ypos - playerView.spriteSize / 2 + 4 - rise -
                    (stackedLineCount + changeIndex) * lineHeight;
                let color = [255, 255, 255];
                if (change.stat === "health") {
                    color = change.amount > 0 ? [80, 240, 110] : [255, 75, 75];
                } else if (change.stat === "mana") {
                    color = [80, 175, 255];
                }

                push();
                textSize(10);
                textAlign(LEFT, CENTER);
                stroke(0, 0, 0, alpha);
                strokeWeight(2);
                fill(color[0], color[1], color[2], alpha);

                if (!change.icon) {
                    const label = `${sign}${amount}`;
                    text(label, player.xpos - textWidth(label) / 2, lineY);
                } else {
                    const amountText = `${sign}${amount}`;
                    const amountWidth = textWidth(amountText);
                    const fullWidth = amountWidth + 3 + iconSize;
                    const startX = player.xpos - fullWidth / 2;
                    text(amountText, startX, lineY);
                    noStroke();
                    tint(255, alpha);
                    imageMode(CORNER);
                    image(
                        dungeonTileset,
                        startX + amountWidth + 3,
                        lineY - iconSize / 2,
                        iconSize,
                        iconSize,
                        change.icon.spriteX,
                        change.icon.spriteY,
                        TILE_SIZE,
                        TILE_SIZE
                    );
                    noTint();
                }
                pop();
            });

            stackedLineCount += popup.changes.length;
        }
    }

    drawCobweb(cobweb) {
        const drawSize = cobweb.size * 0.8;
        const drawX = cobweb.flipX
            ? cobweb.x + cobweb.size - drawSize / 2
            : cobweb.x + drawSize / 2;
        const drawY = cobweb.y + drawSize / 2;
        push();
        translate(drawX, drawY);
        scale(cobweb.flipX ? -1 : 1, 1);
        imageMode(CENTER);
        image(
            dungeonTileset,
            0,
            0,
            drawSize,
            drawSize,
            cobweb.sx,
            cobweb.sy,
            TILE_SIZE,
            TILE_SIZE
        );
        pop();
    }

    drawShop(shop) {
        // The keeper normally stands behind the counter, but when the shop
        // faces away from the camera he is drawn over it instead.
        if (shop.keeperInFront) {
            this.drawShopCounter(shop);
            this.drawShopkeeper(shop);
        } else {
            this.drawShopkeeper(shop);
            this.drawShopCounter(shop);
        }
    }

    drawDoor(door) {
        if (door.opened) {
            return;
        }
        push();
        imageMode(CORNER);
        image(
            dungeonTileset,
            door.spriteXpos,
            door.spriteYpos,
            door.spriteWidth,
            door.spriteHeight,
            door.spriteX,
            door.spriteY,
            door.sourceWidth,
            door.sourceHeight
        );
        pop();
    }

    drawShopMenu(shop, player) {
        const offers = shop.offers;
        const uiScale = getUIScale();
        const rowHeight = 26 * uiScale;
        const padding = 16 * uiScale;
        const panelWidth = Math.min(540 * uiScale, width - 32 * uiScale);
        const panelHeight = (44 + offers.length * 26 + 48) * uiScale;
        const panelX = (width - panelWidth) / 2;
        const panelY = Math.max(12 * uiScale, (height - panelHeight) / 2 - 40 * uiScale);
        const gold = player.gold || 0;
        const nameX = panelX + padding + 26 * uiScale;

        push();
        textFont("Press Start 2P");
        rectMode(CORNER);
        stroke(255);
        strokeWeight(uiScale);
        fill(17, 23, 34, 242);
        rect(panelX, panelY, panelWidth, panelHeight, 8 * uiScale);

        noStroke();
        fill(255);
        textAlign(LEFT, TOP);
        textSize(14 * uiScale);
        text("SHOP", panelX + padding, panelY + padding);

        let rowY = panelY + padding + 28 * uiScale;
        offers.forEach((offer, index) => {
            const soldOut = offer.remaining <= 0;
            const affordable = gold >= offer.price;
            noStroke();
            fill(soldOut || !affordable ? 120 : 255);
            textSize(9 * uiScale);
            textAlign(LEFT, TOP);
            text(`${index + 1}`, panelX + padding, rowY);
            text(offer.label, nameX, rowY);
            if (soldOut) {
                stroke(232, 96, 96);
                strokeWeight(3 * uiScale);
                line(nameX, rowY + 5 * uiScale, nameX + textWidth(offer.label), rowY + 5 * uiScale);
                noStroke();
            }
            textAlign(RIGHT, TOP);
            text(`${offer.price}g`, panelX + panelWidth - padding - 60 * uiScale, rowY);
            if (offer.stock > 1) {
                text(
                    `${offer.remaining}/${offer.stock}`,
                    panelX + panelWidth - padding,
                    rowY
                );
            }
            rowY += rowHeight;
        });

        textAlign(LEFT, TOP);
        textSize(10 * uiScale);
        fill(255, 226, 130);
        if (shop.notice && Date.now() < shop.noticeUntil) {
            text(shop.notice, panelX + padding, rowY + 6 * uiScale);
        }
        fill(255);
        textAlign(CENTER, TOP);
        text("E To Leave", panelX + panelWidth / 2, rowY + 24 * uiScale);
        pop();
    }

    drawShopkeeper(shop) {
        const frame = Math.floor(millis() / shop.keeperFrameDuration) %
            shop.keeperFrameCount;
        push();
        translate(shop.keeperX, shop.keeperY);
        scale(shop.keeperFlipX ? -1 : 1, 1);
        imageMode(CENTER);
        image(
            shopkeeperTileset,
            0,
            0,
            shop.keeperSize,
            shop.keeperSize,
            frame * shop.keeperFrameSize,
            shop.keeperRow * shop.keeperFrameSize,
            shop.keeperFrameSize,
            shop.keeperFrameSize
        );
        pop();
    }

    drawShopCounter(shop) {
        push();
        translate(
            shop.spriteXpos + shop.spriteWidth / 2,
            shop.spriteYpos + shop.spriteHeight / 2
        );
        scale(shop.spriteFlipX ? -1 : 1, 1);
        imageMode(CENTER);
        image(
            shopTileset,
            0,
            0,
            shop.spriteWidth,
            shop.spriteHeight,
            shop.spriteX,
            shop.spriteY,
            shop.sourceWidth,
            shop.sourceHeight
        );
        pop();
    }

    drawTorch(torch) {
        const drawSize = torch.size * 0.8;
        const frame = torch.unlit
            ? 0
            : Math.floor((millis() + torch.animationOffset) / 160) % 4;
        const sourceX = torch.unlit ? 0 : 16 + frame * TILE_SIZE;
        const sideOffset = (torch.size - drawSize) / 2;
        const drawX = torch.side
            ? torch.x + (torch.flipX ? sideOffset : -sideOffset)
            : torch.x;
        push();
        translate(drawX, torch.y);
        scale(torch.flipX ? -1 : 1, 1);
        if (!torch.unlit) {
            const pulse = (Math.sin((millis() + torch.animationOffset) / 1400) + 1) / 2;
            const glowX = torch.side ? -drawSize * 0.35 : 0;
            const glowY = -6;
            noStroke();
            fill(255, 76, 24, 4 + pulse * 3);
            circle(glowX, glowY, drawSize * (1.9 + pulse * 0.45));
            fill(255, 112, 38, 7 + pulse * 4);
            circle(glowX, glowY, drawSize * (1.3 + pulse * 0.3));
            fill(255, 168, 70, 11 + pulse * 6);
            circle(glowX, glowY, drawSize * (0.8 + pulse * 0.18));
        }
        imageMode(CENTER);
        image(
            dungeonTileset,
            0,
            0,
            drawSize,
            drawSize,
            sourceX,
            torch.side ? 192 : 176,
            TILE_SIZE,
            TILE_SIZE
        );
        pop();
    }
}
