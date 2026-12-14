let level = null;

describe("Weapons", function () {
    beforeEach(function () {
        resetWorldDrops();
        level = null;
        inventory.set(Armor, null);
        inventory.set(Melee, null);
        inventory.set(Magic, null);
        inventory.set(Perk, [null, null]);
    });

    function spawnItemDrop(item, x = 0, y = 0) {
        return spawnWorldDrop(new DroppedItem("item", x, y, 0, item, true));
    }

    it("offers the expanded melee, magic, and armor item pools", function () {
        expect(MELEE_ITEM_POOL.length).toBe(6);
        expect(MAGIC_ITEM_POOL.length).toBe(10);
        expect(ARMOR_ITEM_POOL.length).toBe(13);
        expect(WEAPON_LOOT_POOL.length).toBe(16);

        const sword = createBasicSword();
        expect(sword instanceof Melee).toBe(true);
        expect(sword.getName()).toBe("Copper Shortsword");
        expect(sword.getDamage()).toBe(10);
        expect(sword.sprite).toEqual({ x: 32, y: 112 });

        const staff = createBasicStaff();
        expect(staff instanceof Magic).toBe(true);
        expect(staff.getName()).toBe("Basic Staff");
        expect(staff.getDamage()).toBe(8);
        expect(staff.sprite).toEqual({ x: 16, y: 48 });

        const magicNames = MAGIC_ITEM_POOL.map((create) => create().getName());
        expect(magicNames).toContain("Fire Staff");
        expect(magicNames).toContain("Soul Orb");
        expect(magicNames).toContain("Staff of Overflow");
        expect(magicNames).toContain("Glass Scepter");
        expect(magicNames).toContain("Arcane Fist");
        expect(magicNames).toContain("Heavy Wand");
        expect(magicNames).toContain("Tome of Blood Bending");

        const meleeNames = MELEE_ITEM_POOL.map((create) => create().getName());
        expect(meleeNames).toContain("Vampiric Knife");
        expect(meleeNames).toContain("Unquenchable Blade");
        expect(meleeNames).toContain("Poison Shiv");
        expect(meleeNames).toContain("Floating Dagger");
        expect(meleeNames).toContain("Eternal Icicle");

        for (const create of MELEE_ITEM_POOL) {
            expect(create().sprite).toEqual({ x: 32, y: 112 });
        }
        for (const create of MAGIC_ITEM_POOL) {
            expect(create().sprite).toEqual({ x: 16, y: 48 });
        }
        for (const create of ARMOR_ITEM_POOL) {
            const armor = create();
            expect(armor instanceof Armor).toBe(true);
            expect(armor.getDefense()).toBeGreaterThan(0);
            expect(armor.spriteSheet).toBe("armor");
            expect(armor.sprite).toEqual({ x: 0, y: 16 });
        }

        for (let roll = 0; roll < 40; roll += 1) {
            const item = rollWeaponLoot();
            expect(item instanceof Melee || item instanceof Magic).toBe(true);
            expect(item.sprite).toBeDefined();
        }
    });

    it("randomizes chest loot items and category order", function () {
        const randomSpy = spyOn(Math, "random");
        randomSpy.and.returnValues(0, 0.99);
        expect(rollChestLoot("melee").getName()).toBe("Copper Shortsword");
        expect(rollChestLoot("melee").getName()).toBe("Eternal Icicle");

        randomSpy.and.returnValues(0.99, 0);
        const categories = shuffleChestLootCategories();
        expect(categories[0]).toBe("magic");
        expect(categories.slice().sort()).toEqual(["armor", "magic", "melee"]);
    });

    it("assigns each chest a distinct loot category", function () {
        window.sfxChest = { rate: function () {}, play: function () {} };
        const mage = new Player(MageClass.FIREMAGE);

        const meleeChest = new Chest(0, 0, 32, false, "melee");
        meleeChest.onInteract(mage);
        expect(worldDrops[0].item instanceof Melee).toBe(true);

        resetWorldDrops();
        const magicChest = new Chest(0, 0, 32, false, "magic");
        magicChest.onInteract(mage);
        expect(worldDrops[0].item instanceof Magic).toBe(true);

        resetWorldDrops();
        mage.keys = 1;
        const armorChest = new LockedChest(0, 0, 32, "armor");
        armorChest.onInteract(mage);
        const armorDrop = worldDrops.find((drop) => drop.item instanceof Armor);
        const scrollDrop = worldDrops.find((drop) => drop.item instanceof Scroll);
        expect(armorDrop).toBeDefined();
        expect(scrollDrop).toBeDefined();
    });

    it("uses the weapons sheet for a weapon on the ground", function () {
        const drop = spawnItemDrop(createBasicSword(), 100, 100);

        expect(drop.interactable).toBe(true);
        expect(drop.spriteSheet).toBe("weapons");
        expect(drop.spriteX).toBe(32);
        expect(drop.spriteY).toBe(112);
        expect(drop.bobbing).toBe(true);
        expect(drop.interactionRange).toBe(12);
        expect(drop.sourceSize).toBe(16);
        expect(Number.isFinite(drop.getInteractionPromptPosition().x)).toBe(true);
    });

    it("equips a weapon from the ground and adds its stats", function () {
        const mage = new Player(MageClass.FIREMAGE);
        const sword = createBasicSword();
        const drop = spawnItemDrop(sword);

        expect(drop.onInteract(mage)).toBe(true);
        expect(inventory.get(Melee)).toBe(sword);
        expect(mage.meleePower).toBe(10);
        expect(worldDrops.length).toBe(0);
    });

    it("swaps a same-type weapon and drops the previous one", function () {
        const mage = new Player(MageClass.FIREMAGE);
        const firstSword = createBasicSword();
        spawnItemDrop(firstSword).onInteract(mage);

        const secondSword = createBasicSword();
        spawnItemDrop(secondSword, 10, 10).onInteract(mage);

        expect(inventory.get(Melee)).toBe(secondSword);
        expect(worldDrops.length).toBe(1);
        expect(worldDrops[0].item).toBe(firstSword);
        expect(worldDrops[0].xpos + worldDrops[0].width / 2).toBe(10);
        expect(worldDrops[0].ypos + worldDrops[0].height / 2).toBe(10);
        expect(mage.meleePower).toBe(10);
    });

    it("drops a replaced non-weapon item where the new item was", function () {
        const mage = new Player(MageClass.FIREMAGE);
        const firstArmor = new Armor("Old Armor", "Old armor.", 2);
        inventory.set(Armor, firstArmor);
        const newArmor = new Armor("New Armor", "New armor.", 4);

        spawnItemDrop(newArmor, 10, 10).onInteract(mage);

        expect(inventory.get(Armor)).toBe(newArmor);
        expect(worldDrops.length).toBe(1);
        expect(worldDrops[0].item).toBe(firstArmor);
        expect(worldDrops[0].xpos + worldDrops[0].width / 2).toBe(10);
        expect(worldDrops[0].ypos + worldDrops[0].height / 2).toBe(10);
    });

    it("keeps magic and physical weapons in separate slots", function () {
        const mage = new Player(MageClass.FIREMAGE);
        spawnItemDrop(createBasicSword()).onInteract(mage);
        spawnItemDrop(createBasicStaff()).onInteract(mage);

        expect(inventory.get(Melee) instanceof Melee).toBe(true);
        expect(inventory.get(Magic) instanceof Magic).toBe(true);
        expect(mage.meleePower).toBe(10);
        expect(mage.magicPower).toBe(8);
    });

    it("makes a weapon on the ground the nearby interactable", function () {
        level = new Level(500, 500, []);
        const mage = new Player(MageClass.FIREMAGE, "Mage", 100, 100);
        spawnItemDrop(createBasicSword(), 100, 100);

        const nearby = level.getNearbyInteractable(
            mage.xpos,
            mage.ypos,
            mage.radius,
            mage
        );
        expect(nearby).not.toBeNull();
        expect(nearby.item instanceof Weapon).toBe(true);

        expect(nearby.onInteract(mage)).toBe(true);
        expect(level.walls.length).toBe(0);
        expect(inventory.get(Melee) instanceof Melee).toBe(true);
    });

    it("removes the stat bonus when a slot is emptied", function () {
        const mage = new Player(MageClass.FIREMAGE);
        inventory.set(Melee, createBasicSword());
        mage.updateStats();
        expect(mage.meleePower).toBe(10);

        inventory.set(Melee, null);
        mage.updateStats();
        expect(mage.meleePower).toBe(0);
    });

    it("drops a loot-pool weapon when a chest opens", function () {
        window.sfxChest = { rate: function () {}, play: function () {} };
        const chest = new Chest(0, 0, 32);
        const mage = new Player(MageClass.FIREMAGE);

        expect(chest.onInteract(mage)).toBe(true);
        expect(worldDrops.length).toBe(1);
        expect(worldDrops[0].item instanceof Weapon).toBe(true);
        expect([Melee, Magic]).toContain(worldDrops[0].item.itemType);
    });

    it("drops a weapon item and a separate scroll when a locked chest opens", function () {
        window.sfxChest = { rate: function () {}, play: function () {} };
        const chest = new LockedChest(0, 0, 32);
        const mage = new Player(MageClass.FIREMAGE);
        mage.keys = 1;

        expect(chest.onInteract(mage)).toBe(true);
        expect(mage.keys).toBe(0);
        expect(worldDrops.length).toBe(2);

        const itemDrop = worldDrops.find((drop) => drop.item instanceof Weapon);
        const scrollDrop = worldDrops.find((drop) => drop.item instanceof Scroll);
        expect(itemDrop).toBeDefined();
        expect(scrollDrop).toBeDefined();
        expect([Melee, Magic]).toContain(itemDrop.item.itemType);
        expect(itemDrop.interactable).toBe(true);
        expect(scrollDrop.interactable).toBe(true);
        expect(scrollDrop.spriteSheet).toBe("scroll");
        expect(scrollDrop.item.moves.length).toBe(3);
        for (const move of scrollDrop.item.moves) {
            expect(SCROLL_MOVE_POOL.map((poolMove) => poolMove.id))
                .toContain(move.id);
            expect(mage.learnedMoves.some((knownMove) => knownMove.id === move.id))
                .toBe(false);
        }

        const itemX = itemDrop.xpos + itemDrop.width / 2;
        const itemY = itemDrop.ypos + itemDrop.height / 2;
        const scrollX = scrollDrop.xpos + scrollDrop.width / 2;
        const scrollY = scrollDrop.ypos + scrollDrop.height / 2;
        expect(Math.hypot(scrollX - itemX, scrollY - itemY))
            .toBeGreaterThan(itemDrop.width);

        expect(scrollDrop.onInteract(mage)).toBe(false);
        expect(worldDrops.length).toBe(2);
    });

    it("gives a locked chest an unlearned move", function () {
        const knownMoves = [
            ...new Player(MageClass.FIREMAGE).learnedMoves,
            SCROLL_MOVE_POOL[0]
        ];

        const move = rollScrollMove(knownMoves);

        expect(move).not.toBeNull();
        expect(move.id).not.toBe("arcane-bolt");
        expect(move.category === "spell" || move.category === "attack").toBe(true);
    });

    it("keeps an unlearned scroll move available for a full loadout", function () {
        const knownMoves = [
            ...SCROLL_MOVE_POOL.filter((move) => move.category === "spell").slice(0, 3),
            ...SCROLL_MOVE_POOL.filter((move) => move.category === "attack").slice(0, 3)
        ];

        const move = rollScrollMove(knownMoves);

        expect(move).not.toBeNull();
        expect(knownMoves.some((knownMove) => knownMove.id === move.id)).toBe(false);
    });
});
