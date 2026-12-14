describe("Item effects and defense", function () {
    beforeEach(function () {
        inventory.set(Armor, null);
        inventory.set(Melee, null);
        inventory.set(Magic, null);
        inventory.set(Perk, [null, null]);
    });

    it("uses a scaling defense formula instead of flat percent defense", function () {
        expect(getDefenseDamageMultiplier(0)).toBe(1);
        expect(getDefenseDamageMultiplier(10)).toBeCloseTo(25 / 35, 5);
        expect(getDefenseReductionPercent(0)).toBe(0);
        expect(getDefenseReductionPercent(10)).toBe(29);
    });

    it("assigns defense values and reduces attack and spell damage", function () {
        const attackPlayer = new Player(MageClass.FIREMAGE);
        inventory.set(Armor, createIroncladVest());
        attackPlayer.updateStats();
        expect(attackPlayer.defense).toBe(10);
        attackPlayer.takeDamage(100, { sourceType: "attack" });
        expect(attackPlayer.health).toBe(39);

        const spellPlayer = new Player(MageClass.FIREMAGE);
        inventory.set(Armor, createWardingChainmail());
        spellPlayer.updateStats();
        expect(spellPlayer.defense).toBe(9);
        spellPlayer.takeDamage(100, { sourceType: "spell" });
        expect(spellPlayer.health).toBe(45);
    });

    it("reduces damage from debuffed enemies with Oppressor's Overcoat", function () {
        const player = new Player(MageClass.FIREMAGE);
        inventory.set(Armor, createOppressorsOvercoat());
        player.updateStats();
        const enemy = new Enemy(EnemiesClass.GOBLIN);

        player.takeDamage(100, { sourceType: "attack", attacker: enemy });
        expect(player.health).toBe(22);

        player.health = player.maxHealth;
        enemy.poisonTurns = 2;
        player.takeDamage(100, { sourceType: "attack", attacker: enemy });
        expect(player.health).toBe(37);
    });

    it("applies item stat and crit modifiers", function () {
        const player = new Player(MageClass.FIREMAGE);

        inventory.set(Magic, createGlassScepter());
        player.updateStats();
        expect(player.maxHealth).toBe(75);
        expect(player.getSpellPower()).toBe(29);

        inventory.set(Magic, createArcaneFist());
        inventory.set(Melee, createBasicSword());
        player.updateStats();
        expect(player.getAttackPower()).toBe(25);
        expect(player.getSpellPower()).toBe(25);

        inventory.set(Magic, createBasicStaff());
        inventory.set(Melee, createFloatingDagger());
        player.updateStats();
        expect(player.getAttackPower()).toBe(23);
        expect(player.getSpellPower()).toBe(23);

        inventory.set(Melee, null);
        inventory.set(Magic, null);
        inventory.set(Armor, createRoguesCloak());
        player.updateStats();
        const preciseSlash = SCROLL_MOVE_POOL.find(
            (move) => move.id === "precise-slash"
        );
        expect(player.getCritChance()).toBe(25);
        expect(player.getCritChance(preciseSlash)).toBe(50);

        const mind = new Player(MageClass.MINDMAGE);
        inventory.set(Armor, createRoguesCloak());
        mind.updateStats();
        expect(mind.getCritChance()).toBe(45);
        expect(mind.getCritChance(preciseSlash)).toBe(90);
    });

    it("caps Soul Orb spell power gains", function () {
        const orb = createSoulOrb();
        orb.kills = 3;
        expect(orb.getDamage()).toBe(3);
        orb.kills = 99;
        expect(orb.getDamage()).toBe(10);
    });

    it("defines elemental bonus items and armor slots", function () {
        const fireStaff = createFireStaff();
        const fireRobes = createFireMageRobes();
        expect(fireStaff.bonusDamageByType.fire).toBe(10);
        expect(fireRobes.bonusDamageByType.fire).toBe(10);
        expect(fireStaff.spriteSheet).toBe("weapons");
        expect(fireRobes.spriteSheet).toBe("armor");
        expect(createPoisonShiv().poisonChanceOnAttack).toBe(0.5);
        expect(createEternalIcicle().frozenTargetBonusDamage).toBe(20);
    });
});
