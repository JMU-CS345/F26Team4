describe("Enemy drops", function () {
    let randomValues = [];

    beforeEach(function () {
        resetWorldDrops();
        randomValues = [];
        spyOn(Math, "random").and.callFake(() =>
            randomValues.length > 0 ? randomValues.shift() : 0
        );
    });

    afterEach(function () {
        resetWorldDrops();
    });

    function dropFor(enemyClass, roll, goldRoll = 0) {
        randomValues = [roll, goldRoll];
        return rollEnemyDrop(enemyClass);
    }

    it("drops potions or a key for the first 30% of regular enemy rolls", function () {
        expect(dropFor("goblin", 0.00).type).toBe("healthPotion");
        expect(dropFor("goblin", 0.09).type).toBe("healthPotion");
        expect(dropFor("goblin", 0.10).type).toBe("manaPotion");
        expect(dropFor("goblin", 0.19).type).toBe("manaPotion");
        expect(dropFor("goblin", 0.20).type).toBe("key");
        expect(dropFor("goblin", 0.29).type).toBe("key");
        expect(dropFor("goblin", 0.30).type).toBe("gold");
    });

    it("halves bat drop chances", function () {
        expect(dropFor("bat", 0.04).type).toBe("healthPotion");
        expect(dropFor("bat", 0.05).type).toBe("manaPotion");
        expect(dropFor("bat", 0.09).type).toBe("manaPotion");
        expect(dropFor("bat", 0.10).type).toBe("key");
        expect(dropFor("bat", 0.14).type).toBe("key");
        expect(dropFor("bat", 0.15).type).toBe("gold");
    });

    it("drops 5-10 gold for regular enemies and half for bats", function () {
        expect(dropFor("goblin", 0.99, 0).goldAmount).toBe(5);
        expect(dropFor("goblin", 0.99, 0.999).goldAmount).toBe(10);
        expect(dropFor("bat", 0.99, 0).goldAmount).toBe(3);
        expect(dropFor("bat", 0.99, 0.999).goldAmount).toBe(5);
    });

    it("spawns a drop once when an enemy dies", function () {
        randomValues = [0.99, 0, 0.5, 0.5];
        const enemy = new Enemy(EnemiesClass.GOBLIN, 10, 20);
        enemy.health = 1;

        enemy.takeDamage(1);

        expect(worldDrops.length).toBe(1);
        expect(worldDrops[0].type).toBe("gold");
        expect(worldDrops[0].goldAmount).toBe(5);

        enemy.takeDamage(1);
        expect(worldDrops.length).toBe(1);
    });

    it("lets the player auto-collect ground drops", function () {
        const player = new Player(MageClass.FIREMAGE, "Mage", 100, 100);
        const drop = new DroppedItem("gold", 100, 100, 7);
        const fakeLevel = { walls: [drop] };
        worldDrops.push(drop);
        const controller = new PlayerController(player);

        controller.collectDrops(fakeLevel);

        expect(player.gold).toBe(7);
        expect(worldDrops).not.toContain(drop);
    });
});
