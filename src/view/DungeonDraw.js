const TILE_SIZE = 16;
const TILE_OVERDRAW = 1;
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
    // These three sprites all face north. drawWalls rotates the selected one
    // for joints on the east, south, and west sides.
    "tunnel-join": [
        { sx: 0, sy: 80 },
        { sx: 16, sy: 80 },
        { sx: 32, sy: 80 }
    ],
    interior: [{ sx: 144, sy: 96 }]
};
const tileSelectionCache = new WeakMap();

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
    }

    draw(dungeon, geometry, player, playerView, walls, enemies, enemyView, arrows = []) {
        if (!dungeon || !Array.isArray(dungeon.rooms) || dungeon.rooms.length < 2 ||
            !Array.isArray(enemies) || !enemyView || !Array.isArray(dungeon.connections) ||
            !geometry || !geometry.positions || !Array.isArray(geometry.tunnels) ||
            geometry.tunnels.length !== dungeon.connections.length ||
            !Number.isFinite(geometry.width) || geometry.width <= 0 ||
            !Number.isFinite(geometry.height) || geometry.height <= 0 ||
            !player || !playerView || !Array.isArray(enemies) || !enemyView ||
            !Array.isArray(walls) || !Array.isArray(arrows)) {
            throw new RangeError("The dungeon view requires rooms, connections, positioned tunnels, valid dimensions, a player, and walls");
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
        const targetX = roomCenterX + (player.xpos - roomCenterX) * 0.1;
        const targetY = roomCenterY + (player.ypos - roomCenterY) * 0.1;
        if (this.cameraX === null || this.cameraY === null) {
            this.cameraX = targetX;
            this.cameraY = targetY;
        } else {
            this.cameraX += (targetX - this.cameraX) * 0.08;
            this.cameraY += (targetY - this.cameraY) * 0.08;
        }

        const zoom = 2;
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
        
        this.drawWalls(walls);
        for (const enemy of enemies) {
            enemyView.draw(enemy);
        }
        for (const arrow of arrows) {
            enemyView.drawArrow(arrow);
        }
        playerView.draw(player);
        pop();

        this.drawMinimap(dungeon, geometry, cameraRoom);
    }

    drawMinimap(dungeon, geometry, cameraRoom) {
        const margin = 12;
        const panelWidth = Math.max(1, Math.min(240, width - margin * 2));
        const panelHeight = Math.max(1, Math.min(180, height - margin * 2));
        const padding = 8;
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
        noStroke();
        fill(17, 23, 34, 220);
        rect(panelX, panelY, panelWidth, panelHeight, 8);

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

        const playerRoomPosition = geometry.positions[cameraRoom.id];
        fill(0, 100, 255);
        circle(
            mapX + (playerRoomPosition.x + cameraRoom.width / 2) * mapScale,
            mapY + (playerRoomPosition.y + cameraRoom.height / 2) * mapScale,
            7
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
    for (let tileY = 0; tileY < areaHeight; tileY += cellSize) {
        for (let tileX = 0; tileX < areaWidth; tileX += cellSize) {
            const drawWidth = Math.min(cellSize, areaWidth - tileX);
            const drawHeight = Math.min(cellSize, areaHeight - tileY);
            const floorTile = chooseTile(FLOOR_TILES, x + tileX, y + tileY);
            image(
                dungeonTileset,
                x + tileX, y + tileY,
                drawWidth + TILE_OVERDRAW,
                drawHeight + TILE_OVERDRAW,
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

        room.barrelSpawnPoints.forEach((point) =>
            this.drawMarker(point, position.x, position.y, "barrel", zoom)
        );
        room.enemySpawnPoints.forEach((point) =>
            this.drawMarker(point, position.x, position.y, "enemy", zoom)
        );
        room.specialSpawnPoints.forEach((point) =>
            this.drawMarker(point, position.x, position.y, "special", zoom)
        );
        if (room.chestSpawnPoint) {
            this.drawMarker(room.chestSpawnPoint, position.x, position.y, "chest", zoom);
        }
        if (room.minibossSpawnPoint) {
            const size = room.gridCellSize / 1.5;
            const interiorTile = chooseTile(
                WALL_TILES.interior,
                position.x + room.minibossSpawnPoint.x,
                position.y + room.minibossSpawnPoint.y
            );
            image(
                dungeonTileset,
                position.x + room.minibossSpawnPoint.x - size / 2,
                position.y + room.minibossSpawnPoint.y - size / 2,
                size, size,
                interiorTile.sx, interiorTile.sy, TILE_SIZE, TILE_SIZE
            );
        }
    }

    drawWalls(walls) {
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
            const jointMatch = /^tunnel-join-(top-left|top-right|bottom-left|bottom-right|left-top|left-bottom|right-top|right-bottom)$/.exec(wall.spriteSide);
            const jointTransform = jointMatch ? {
                // Both endpoints of a north-facing opening use normal top
                // wall sprites; the sheet joint is not used there.
                "top-right": { side: "top", flipX: false },
                "top-left": { side: "top", flipX: false },
                // The south-facing endpoints use the opposite horizontal
                // orientation from the previous mapping.
                "bottom-right": { side: "tunnel-join", flipX: false },
                "bottom-left": { side: "tunnel-join", flipX: true },
                // The upper end of a vertical opening is a normal top wall;
                // its lower end uses the horizontally flipped joint.
                "left-top": { side: "top", flipX: false },
                "left-bottom": { side: "tunnel-join", flipX: true },
                "right-top": { side: "top", flipX: false },
                "right-bottom": { side: "tunnel-join", flipX: false }
            }[jointMatch[1]] : null;
            const side = {
                north: "top",
                south: "bottom",
                west: "left",
                east: "right",
                "tunnel-top": "top",
                "tunnel-bottom": "bottom",
                "tunnel-left": "left",
                "tunnel-right": "right"
            }[wall.spriteSide] || wall.spriteSide;
            const tile = chooseTile(
                jointTransform ? WALL_TILES[jointTransform.side] : WALL_TILES[side] || WALL_TILES.interior,
                wall.xpos,
                wall.ypos
            );
            if (!jointTransform) {
                image(
                    dungeonTileset,
                    wall.xpos - WALL_OVERDRAW,
                    wall.ypos - WALL_OVERDRAW,
                    wall.width + WALL_OVERDRAW * 2,
                    wall.height + WALL_OVERDRAW * 2,
                    tile.sx,
                    tile.sy,
                    TILE_SIZE,
                    TILE_SIZE
                );
                continue;
            }

            push();
            translate(wall.xpos + wall.width / 2, wall.ypos + wall.height / 2);
            scale(jointTransform.flipX ? -1 : 1, 1);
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

    drawMarker(point, roomX, roomY, type, zoom) {
        const x = roomX + point.x;
        const y = roomY + point.y;
        const size = Math.max(8, Math.min(16, 12 / zoom));
        noStroke();
        if (type === "barrel") {
            fill(213, 153, 85);
            rect(x - size / 2, y - size / 2, size, size);
        } else {
            const markerColor = type === "enemy"
                ? color(251, 113, 133)
                : type === "special"
                    ? color(255, 221, 0)
                    : color(192, 132, 252);
            fill(markerColor);
            circle(x, y, size);
        }
    }

}
