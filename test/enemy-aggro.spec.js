describe("Enemy aggro", function () {
    function enemy(roomId, x, y, isAlive = true) {
        return {
            roomId,
            spawnX: x,
            spawnY: y,
            xpos: x,
            ypos: y,
            isAlive
        };
    }

    it("creates an individual detection area for each live enemy", function () {
        const controller = new EnemyController();
        const first = enemy("room-a", 0, 0);
        const second = enemy("room-a", 100, 0);
        const areas = controller.getAggroAreas([
            first,
            second,
            enemy("room-c", 800, 800, false)
        ]);

        expect(areas.length).toBe(2);
        expect(areas[0].enemy).toBe(first);
        expect(areas[0].enemies).toEqual([first]);
        expect(areas[0].x).toBe(0);
        expect(areas[0].y).toBe(0);
        expect(areas[0].radius).toBe(100);
        expect(areas[0].gridSize).toBe(50);
        expect(areas[1].enemy).toBe(second);
        expect(areas[1].x).toBe(100);
    });

    it("triggers only the enemy whose range contains the player", function () {
        const controller = new EnemyController(100);
        const nearEnemy = enemy("room-a", 10, 20);
        const otherEnemy = enemy("room-a", 310, 20);
        const enemies = [nearEnemy, otherEnemy];
        const player = { xpos: 50, ypos: 20 };
        const aggro = controller.update(enemies, player);

        expect(aggro.enemy).toBe(nearEnemy);
        expect(aggro.enemies).toEqual([nearEnemy]);
        expect(aggro.x).toBe(10);
        expect(aggro.y).toBe(20);
        expect(aggro.radius).toBe(100);
        expect(aggro.gridSize).toBe(50);
        expect(aggro.targetX).toBe(50);
        expect(aggro.targetY).toBe(20);
    });

    it("uses one shared aggro area for a spawn group", function () {
        const controller = new EnemyController(100);
        const first = enemy("room-a", 42, 42);
        const second = enemy("room-a", 58, 58);
        for (const member of [first, second]) {
            member.aggroGroupId = "room-a:spawn-1";
            member.aggroX = 50;
            member.aggroY = 50;
        }

        const areas = controller.getAggroAreas([first, second]);
        expect(areas.length).toBe(1);
        expect(areas[0].enemies).toEqual([first, second]);
        expect(areas[0].x).toBe(50);
        expect(areas[0].y).toBe(50);

        const aggro = controller.update([first, second], {
            xpos: 50,
            ypos: 50
        });
        expect(aggro.enemies).toEqual([first, second]);
        expect(controller.getAggroAreas([first, second])).toEqual([]);
    });

    it("lines group members up in front of the player's facing", function () {
        const controller = new EnemyController();
        const first = enemy("room-a", 90, 90);
        const second = enemy("room-a", 110, 110);
        first.radius = 15;
        second.radius = 15;
        const player = { xpos: 100, ypos: 100, radius: 15 };
        const openLevel = {
            canOccupyCircle: () => true,
            hasLineOfSight: () => true
        };

        const targets = controller.getFormationTargets(
            [first, second],
            player,
            "right",
            openLevel
        );

        expect(targets.length).toBe(2);
        expect(targets[0].x).toBe(140);
        expect(targets[1].x).toBe(140);
        expect(Math.abs(targets[1].y - targets[0].y)).toBeGreaterThanOrEqual(34);
        expect(targets.every((target) => target.y === player.ypos)).toBe(false);
    });

    it("uses a compact formation when a full line does not fit", function () {
        const controller = new EnemyController();
        const group = [
            enemy("room-a", 90, 90),
            enemy("room-a", 95, 95),
            enemy("room-a", 105, 105),
            enemy("room-a", 110, 110)
        ];
        group.forEach((member) => {
            member.radius = 15;
        });
        const player = { xpos: 100, ypos: 100, radius: 15 };
        const narrowLevel = {
            canOccupyCircle: (x, y) => x > 0 && y >= 70 && y <= 130,
            hasLineOfSight: () => true
        };

        const targets = controller.getFormationTargets(
            group,
            player,
            "right",
            narrowLevel
        );

        expect(targets.length).toBe(4);
        expect(targets.every((target) => target.x > player.xpos)).toBe(true);
        for (let index = 0; index < targets.length; index += 1) {
            for (const other of targets.slice(index + 1)) {
                expect(Math.hypot(
                    targets[index].x - other.x,
                    targets[index].y - other.y
                )).toBeGreaterThanOrEqual(34);
            }
        }
    });

    describe("Enemy spawn markers", function () {
        it("gives E two enemy slots and every e one", function () {
            const layout = DungeonRooms.layouts.EnemyRoom4;
            const room = DungeonRooms.createRoom(
                layout,
                ["north"]
            );

            expect(room.enemySpawnPoints.map((point) => point.enemyUnits))
                .toEqual([2, 1]);
        });

        it("creates a spawn unit for every e marker", function () {
            const layout = DungeonRooms.layouts.EnemyRoom3;
            const lowercaseEnemyCount = DungeonRooms.asciiLayouts[layout.name]
                .join("")
                .split("e").length - 1;
            const room = DungeonRooms.createRoom(
                layout,
                ["north"]
            );

            expect(room.enemySpawnPoints.length).toBe(lowercaseEnemyCount);
            expect(room.enemySpawnPoints.every(
                (point) => point.enemyUnits === 1
            )).toBe(true);
        });
    });

    it("removes the aggro area after alerting the enemy", function () {
        const controller = new EnemyController(100);
        const target = enemy("room-a", 0, 0);
        const enemies = [target];
        const player = { xpos: 50, ypos: 0 };

        expect(controller.update(enemies, player)).not.toBeNull();
        expect(controller.getAggroAreas(enemies)).toEqual([]);
        expect(controller.update(enemies, player)).toBeNull();

        player.xpos = 150;
        expect(controller.update(enemies, player)).toBeNull();
        player.xpos = 50;
        expect(controller.update(enemies, player)).toBeNull();
    });

    it("uses the dungeon cell as the aggro boundary unit", function () {
        const enemies = [enemy("room-a", 25, 25)];
        const insideCell = new EnemyController(10);
        const outsideCell = new EnemyController(10);

        expect(insideCell.update(enemies, { xpos: 49, ypos: 49 })).not.toBeNull();
        expect(outsideCell.update(enemies, { xpos: 50, ypos: 49 })).toBeNull();
    });

    it("does not aggro through a wall", function () {
        const controller = new EnemyController(100);
        const enemies = [enemy("room-a", 25, 25)];
        const player = { xpos: 49, ypos: 49 };
        const blocked = { hasLineOfSight: () => false };
        const clear = { hasLineOfSight: () => true };

        expect(controller.update(enemies, player, blocked)).toBeNull();
        expect(controller.update(enemies, player, clear)).not.toBeNull();
        expect(controller.getAggroAreas(enemies)).toEqual([]);
    });

    it("does not create areas for defeated groups", function () {
        const controller = new EnemyController();
        expect(controller.getAggroAreas([
            enemy("room-a", 10, 10, false)
        ])).toEqual([]);
    });
});
