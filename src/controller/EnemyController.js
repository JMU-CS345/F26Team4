class EnemyController {
    constructor(detectionRange = 100) {
        if (!Number.isFinite(detectionRange) || detectionRange < 0) {
            throw new RangeError("Enemy detection range must be a non-negative number");
        }
        this.detectionRange = detectionRange;
        this.alertedGroups = new Set();
    }

    getAggroAreas(enemies) {
        const areasByGroup = new Map();
        for (const enemy of enemies) {
            if (
                !enemy.isAlive ||
                !Number.isFinite(enemy.xpos) ||
                !Number.isFinite(enemy.ypos)
            ) {
                continue;
            }

            const groupId = enemy.aggroGroupId || enemy;
            if (this.alertedGroups.has(groupId)) continue;

            let area = areasByGroup.get(groupId);
            if (!area) {
                area = {
                    enemy,
                    enemies: [],
                    groupId,
                    x: Number.isFinite(enemy.aggroX) ? enemy.aggroX : enemy.xpos,
                    y: Number.isFinite(enemy.aggroY) ? enemy.aggroY : enemy.ypos,
                    radius: this.detectionRange,
                    gridSize: DungeonRooms.gridCellSize
                };
                areasByGroup.set(groupId, area);
            }
            area.enemies.push(enemy);
        }
        return [...areasByGroup.values()];
    }

    isWithinAggroArea(area, x, y) {
        const cellX = Math.floor(x / area.gridSize);
        const cellY = Math.floor(y / area.gridSize);
        const cellCenterX = (cellX + 0.5) * area.gridSize;
        const cellCenterY = (cellY + 0.5) * area.gridSize;
        return Math.hypot(cellCenterX - area.x, cellCenterY - area.y) <=
            area.radius;
    }

    getFormationTargets(enemies, player, facing, level) {
        const members = enemies.filter((enemy) => enemy.isAlive);
        if (members.length === 0) return [];

        const directions = {
            up: { x: 0, y: -1 },
            right: { x: 1, y: 0 },
            down: { x: 0, y: 1 },
            left: { x: -1, y: 0 }
        };
        const forward = directions[facing] || directions.down;
        const side = { x: -forward.y, y: forward.x };
        const normalize = (direction) => {
            const length = Math.hypot(direction.x, direction.y);
            return { x: direction.x / length, y: direction.y / length };
        };
        const orientations = [
            forward,
            normalize({ x: forward.x + side.x, y: forward.y + side.y }),
            normalize({ x: forward.x - side.x, y: forward.y - side.y }),
            side,
            { x: -side.x, y: -side.y },
            normalize({ x: -forward.x + side.x, y: -forward.y + side.y }),
            normalize({ x: -forward.x - side.x, y: -forward.y - side.y }),
            { x: -forward.x, y: -forward.y }
        ];
        const uniqueOrientations = orientations.filter((direction, index) =>
            orientations.findIndex((other) =>
                other.x === direction.x && other.y === direction.y
            ) === index
        );
        const largestRadius = Math.max(...members.map((enemy) => enemy.radius));
        const playerRadius = player.radius;
        const minimumFrontDistance =
            playerRadius + largestRadius + 8;
        const frontDistances = [
            minimumFrontDistance + 2,
            minimumFrontDistance + 10,
            minimumFrontDistance + 20,
            minimumFrontDistance + 35
        ];
        const spacings = [
            largestRadius * 2 + 12,
            largestRadius * 2 + 6,
            largestRadius * 2 + 4
        ];

        for (const direction of uniqueOrientations) {
            const side = { x: -direction.y, y: direction.x };
            const orderedMembers = members.slice().sort((a, b) =>
                (a.xpos - player.xpos) * side.x +
                (a.ypos - player.ypos) * side.y -
                (b.xpos - player.xpos) * side.x -
                (b.ypos - player.ypos) * side.y
            );
            const isValidFormation = (targets) =>
                targets.every((target) =>
                    level.canOccupyCircle(
                        target.x,
                        target.y,
                        target.enemy.radius,
                        target.enemy
                    ) &&
                    level.hasLineOfSight(
                        player.xpos,
                        player.ypos,
                        target.x,
                        target.y
                    ) &&
                    (target.x - player.xpos) * forward.x +
                        (target.y - player.ypos) * forward.y > 0 &&
                    Math.hypot(
                        target.x - player.xpos,
                        target.y - player.ypos
                    ) >= playerRadius + target.enemy.radius + 8
                ) &&
                targets.every((target, index) =>
                    targets.slice(index + 1).every((other) =>
                        Math.hypot(
                            target.x - other.x,
                            target.y - other.y
                        ) >= target.enemy.radius + other.enemy.radius + 4
                    )
                );

            for (const spacing of spacings) {
                for (const frontDistance of frontDistances) {
                    const targets = orderedMembers.map((enemy, index) => {
                        const lateralOffset =
                            (index - (orderedMembers.length - 1) / 2) * spacing;
                        return {
                            enemy,
                            x: player.xpos + direction.x * frontDistance +
                                side.x * lateralOffset,
                            y: player.ypos + direction.y * frontDistance +
                                side.y * lateralOffset
                        };
                    });
                    if (isValidFormation(targets)) return targets;
                }
            }

            for (const spacing of spacings) {
                for (const frontDistance of frontDistances) {
                    const targets = orderedMembers.map((enemy, index) => {
                        const lateralOffset =
                            (index % 2 === 0 ? -0.5 : 0.5) * spacing;
                        const rowOffset = Math.floor(index / 2) * spacing;
                        return {
                            enemy,
                            x: player.xpos +
                                direction.x * (frontDistance + rowOffset) +
                                side.x * lateralOffset,
                            y: player.ypos +
                                direction.y * (frontDistance + rowOffset) +
                                side.y * lateralOffset
                        };
                    });
                    if (isValidFormation(targets)) return targets;
                }
            }
        }

        return members.map((enemy) => ({
            enemy,
            x: enemy.xpos,
            y: enemy.ypos
        }));
    }

    update(enemies, player, level = null) {
        const areas = this.getAggroAreas(enemies);
        const triggeredArea = areas
            .filter((area) =>
                this.isWithinAggroArea(area, player.xpos, player.ypos) &&
                (!level || level.hasLineOfSight(
                    area.x,
                    area.y,
                    player.xpos,
                    player.ypos
                ))
            )
            .sort((a, b) =>
                Math.hypot(player.xpos - a.x, player.ypos - a.y) -
                Math.hypot(player.xpos - b.x, player.ypos - b.y)
            )[0];

        if (!triggeredArea) return null;

        this.alertedGroups.add(triggeredArea.groupId);
        const triggeredEnemy = triggeredArea.enemies
            .slice()
            .sort((a, b) =>
                Math.hypot(player.xpos - a.xpos, player.ypos - a.ypos) -
                Math.hypot(player.xpos - b.xpos, player.ypos - b.ypos)
            )[0];
        return {
            ...triggeredArea,
            enemy: triggeredEnemy,
            targetX: player.xpos,
            targetY: player.ypos
        };
    }
}
