describe("Enemy sprite facing", function () {
    it("sizes shared shadows for bats and goblins", function () {
        const shadowSheet = {};
        const view = new EnemyView({}, shadowSheet);
        const drawingGlobals = ["push", "imageMode", "tint", "image", "pop", "CENTER"];
        const previousGlobals = Object.fromEntries(
            drawingGlobals.map((name) => [name, window[name]])
        );
        window.push = jasmine.createSpy("push");
        window.imageMode = jasmine.createSpy("imageMode");
        window.tint = jasmine.createSpy("tint");
        window.image = jasmine.createSpy("image");
        window.pop = jasmine.createSpy("pop");
        window.CENTER = "center";

        try {
            const enemies = [
                { enemyClass: "bat", xpos: 20, ypos: 30 },
                { enemyClass: "goblin", xpos: 20, ypos: 30 },
                { enemyClass: "skeleton", xpos: 20, ypos: 30 }
            ];
            for (const enemy of enemies) {
                view.drawShadow({ ...enemy, isAlive: true });
            }

            const expectedPasses = [
                [shadowSheet, 20, 37.5, 64, 34],
                [shadowSheet, 20, 37.5, 88, 46],
                [shadowSheet, 20, 37.5, 100, 52]
            ];
            const expectedCalls = [];
            for (const args of expectedPasses) {
                expectedCalls.push(args, args, args);
            }
            expect(window.image.calls.allArgs()).toEqual(expectedCalls);
        } finally {
            for (const name of drawingGlobals) {
                if (previousGlobals[name] === undefined) {
                    delete window[name];
                } else {
                    window[name] = previousGlobals[name];
                }
            }
        }
    });

    it("faces left and right with the correct horizontal flip", function () {
        const view = new EnemyView();
        for (const enemyClass of ["goblin", "skeleton", "bat"]) {
            const enemy = { enemyClass, xpos: 0, ypos: 0 };
            view.updateFacingDirection(enemy);
            enemy.xpos = 10;
            view.updateFacingDirection(enemy);
            expect(enemy.facingFlipX).toBe(true);
            enemy.xpos = -10;
            view.updateFacingDirection(enemy);
            expect(enemy.facingFlipX).toBe(false);
            expect(enemy.facingAngle).toBeUndefined();
        }
    });

    it("keeps the horizontal facing during vertical movement", function () {
        spyOn(Math, "random").and.returnValue(0.9);
        const view = new EnemyView();
        const skeleton = { enemyClass: "skeleton", xpos: 0, ypos: 0 };
        const bat = { enemyClass: "bat", xpos: 0, ypos: 0 };
        const goblin = { enemyClass: "goblin", xpos: 0, ypos: 0 };

        for (const enemy of [skeleton, bat, goblin]) {
            view.updateFacingDirection(enemy);
            enemy.ypos = 10;
            view.updateFacingDirection(enemy);
        }

        expect(goblin.facingFlipX).toBe(false);
        expect(skeleton.facingFlipX).toBe(false);
        expect(bat.facingFlipX).toBe(false);
    });

    it("faces every enemy type toward the player using horizontal flips", function () {
        const view = new EnemyView();
        const goblin = { enemyClass: "goblin", xpos: 10, ypos: 0 };
        const skeleton = { enemyClass: "skeleton", xpos: 10, ypos: 0 };
        const bat = { enemyClass: "bat", xpos: -10, ypos: 0 };

        view.faceToward(goblin, 0);
        view.faceToward(skeleton, 0);
        view.faceToward(bat, 0);

        expect(goblin.facingFlipX).toBe(false);
        expect(skeleton.facingFlipX).toBe(false);
        expect(bat.facingFlipX).toBe(true);
    });

    it("chooses a horizontal facing when the player is directly above or below", function () {
        const view = new EnemyView();
        const enemy = { enemyClass: "skeleton", xpos: 10, ypos: 20 };

        view.faceToward(enemy, 10);

        expect(enemy.facingFlipX).toBe(false);
    });

    it("keeps aggroed enemies facing the player while they move", function () {
        const view = new EnemyView();
        const enemy = {
            enemyClass: "skeleton",
            xpos: 10,
            ypos: 10,
            facingTarget: { xpos: 0, ypos: 0 }
        };

        view.updateFacingDirection(enemy);
        enemy.ypos = 20;
        view.updateFacingDirection(enemy);

        expect(enemy.facingFlipX).toBe(false);
    });

    it("keeps its last facing when the enemy stops", function () {
        const view = new EnemyView();
        const enemy = { enemyClass: "goblin", xpos: 0, ypos: 0 };
        view.updateFacingDirection(enemy);
        enemy.xpos = 10;
        view.updateFacingDirection(enemy);
        const facingFlipX = enemy.facingFlipX;

        view.updateFacingDirection(enemy);

        expect(enemy.facingFlipX).toBe(facingFlipX);
    });

    it("randomly faces each enemy left or right at spawn", function () {
        spyOn(Math, "random").and.returnValues(0.1, 0.9, 0.9);
        const view = new EnemyView();
        const leftGoblin = { enemyClass: "goblin", xpos: 0, ypos: 0 };
        const rightGoblin = { enemyClass: "goblin", xpos: 0, ypos: 0 };
        const skeleton = { enemyClass: "skeleton", xpos: 0, ypos: 0 };

        view.updateFacingDirection(leftGoblin);
        view.updateFacingDirection(rightGoblin);
        view.updateFacingDirection(skeleton);

        expect(leftGoblin.facingFlipX).toBe(true);
        expect(rightGoblin.facingFlipX).toBe(false);
        expect(skeleton.facingFlipX).toBe(false);
    });
});
